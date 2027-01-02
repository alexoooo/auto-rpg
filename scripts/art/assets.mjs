import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { statSync, existsSync, readFileSync } from "node:fs";
import { cp, mkdir, readFile, readdir, rename, rm, writeFile } from "node:fs/promises";
import { dirname, join, resolve, relative } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS, EXTMeshoptCompression, KHRMeshQuantization, KHRTextureBasisu } from "@gltf-transform/extensions";
import { MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier } from "meshoptimizer";
import sharp from "sharp";
import { build as bundle } from "vite";
import validator from "gltf-validator";
import { ROOT, CACHE, TOOL_RELEASES, digest, run, tool } from "./tools.mjs";
import { overHalfFloat } from "./radiance.mjs";

const CATALOG = join(ROOT, "assets/art/catalog.json");
const OUTPUT = join(ROOT, "public/assets/generated");
const CURRENT = join(CACHE, "current.json");
const json = file => JSON.parse(readFileSync(file, "utf8"));
const catalog = () => json(CATALOG);

async function filesUnder(directory) {
  if (!existsSync(directory)) return [];
  const entries = await readdir(directory, { withFileTypes: true });
  return (await Promise.all(entries.map(entry => entry.isDirectory() ? filesUnder(join(directory, entry.name)) : [join(directory, entry.name)]))).flat().sort();
}

/** The scripts a character's export runs. */
const exportScripts = async () => [
  ...(await filesUnder(join(ROOT, "scripts/art"))).filter(file => file.endsWith(".py")),
  ...["morph_export.py", "phases.py"].map(name => join(ROOT, "scripts/character-lab/realistic", name)),
];

/** One digest of `files`, by their paths and bytes, a text's line ends counted as one. */
async function digestOf(files) {
  return digest(Buffer.from(JSON.stringify(await Promise.all(files.map(async file => {
    let bytes = await readFile(file);
    if (/\.(json|mjs|py)$/.test(file)) bytes = Buffer.from(bytes.toString("utf8").replace(/\r\n/g, "\n"));
    return [relative(ROOT, file).replaceAll("\\", "/"), digest(bytes)];
  })))));
}

async function inputKey() {
  return digestOf([CATALOG, join(ROOT, "package-lock.json"),
    ...Object.values(catalog().characters).map(asset => join(ROOT, asset.source)),
    ...Object.values(catalog().models).map(asset => join(ROOT, asset.source)),
    ...Object.values(catalog().textures).map(asset => join(ROOT, asset.source)),
    ...await filesUnder(join(ROOT, "assets/art/textures")),
    ...(await filesUnder(join(ROOT, "scripts/art"))).filter(file => file.endsWith(".mjs")),
    ...await exportScripts()]);
}

function io() {
  // Triangle encoding rotates index triples; sequence encoding retains the authored index order.
  const encoder = { ...MeshoptEncoder, encodeGltfBuffer: (source, count, stride, mode) => MeshoptEncoder.encodeGltfBuffer(source, count, stride, mode === "TRIANGLES" ? "INDICES" : mode) };
  return new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.encoder": encoder, "meshopt.decoder": MeshoptDecoder });
}

async function put(folder, bytes, extension, prefix = "") {
  const uri = `${prefix}${digest(bytes)}.${extension}`;
  await mkdir(join(folder, prefix), { recursive: true });
  if (!existsSync(join(folder, uri))) await writeFile(join(folder, uri), bytes);
  return uri;
}

/**
 * Makes one mesh of the meshes of a garment, or of a body's own part, that are of one material: `<group>__<part>`, by the
 * first of them. Each mesh is drawn by itself, for every body, light and shadow.
 */
