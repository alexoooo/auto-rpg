import type { ArtAssets } from "../render/art-assets.ts";
import { loadArtAssets } from "../render/art-assets.ts";
import { sceneModel } from "../render/asset-cache.ts";
import "@babylonjs/loaders/glTF/2.0/glTFLoader.js";
import "@babylonjs/loaders/glTF/glTFFileLoader.js";
import { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import { Matrix, Quaternion } from "@babylonjs/core/Maths/math.vector.js";
import { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial.js";
import { Texture } from "@babylonjs/core/Materials/Textures/texture.js";
import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import type { Scene } from "@babylonjs/core/scene.js";
// These materials are always on screen. Register their shaders with the initial
// module graph instead of discovering a second import waterfall on first render.
import "@babylonjs/core/Shaders/pbr.vertex.js";
import "@babylonjs/core/Shaders/pbr.fragment.js";

/**
 * The room's materials, by the names `scripts/forge/build-assets.py` gives its maps. The walls carry the light of the
 * fires in their maps; the floor and its metal are lit as they are drawn, so that the fires' streaks move with the eye.
 */
interface ForgeMaterials {
  readonly arcade: PBRMaterial;
  readonly parapet: PBRMaterial;
  readonly slab: PBRMaterial;
  readonly moss: PBRMaterial;
  readonly brass: PBRMaterial;
  readonly bronze: PBRMaterial;
  /** What lies in the floor's joints. */
  readonly mortar: PBRMaterial;
  /** The stone of a level's furniture. */
  readonly block: PBRMaterial;
}

/** The Arena's room as it was made (`scripts/forge/`): its walls' pieces and its floor's, by name, in game metres, and its materials. */
export interface ForgeKit {
  readonly walls: ReadonlyMap<string, Mesh>;
  readonly floor: ReadonlyMap<string, Mesh>;
  readonly materials: ForgeMaterials;
}

/** The light each baked map's full strength stands for: BRIGHTEST in `scripts/forge/bake.py`. */
const BRIGHTEST = Object.freeze({ arcade: .5, parapet: 2.5 });
/** Metres one repeat of the slabs' stone and of the metal's spans. */
const SPAN = Object.freeze({ slab: 2.6, metal: 1.4 });

/** glTF's third axis runs the other way from the game's. */
const FROM_GLTF = Matrix.Scaling(1, 1, -1);

async function loadPieces(scene: Scene, file: string, art: ArtAssets): Promise<Map<string, Mesh>> {
  const container = await sceneModel(art.model(`forge/${file}`), scene);
  container.addAllToScene();
  const pieces = new Map<string, Mesh>();
  for (const mesh of container.meshes) {
    if (!(mesh instanceof Mesh) || !mesh.getTotalVertices()) continue;
    // Pieces can share an index buffer, which turning one round would turn for the others.
    mesh.makeGeometryUnique();
    mesh.setIndices(Array.from(mesh.getIndices()!));
    mesh.parent = null;
    mesh.position.setAll(0);
    mesh.scaling.setAll(1);
    mesh.rotationQuaternion = Quaternion.Identity();
    mesh.bakeTransformIntoVertices(FROM_GLTF);
    mesh.refreshBoundingInfo();
    // Every piece is opaque; a glTF vertex colour otherwise opts even alpha 1 into blending.
    mesh.hasVertexAlpha = false;
    mesh.setEnabled(false);
    mesh.isPickable = false;
    pieces.set(mesh.name, mesh);
  }
  return pieces;
}

async function forgeMaterials(scene: Scene, art: ArtAssets): Promise<ForgeMaterials> {
  const loads: Promise<void>[] = [];
  const map = (asset: string, gamma: boolean, span = 1) => {
    let resolve!: () => void;
    let reject!: (e: Error) => void;
    loads.push(new Promise<void>((ok, fail) => {
      resolve = ok;
      reject = fail;
    }));
    const texture = new Texture(art.texture(asset), scene, false, false,
      Texture.TRILINEAR_SAMPLINGMODE, () => resolve(), (message) => reject(new Error(`Texture ${asset}: ${message}`)));
    texture.gammaSpace = gamma;
    texture.anisotropicFilteringLevel = 8;
    texture.uScale = 1 / span;
    texture.vScale = 1 / span;
    return texture;
  };
  const material = (name: string) => new PBRMaterial(`forge.${name}`, scene);
  const baked = (name: keyof typeof BRIGHTEST) => {
    const m = material(name);
    m.unlit = true;
    m.albedoTexture = map(`forge/${name}-light.png`, true);
    m.albedoColor = Color3.White().scale(BRIGHTEST[name]);
    return m;
  };
  /** A material lit in the game. Its packed map has occlusion in red, roughness in green, metalness in blue. */
  const lit = (name: string, tint: readonly [number, number, number], colour: Texture, packed: Texture, normal?: Texture) => {
    const m = material(name);
    m.albedoColor = new Color3(...tint);
    m.albedoTexture = colour;
    m.metallicTexture = packed;
    m.metallic = 1;
    m.roughness = 1;
    m.useRoughnessFromMetallicTextureAlpha = false;
    m.useRoughnessFromMetallicTextureGreen = true;
    m.useMetallnessFromMetallicTextureBlue = true;
    m.useAmbientOcclusionFromMetallicTextureRed = true;
    // Without this a wet grain throws the lights back as white specks.
    m.enableSpecularAntiAliasing = true;
    if (normal) {
      m.bumpTexture = normal;
      m.invertNormalMapX = true;
    }
    return m;
  };
  const metal = [map("forge/bronze-color.png", true, SPAN.metal), map("forge/bronze-orm.png", false, SPAN.metal),
    map("forge/bronze-normal.png", false, SPAN.metal)] as const;
  const mortar = material("mortar");
  mortar.unlit = true;
  mortar.albedoColor = new Color3(.013, .0145, .006);
  const slab = [map("forge/slab-color.png", true, SPAN.slab), map("forge/slab-orm.png", false, SPAN.slab),
    map("forge/slab-normal.png", false, SPAN.slab)] as const;
  // Furniture is of the slabs' stone, dry, and rougher than the floor, which feet have worn.
  const block = lit("block", [.8, .68, .54], slab[0], slab[1], map("forge/slab-normal.png", false, SPAN.slab));
  block.bumpTexture!.level = .3;
  block.metallicTexture = null;
  block.metallic = 0;
  block.roughness = 1;
  block.specularIntensity = .3;
  // No fire is baked onto it, so its dark side takes more of the room's reflected light.
  block.environmentIntensity = 3;
  // The moss thins out by its map's alpha, and does not shine.
  const moss = material("moss");
  moss.albedoTexture = map("forge/moss.png", true, 1);
  moss.albedoTexture.hasAlpha = true;
  moss.useAlphaFromAlbedoTexture = true;
  moss.transparencyMode = PBRMaterial.PBRMATERIAL_ALPHABLEND;
  moss.metallic = 0;
  moss.roughness = 1;
  moss.specularIntensity = .1;
  // Worn nearly smooth by feet, so that a fire is seen in it as a streak: rougher, it breaks into glitter.
  slab[2].level = .45;
  const materials = {
    arcade: baked("arcade"), parapet: baked("parapet"), mortar, block, moss,
    slab: lit("slab", [.6, .65, .7], ...slab),
    brass: lit("brass", [.64, .63, .72], ...metal),
    bronze: lit("bronze", [.15, .09, .062], ...metal),
  };
  await Promise.all(loads);
  return materials;
}

/** Loads the Arena's room into `scene`: its pieces, none of them shown, and its materials. */
export async function loadForge(scene: Scene): Promise<ForgeKit> {
  const engine = scene.getEngine();
  // Decode image maps to bitmaps before upload: an HTMLImageElement upload converts its
  // pixels synchronously, which costs seconds at startup on an integrated GPU.
  if (typeof createImageBitmap === "function") engine._features.forceBitmapOverHTMLImageElement = true;
  const art = await loadArtAssets();
  const [walls, floor, materials] = await Promise.all([
    loadPieces(scene, "room.glb", art), loadPieces(scene, "floor.glb", art), forgeMaterials(scene, art)]);
  return { walls, floor, materials };
}