function joinMeshes(document) {
  const root = document.getRoot(), first = new Map();
  for (const node of root.listNodes()) {
    const mesh = node.getMesh();
    if (!mesh || mesh.listPrimitives().length !== 1) continue;
    const [primitive] = mesh.listPrimitives();
    if (primitive.listTargets().length) continue;
    const key = JSON.stringify([node.getName().split("__")[0], root.listMaterials().indexOf(primitive.getMaterial()), root.listSkins().indexOf(node.getSkin())]);
    const into = first.get(key);
    if (!into) { first.set(key, { primitive, node }); continue; }
    assert.deepEqual(node.getMatrix(), into.node.getMatrix(), `${node.getName()} and ${into.node.getName()} stand in one place`);
    const semantics = into.primitive.listSemantics(), corners = into.primitive.getAttribute("POSITION").getCount();
    assert.deepEqual(primitive.listSemantics().sort(), [...semantics].sort(), `${node.getName()} and ${into.node.getName()} have the same data`);
    for (const semantic of semantics) {
      const [to, from] = [into.primitive, primitive].map(one => one.getAttribute(semantic));
      const joined = new (to.getArray().constructor)([...to.getArray(), ...from.getArray()]);
      into.primitive.setAttribute(semantic, to.clone().setArray(joined));
    }
    const [to, from] = [into.primitive, primitive].map(one => one.getIndices());
    // Two bytes to a corner wherever they can count that far: the renderer makes a shader of its own for a mesh with four.
    const Corners = into.primitive.getAttribute("POSITION").getCount() < 65535 ? Uint16Array : Uint32Array;
    into.primitive.setIndices(to.clone().setArray(new Corners([...to.getArray(), ...Array.from(from.getArray(), corner => corner + corners)])));
    primitive.dispose(); mesh.dispose(); node.dispose();
  }
  for (const accessor of root.listAccessors()) if (accessor.listParents().every(parent => parent === root)) accessor.dispose();
}

function textureKinds(document) {
  const kinds = new Map();
  for (const material of document.getRoot().listMaterials()) {
    for (const [texture, kind] of [[material.getBaseColorTexture(), "colour"], [material.getEmissiveTexture(), "colour"],
      [material.getNormalTexture(), "normal"], [material.getMetallicRoughnessTexture(), "data"], [material.getOcclusionTexture(), "data"]]) {
      if (!texture) continue;
      if (kinds.has(texture) && kinds.get(texture) !== kind) throw new Error(`Texture has incompatible uses: ${texture.getName()}`);
      kinds.set(texture, kind);
    }
  }
  return kinds;
}

async function encodeTexture(source, kind, ktx, profile) {
    assert.equal(profile.colour, "etc1s"); assert.equal(profile.data, "uastc");
    const key = digest(Buffer.concat([Buffer.from(JSON.stringify([profile, kind, TOOL_RELEASES.ktx.version, encodeTexture.toString().replace(/\r\n/g, "\n")])), source]));
    const cached = join(CACHE, "textures", `${key}.ktx2`);
    if (!existsSync(cached)) {
      await mkdir(join(CACHE, "textures"), { recursive: true });
      const staging = join(ROOT, ".tmp/art-encode");
      await mkdir(staging, { recursive: true });
      const input = join(staging, `${key}.png`), output = join(staging, `${key}.ktx2`);
      await sharp(source).resize({ width: profile.maxTextureDimension, height: profile.maxTextureDimension, fit: "inside", withoutEnlargement: true }).ensureAlpha().png().toFile(input);
      const srgb = kind === "colour";
      await run(ktx, ["create", "--format", srgb ? "R8G8B8A8_SRGB" : "R8G8B8A8_UNORM", "--assign-tf", srgb ? "srgb" : "linear", "--assign-primaries", srgb ? "bt709" : "none", "--generate-mipmap",
        "--encode", srgb ? "basis-lz" : "uastc", "--threads", "1",
        ...(srgb ? ["--qlevel", String(profile.colourQuality), "--clevel", "1"] : ["--uastc-quality", String(profile.dataQuality), "--zstd", String(profile.zstdLevel)]), input, output]);
      await cp(output, cached);
      await rm(input); await rm(output);
    }
    return readFile(cached);
}

async function compressTextures(document, folder, ktx, profile) {
  document.createExtension(KHRTextureBasisu).setRequired(true);
  for (const [texture, kind] of textureKinds(document)) {
    const bytes = await encodeTexture(texture.getImage(), kind, ktx, profile), uri = await put(folder, bytes, "ktx2", "textures/");
    texture.setImage(bytes).setMimeType("image/ktx2").setURI(uri);
  }
}

/** WebP's quality for a `fine` map. */
const FINE_QUALITY = 80;

/**
 * A texture's `dimension` in the catalogue is the largest side it is delivered at, where that is not the profile's. A `fine`
 * map is of colours whose smallest marks matter, which the other colour maps' encoding smears, so it is delivered as WebP.
 */
async function standaloneTexture(asset, folder, ktx, profile) {
  const original = await readFile(join(ROOT, asset.source));
  if (asset.kind === "fine") {
    const uri = await put(folder, await sharp(original).webp({ quality: FINE_QUALITY, smartSubsample: true }).toBuffer(), "webp", "textures/");
    return { uri, resources: [uri] };
  }
  const encoded = await encodeTexture(original, asset.kind, ktx, { ...profile, maxTextureDimension: asset.dimension ?? profile.maxTextureDimension });
  const smaller = encoded.length < original.length;
  const uri = await put(folder, smaller ? encoded : original, smaller ? "ktx2" : asset.source.split(".").at(-1), "textures/");
  return { uri, resources: [uri] };
}

/** A normal turned right round counts, in a thinned mesh, as a surface moved this far, m: it changes how the surface shines. */
const TURNED = .12;
/** So does a colour that went from black to white, this far: a bright rim painted along flat metal is not surface to spare. */
const REPAINTED = .012;

/** Leaves out the corners a mesh can lose while its surface stays within `tolerance` m of where it was. */
async function thin(document, tolerance) {
  await MeshoptSimplifier.ready;
  for (const mesh of document.getRoot().listMeshes()) for (const primitive of mesh.listPrimitives()) {
    const corners = primitive.getAttribute("POSITION").getArray();
    const looks = [["NORMAL", TURNED], ["COLOR_0", REPAINTED]].flatMap(([name, weight]) => {
      const accessor = primitive.getAttribute(name);
      return accessor ? [{ accessor, weight }] : [];
    });
    const rows = Array.from({ length: corners.length / 3 }, (_, i) => looks.flatMap(({ accessor }) => accessor.getElement(i, []).slice(0, 3)));
    const [kept] = MeshoptSimplifier.simplifyWithAttributes(new Uint32Array(primitive.getIndices().getArray()), corners, 3,
      new Float32Array(rows.flat()), 3 * looks.length, looks.flatMap(({ weight }) => [weight, weight, weight]), null, 0, tolerance,
      ["ErrorAbsolute"]);
    const [place, count] = MeshoptSimplifier.compactMesh(kept);
    primitive.getIndices().setArray(count > 65535 ? kept : new Uint16Array(kept));
    for (const accessor of new Set(primitive.listAttributes())) {
      const values = accessor.getArray(), size = accessor.getElementSize(), next = new values.constructor(count * size);
      place.forEach((to, from) => { if (to < count) next.set(values.subarray(from * size, (from + 1) * size), to * size); });
      accessor.setArray(next);
    }
  }
}

/** `shares` of one, as whole parts of `full` that add up to it: what rounding leaves over goes to the shares it cut most. */
function wholeShares(shares, full) {
  const exact = shares.map(share => share * full), parts = exact.map(Math.floor);
  const order = shares.map((_, i) => i).sort((a, b) => (exact[b] - parts[b]) - (exact[a] - parts[a]));
  for (let left = full - parts.reduce((sum, part) => sum + part, 0), i = 0; left > 0; left--, i++) parts[order[i % order.length]]++;
  return parts;
}

/** What a corner's numbers are kept as: a byte holds a normal to half a degree, and a colour or a bone's share to a step no eye finds. */
const PACKED = {
  NORMAL: { Bytes: Int8Array, of: values => values.map(value => Math.round(value * 127)) },
  COLOR_0: { Bytes: Uint8Array, of: values => values.map(value => Math.round(value * 255)) },
  WEIGHTS_0: { Bytes: Uint8Array, of: values => wholeShares(values, 255) },
};

/** Keeps each corner's numbers as bytes (`PACKED`): as floats they are a third to a half of a model. */
function pack(document) {
  document.createExtension(KHRMeshQuantization).setRequired(true);
  const primitives = document.getRoot().listMeshes().flatMap(mesh => mesh.listPrimitives());
  for (const [name, { Bytes, of }] of Object.entries(PACKED)) {
    for (const accessor of new Set(primitives.map(primitive => primitive.getAttribute(name)).filter(Boolean))) {
      const elements = Array.from({ length: accessor.getCount() }, (_, i) => of(accessor.getElement(i, [])));
      accessor.setArray(Bytes.from(elements.flat())).setNormalized(true);
    }
  }
}

/**
 * Standalone GLBs retain their frames, metadata and exact accessor bytes, but for a model given a `tolerance` in the
 * catalogue, whose source is finer than it is drawn (`thin`, `pack`).
 */
export async function compressModel(source, tolerance = 0) {
  await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);
  const document = await io().readBinary(source);
  if (tolerance) {
    await thin(document, tolerance);
    pack(document);
  }
  const expected = dataSignature(document);
  const structure = doc => JSON.stringify({
    nodes: doc.getRoot().listNodes().map(node => [node.getName(), node.getTranslation(), node.getRotation(), node.getScale(), node.listChildren().map(child => child.getName()), node.getMesh()?.getName(), node.getExtras()]),
    meshes: doc.getRoot().listMeshes().map(mesh => [mesh.getName(), mesh.getExtras(), mesh.listPrimitives().map(primitive => [primitive.getMaterial()?.getName(), primitive.getExtras()])]),
    extras: doc.getRoot().getExtras(),
  });
  const expectedStructure = structure(document);
  document.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
  const output = await io().writeJSON(document);
  for (const view of output.json.bufferViews ?? []) {
    if (view.extensions?.EXT_meshopt_compression?.mode === "TRIANGLES") view.extensions.EXT_meshopt_compression.mode = "INDICES";
  }
  // Exporters may omit near-identity TRS; the imported frame remains the authored one.
  for (const [index, node] of output.json.nodes.entries()) {
    const original = document.getRoot().listNodes()[index];
    Object.assign(node, { translation: original.getTranslation(), rotation: original.getRotation(), scale: original.getScale() });
  }
  assert.equal(dataSignature(await io().readJSON(output)), expected, "Static model data changed");
  // A GLB keeps the custom skeleton reader independent of external buffer downloads.
  const buffer = output.json.buffers.findIndex(value => value.uri && output.resources[value.uri]);
  assert.equal(buffer, 0, "GLB payload must be the first buffer");
  assert.equal(output.json.buffers.filter(value => value.uri).length, 1, "Standalone model has external buffers");
  const binary = Buffer.from(output.resources[output.json.buffers[buffer].uri]);
  delete output.json.buffers[buffer].uri;
  const text = Buffer.from(JSON.stringify(output.json)), jsonLength = (text.length + 3) & ~3, binLength = (binary.length + 3) & ~3;
  const result = Buffer.alloc(28 + jsonLength + binLength);
  result.writeUInt32LE(0x46546c67, 0); result.writeUInt32LE(2, 4); result.writeUInt32LE(result.length, 8);
  result.writeUInt32LE(jsonLength, 12); result.writeUInt32LE(0x4e4f534a, 16);
  result.fill(32, 20, 20 + jsonLength); text.copy(result, 20);
  result.writeUInt32LE(binLength, 20 + jsonLength); result.writeUInt32LE(0x004e4942, 24 + jsonLength); binary.copy(result, 28 + jsonLength);
  const decoded = await io().readBinary(result);
  assert.equal(dataSignature(decoded), expected, "Packed model data changed");
  assert.equal(structure(decoded), expectedStructure, "Static model frames or metadata changed");
  const validation = await validator.validateBytes(result, { maxIssues: 20 });
  assert.equal(validation.issues.numErrors, 0, `Invalid model: ${JSON.stringify(validation.issues.messages)}`);
  return result;
}

function dataSignature(document) {
  const hash = createHash("sha256");
  const accessor = value => {
    if (!value) { hash.update("null\n"); return; }
    hash.update(JSON.stringify([value.getType(), value.getComponentType(), value.getNormalized()]));
    const array = value.getArray();
    hash.update(new Uint8Array(array.buffer, array.byteOffset, array.byteLength));
  };
  for (const mesh of document.getRoot().listMeshes()) {
    hash.update(mesh.getName());
    for (const primitive of mesh.listPrimitives()) {
      accessor(primitive.getIndices());
      for (const semantic of primitive.listSemantics().sort()) { hash.update(semantic); accessor(primitive.getAttribute(semantic)); }
      for (const target of primitive.listTargets()) for (const semantic of target.listSemantics().sort()) { hash.update(semantic); accessor(target.getAttribute(semantic)); }
    }
  }
  for (const skin of document.getRoot().listSkins()) {
    hash.update(JSON.stringify(skin.listJoints().map(node => node.getName()))); accessor(skin.getInverseBindMatrices());
  }
  for (const animation of document.getRoot().listAnimations()) {
    hash.update(animation.getName());
    for (const channel of animation.listChannels()) {
      const sampler = channel.getSampler();
      hash.update(JSON.stringify([channel.getTargetNode().getName(), channel.getTargetPath(), sampler.getInterpolation()]));
      accessor(sampler.getInput()); accessor(sampler.getOutput());
    }
  }
  return hash.digest("hex");
}

async function writeModel(document, folder, name, structure) {
  const expectedData = dataSignature(document);
  const output = await io().writeJSON(document);
  for (const view of output.json.bufferViews ?? []) {
    const compression = view.extensions?.EXT_meshopt_compression;
    if (compression?.mode === "TRIANGLES") compression.mode = "INDICES";
  }
  // glTF writers omit transforms close to identity; the rig retains its exact authored frames.
  const frames = new Map(structure.nodes.map(([node, translation, rotation, scale]) => [node, { translation, rotation, scale }]));
  for (const node of output.json.nodes) Object.assign(node, frames.get(node.name));
  const resources = {};
  for (const [uri, bytes] of Object.entries(output.resources)) {
    const replacement = uri.endsWith(".ktx2") ? uri : await put(folder, bytes, "bin", "buffers/");
    for (const buffer of output.json.buffers ?? []) if (buffer.uri === uri) buffer.uri = replacement;
    for (const image of output.json.images ?? []) if (image.uri === uri) image.uri = replacement;
    resources[replacement] = bytes;
  }
  assert.equal(dataSignature(await io().readJSON({ json: output.json, resources })), expectedData, `${name}: geometry, skin or animation data changed`);
  const validation = await validator.validateString(JSON.stringify(output.json), {
    externalResourceFunction: uri => readFile(join(folder, uri)), maxIssues: 20,
  });
  if (validation.issues.numErrors) throw new Error(`${name}: invalid glTF\n${JSON.stringify(validation.issues.messages)}`);
  const uri = await put(folder, Buffer.from(JSON.stringify(output.json)), "gltf");
  return { uri, resources: [...new Set([uri, ...(output.json.buffers ?? []).flatMap(b => b.uri ? [b.uri] : []), ...output.json.images.map(i => i.uri)])] };
}

/** Where a build in `work` keeps `id`'s lossless export. */
const losslessExport = (work, id) => join(work, "lossless", `${id}.glb`);

/** Exports `id` from its master, or takes the export kept of that master and those scripts: its images are named by their bytes. */
async function exportCharacter(id, { source }, work, blender) {
  const kept = join(CACHE, "exports", `${await digestOf([join(ROOT, source), ...await exportScripts()])}.glb`);
  if (!existsSync(kept)) {
    const made = `${kept}.part.glb`;
    await run(blender, ["--background", "--disable-autoexec", "--python-exit-code", "1", "--python", "scripts/art/blender.py", "--",
      "export", source, made]);
    await rename(made, kept);
  }
  await mkdir(join(work, "lossless"), { recursive: true });
  await cp(kept, losslessExport(work, id));
}

/** `source` compressed (`compressModel`), kept by its bytes and by the recipe, so a build does again only what changed. */
async function keptModel(source, tolerance) {
  const recipe = await Promise.all([fileURLToPath(import.meta.url), join(ROOT, "package-lock.json")].map(file => readFile(file)));
  const kept = join(CACHE, "models", `${digest(Buffer.concat([Buffer.from(String(tolerance)), ...recipe, source]))}.glb`);
  if (!existsSync(kept)) {
    await mkdir(dirname(kept), { recursive: true });
    await writeFile(kept, await compressModel(source, tolerance));
  }
  return readFile(kept);
}

async function character(id, { alphaCutoffs = {} }, work, folder, tools, profile) {
  const raw = losslessExport(work, id);
  const document = await io().read(raw), root = document.getRoot();
  for (const [name, cutoff] of Object.entries(alphaCutoffs)) {
    const material = root.listMaterials().find(material => material.getName() === name);
    assert.ok(material, `${id}: unknown cutout material ${name}`);
    material.setAlphaMode("MASK").setAlphaCutoff(cutoff);
  }
  joinMeshes(document);
  const structure = { nodes: root.listNodes().map(node => [node.getName(), node.getTranslation(), node.getRotation(), node.getScale()]), meshes: root.listMeshes().map(mesh => mesh.getName()) };
  await compressTextures(document, folder, tools.ktx, profile);
  pack(document);
  const geometry = document.createBuffer().setURI("geometry.bin"), animations = document.createBuffer().setURI("animations.bin");
  const animationAccessors = new Set(root.listAnimations().flatMap(animation => animation.listSamplers().flatMap(sampler => [sampler.getInput(), sampler.getOutput()])));
  for (const accessor of root.listAccessors()) accessor.setBuffer(animationAccessors.has(accessor) ? animations : geometry);
  for (const buffer of root.listBuffers()) if (buffer !== geometry && buffer !== animations) buffer.dispose();
  document.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
  const animated = await writeModel(document, folder, `${id}.animated`, structure);
  for (const animation of [...root.listAnimations()]) {
    for (const channel of animation.listChannels()) channel.dispose();
    for (const sampler of animation.listSamplers()) sampler.dispose();
    animation.dispose();
  }
  for (const accessor of animationAccessors) {
    if (accessor.listParents().some(parent => parent !== root)) throw new Error("Animation data is shared with geometry");
    accessor.dispose();
  }
  animations.dispose();
  const model = await writeModel(document, folder, `${id}.model`, structure);
  return { model, animated, structure };
}

async function decoders(folder) {
  const outputs = {}, base = join(ROOT, "node_modules/@babylonjs/ktx2decoder");
  const built = await bundle({ configFile: false, logLevel: "error", build: { write: false, minify: true,
    lib: { entry: join(base, "legacy/legacy.js"), name: "KTX2DECODER", formats: ["iife"] } } });
  outputs.jsDecoderModule = await put(folder, Buffer.from((Array.isArray(built) ? built[0] : built).output[0].code), "js", "decoders/");
  const names = { wasmUASTCToASTC: "uastc_astc.wasm", wasmUASTCToBC7: "uastc_bc7.wasm", wasmUASTCToRGBA_UNORM: "uastc_rgba8_unorm_v2.wasm",
    wasmUASTCToRGBA_SRGB: "uastc_rgba8_srgb_v2.wasm", wasmUASTCToR8_UNORM: "uastc_r8_unorm.wasm", wasmUASTCToRG8_UNORM: "uastc_rg8_unorm.wasm",
    jsMSCTranscoder: "msc_basis_transcoder.js", wasmMSCTranscoder: "msc_basis_transcoder.wasm", wasmZSTDDecoder: "zstddec.wasm" };
  for (const [key, name] of Object.entries(names)) outputs[key] = await put(folder, await readFile(join(base, "wasm", name)), name.split(".").at(-1), "decoders/");
  outputs.meshopt = await put(folder, await readFile(join(ROOT, "node_modules/meshoptimizer/meshopt_decoder.cjs")), "js", "decoders/");
  await writeFile(join(folder, "NOTICE.txt"), await Promise.all(["license.md", "NOTICE.md"].map(name => readFile(join(base, name), "utf8"))).then(text => text.join("\n"))
    + "\n" + await readFile(join(ROOT, "node_modules/meshoptimizer/LICENSE.md"), "utf8")
    + "\nCharacter sources: MakeHuman/MPFB CC0; clothing, equipment and motion authored by Auto-RPG.\n"
    + "Skeleton: Blender Studio Human Base Meshes, CC0. Rat: Poly Haven Street Rat, Sean Buckley, CC0. Reptile: CC0 Japanese grass lizard, ffish.asia / floraZia.com, CC0. Surface photographs: Poly Haven, CC0; sources in src/app/browser/render/textures.json and scripts/forge/materials.py. Forge and crypt art authored by Auto-RPG.\n");
  return outputs;
}

function deliveryUris(manifest) {
  return [...new Set([
    ...Object.values(manifest.characters).flatMap(asset => [...asset.model.resources, ...asset.animated.resources]),
    ...Object.values(manifest.models ?? {}).flatMap(asset => asset.resources),
    ...Object.values(manifest.textures ?? {}).flatMap(asset => asset.resources),
    ...Object.values(manifest.decoders),
  ])];
}

async function sizeOf(folder, uris) {
  return (await Promise.all([...new Set(uris)].map(uri => readFile(join(folder, uri))))).reduce((sum, bytes) => sum + bytes.length, 0);
}

async function deliveryBytes(folder, manifest) {
  return await sizeOf(folder, deliveryUris(manifest))
    + await sizeOf(ROOT, catalog().retained);
}

/** Structural validation also protects consumers from silent reintroduction of duplicated payloads. */
export async function checkAssets(folder = OUTPUT) {
  const manifest = json(join(folder, "manifest.json")), base = new Set();
  for (const [id, asset] of Object.entries(manifest.characters)) {
    const model = json(join(folder, asset.model.uri)), animated = json(join(folder, asset.animated.uri));
    assert.equal(model.animations, undefined, `${id}: gameplay contains animation`);
    assert.ok(animated.animations?.length, `${id}: the animated model lacks animation`);
    const structure = doc => ({ nodes: doc.nodes.map(node => [node.name, node.translation ?? [0, 0, 0], node.rotation ?? [0, 0, 0, 1], node.scale ?? [1, 1, 1]]), meshes: doc.meshes.map(mesh => mesh.name) });
    assert.deepEqual(structure(model), asset.structure, `${id}: rig or mesh structure changed`);
    assert.deepEqual(structure(animated), asset.structure, `${id}: animated rig changed`);
    const groups = new Set(model.nodes.filter(node => node.mesh !== undefined).map(node => node.name.split("__")[0]));
    const { garments } = json(join(ROOT, "assets/characters/characters.json"));
    for (const [garment, { fits, cut }] of Object.entries(garments)) {
      if (cut) continue;
      assert.equal(groups.has(garment), fits.includes(id), `${id}: garment ${garment} has meshes where it fits, and only there`);
    }
    for (const uri of asset.model.resources) base.add(uri);
    for (const variant of [asset.model, asset.animated]) {
      const doc = json(join(folder, variant.uri));
      const referenced = [variant.uri, ...(doc.buffers ?? []).flatMap(buffer => buffer.uri ? [buffer.uri] : []), ...(doc.images ?? []).map(image => image.uri)];
      assert.deepEqual([...new Set(referenced)].sort(), [...variant.resources].sort(), `${id}: resource graph is incomplete`);
      for (const uri of variant.resources) {
        assert.ok(!uri.includes("..") && !uri.includes(":"), `Non-local asset: ${uri}`);
        assert.ok(existsSync(join(folder, uri)), `Missing asset: ${uri}`);
        assert.equal(digest(await readFile(join(folder, uri))), uri.split("/").at(-1).split(".")[0], `Changed artifact: ${uri}`);
      }
    }
    const geometry = model.buffers.filter(b => b.uri).map(b => b.uri);
    assert.ok(geometry.every(uri => animated.buffers.some(b => b.uri === uri)), `${id}: duplicated geometry`);
    assert.deepEqual(model.images.map(i => i.uri), animated.images.map(i => i.uri), `${id}: duplicated textures`);
  }
  const bytes = (await Promise.all([...base].map(uri => readFile(join(folder, uri))))).reduce((sum, b) => sum + b.length, 0);
  assert.ok(bytes <= catalog().profile.baseBudgetBytes, `Character base resources: ${bytes} > ${catalog().profile.baseBudgetBytes} bytes`);
  const hashes = new Set();
  for (const file of await filesUnder(join(folder, "textures"))) {
    const hash = digest(await readFile(file));
    assert.ok(!hashes.has(hash), `Duplicate encoded texture: ${file}`); hashes.add(hash);
  }
  for (const [id, asset] of Object.entries({ ...manifest.models, ...manifest.textures })) {
    assert.deepEqual(asset.resources, [asset.uri], `${id}: standalone resource graph is incomplete`);
  }
  const content = new Map();
  for (const uri of deliveryUris(manifest)) {
    assert.ok(!uri.includes("..") && !uri.includes(":") && !uri.startsWith("/"), `Non-local asset: ${uri}`);
    assert.ok(existsSync(join(folder, uri)), `Missing asset: ${uri}`);
    const hash = digest(await readFile(join(folder, uri)));
    assert.equal(hash, uri.split("/").at(-1).split(".")[0], `Changed artifact: ${uri}`);
    assert.ok(!content.has(hash), `Duplicated delivery payload: ${uri} and ${content.get(hash)}`); content.set(hash, uri);
  }
  // A phone holds an environment map in half floats: a brighter pixel is infinite there, and its light is lost.
  for (const file of catalog().retained.filter(file => file.endsWith(".hdr"))) {
    assert.equal(overHalfFloat(await readFile(join(ROOT, file))), 0, `${file}: pixels brighter than a half float holds; node scripts/art/radiance.mjs cap`);
  }
  const total = await deliveryBytes(folder, manifest);
  assert.ok(total <= catalog().profile.totalBudgetBytes, `Art delivery: ${total} > ${catalog().profile.totalBudgetBytes} bytes`);
  return { manifest, baseBytes: bytes };
}

async function buildAssets({ force = false } = {}) {
  const key = await inputKey(), work = join(CACHE, "builds", key), folder = join(work, "public");
  if (!force && existsSync(join(folder, "manifest.json"))) {
    await checkAssets(folder);
  } else {
    console.log("Building art assets (lossless sources, shared web resources)");
    await mkdir(work, { recursive: true });
    const tools = { blender: await tool("blender"), ktx: await tool("ktx") };
    const assets = {}, spec = catalog();
    await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);
    await mkdir(folder, { recursive: true });
    console.log("Exporting the characters");
    await Promise.all(Object.entries(spec.characters).map(([id, asset]) => exportCharacter(id, asset, work, tools.blender)));
    for (const [id, asset] of Object.entries(spec.characters)) {
      console.log(`Compressing ${id}`);
      assets[id] = await character(id, asset, work, folder, tools, spec.profile);
    }
    const models = {}, textures = {};
    for (const [id, asset] of Object.entries(spec.models)) {
      console.log(`Compressing ${id}`);
      const uri = await put(folder, await keptModel(await readFile(join(ROOT, asset.source)), asset.tolerance), "glb", "models/");
      models[id] = { uri, resources: [uri] };
    }
    for (const [id, asset] of Object.entries(spec.textures)) {
      console.log(`Encoding ${id}`);
      assert.ok(existsSync(join(ROOT, asset.licence)), `Missing licence provenance: ${id}`);
      textures[id] = await standaloneTexture(asset, folder, tools.ktx, spec.profile);
    }
    await writeFile(join(folder, "manifest.json"), JSON.stringify({ version: 2, key, characters: assets, models, textures, decoders: await decoders(folder) }));
    await checkAssets(folder);
  }
  await mkdir(OUTPUT, { recursive: true });
  // Only what differs is written: the development server reloads an open game for each file written here.
  await cp(folder, OUTPUT, { recursive: true, filter: async (from, to) =>
    statSync(from).isDirectory() || !existsSync(to) || !(await readFile(from)).equals(await readFile(to)) });
  const keep = new Set((await filesUnder(folder)).map(file => relative(folder, file)));
  for (const file of await filesUnder(OUTPUT)) if (!keep.has(relative(OUTPUT, file))) await rm(file);
  await writeFile(CURRENT, JSON.stringify({ key }));
  return checkAssets();
}

async function report() {
  const { manifest, baseBytes } = await checkAssets();
  const size = uris => sizeOf(OUTPUT, uris);
  const base = Object.values(manifest.characters).flatMap(asset => asset.model.resources);
  const all = Object.values(manifest.characters).flatMap(asset => asset.animated.resources);
  console.log(JSON.stringify({ harness: "Static web artifacts; bytes before HTTP compression, shared resources counted once", baseBytes,
    animatedAdditionalBytes: await size(all.filter(uri => !base.includes(uri))), decodersBytes: await size(Object.values(manifest.decoders)),
    modelsBytes: await size(Object.values(manifest.models).flatMap(asset => asset.resources)),
    environmentTexturesBytes: await size(Object.values(manifest.textures).flatMap(asset => asset.resources)),
    retainedBytes: await sizeOf(ROOT, catalog().retained), totalBytes: await deliveryBytes(OUTPUT, manifest),
    characters: Object.fromEntries(await Promise.all(Object.entries(manifest.characters).map(async ([id, asset]) => [id, { baseBytes: await size(asset.model.resources), animatedBytes: await size(asset.animated.resources) }]))), key: manifest.key }, null, 2));
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    switch (process.argv[2] ?? "build") {
      case "build": await buildAssets({ force: process.argv.includes("--force") }); console.log("Art assets ready"); break;
      case "check": {
        const { manifest } = await checkAssets();
        assert.equal(manifest.key, await inputKey(), "Assets are stale; run npm run assets");
        for (const group of ["characters", "models", "textures"]) assert.deepEqual(Object.keys(manifest[group]).sort(), Object.keys(catalog()[group]).sort(), `${group}: catalogue is incomplete`);
        console.log("Art assets valid"); break;
      }
      case "report": await report(); break;
      default: throw new Error("Use build, check or report");
    }
  } catch (error) { console.error(error); process.exitCode = 1; }
}
