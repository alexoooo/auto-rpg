import { modelBytes } from "./asset-cache.ts";
import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import { Matrix, Quaternion, Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial.js";
import { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder.js";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData.js";
import type { Scene } from "@babylonjs/core/scene.js";
import { loadArtAssets, type ArtAssets } from "./art-assets.ts";
import { Texture } from "@babylonjs/core/Materials/Textures/texture.js";
import { MeshoptCompression } from "@babylonjs/core/Meshes/Compression/meshoptCompression.js";
import { parseSkeletonArt, SKELETON_PIECES, type SkeletonArt } from "../../../core/bodies/human/skeleton-art.ts";
import type { DrawnBody, DrawnSegment } from "./drawn-body.ts";
import type { SkinView } from "./skin-view.ts";
import { skinReference } from "./body-deformation.ts";
import { dataInCode } from "../../../core/data/asset.ts";

const bind = dataInCode(new URL("../../../../assets/skeleton/bind.bin", import.meta.url));

let loading: Promise<SkeletonArt> | null = null;
/** The art, fetched once per page. */
export function loadSkeletonArt(): Promise<SkeletonArt> {
  return loading ??= (async () => {
    const art = await loadArtAssets();
    const bytes = await modelBytes(art.model("skeleton/skeleton.glb"));
    return parseSkeletonArt(bytes.slice().buffer, (...args) => MeshoptCompression.Default.decodeGltfBufferAsync(...args));
  })().catch((error: unknown) => {
    loading = null;
    throw error;
  });
}

interface BindPart {
  readonly build: string;
  readonly id: string;
  readonly position: readonly number[];
  readonly rotation: readonly number[]
}
/** A part's place in the body at the reference pose: the bind's fist build. */
function bindMatrix(part: string): Matrix {
  const row = (bind as readonly BindPart[]).find((p) => p.build === "fist/fist" && p.id === `left.golem.${part}`);
  if (!row) throw new Error(`the skeleton's bind has no ${part}`);
  return Matrix.Compose(Vector3.One(), Quaternion.FromArray(row.rotation), Vector3.FromArray(row.position));
}

/** Each shown piece's transform in its segment's frame: its bind in the segment's reference frame. */
function piecesOnSegments(built: DrawnBody): Map<string, { readonly segment: string; readonly onSegment: Matrix }> {
  const out = new Map<string, { segment: string; onSegment: Matrix }>();
  for (const [key, { part, segment }] of Object.entries(SKELETON_PIECES)) {
    const carrier = built.segments.get(segment);
    if (!carrier) throw new Error(`${built.spec.model} has no segment ${segment} for the piece ${key}`);
    out.set(key, { segment, onSegment: bindMatrix(part).multiply(skinReference(built, segment)) });
  }
  return out;
}

/** The bone and rune tints, set by eye: old bone, browned by the earth, and amber eyes. */
const BONE = new Color3(1.05, .84, .61);
/** How much darker a hollow is than its shade: the power its light is raised to, set by eye. */
const HOLLOW = 1.5;
const RUNE = new Color3(0.72, 0.35, 0.12);
/** The eye's diameter, m: a fifth of a 0.16 m head's width, scaled by 0.7. */
const EYE = 0.16 * 0.2 * 0.7;

/** What a skeleton is drawn with: its bones' shapes, and the delivered art its maps are of. */
interface SkeletonDress {
  readonly pieces: SkeletonArt;
  readonly art: ArtAssets;
}

/** Dress `built`, the skeleton, in its art. The meshes and their materials are this view's own. */
export function dressSkeleton(built: DrawnBody, { pieces, art }: SkeletonDress, scene: Scene): SkinView {
  const prefix = `${built.spec.model}.skin.`;
  const bone = new PBRMaterial(`${prefix}bone`, scene);
  bone.albedoColor = BONE;
  bone.metallic = 0;
  bone.roughness = 0.62;
  // Ribs are finer than a pixel from across a room, and would glitter.
  bone.enableSpecularAntiAliasing = true;
  // Its stains, pores and cracks (`scripts/skeleton/build-maps.py`); how dark its hollows are is in its corners' colours.
  bone.albedoTexture = new Texture(art.texture("skeleton/bone-color.png"), scene, false, false);
  const relief = new Texture(art.texture("skeleton/bone-normal.png"), scene, false, false);
  relief.gammaSpace = false;
  bone.bumpTexture = relief;
  bone.invertNormalMapX = true;
  const rune = new PBRMaterial(`${prefix}rune`, scene);
  rune.albedoColor = RUNE;
  rune.metallic = 0.42;
  rune.roughness = 0.66;

  const rows: { mesh: Mesh; segment: DrawnSegment; onSegment: Matrix }[] = [];
  const meshes: Mesh[] = [];
  for (const [key, { segment, onSegment }] of piecesOnSegments(built)) {
    const piece = pieces.get(key);
    if (!piece) throw new Error(`the skeleton's art has no piece ${key}`);
    const mesh = new Mesh(prefix + key, scene);
    const vertex = new VertexData();
    vertex.positions = piece.positions;
    vertex.normals = piece.normals;
    vertex.uvs = piece.uvs;
    // Dirt lies in the hollows: they are darker than their shade alone.
    vertex.colors = piece.colors.slice();
    for (let at = 0; at < vertex.colors.length; at += 4) {
      const light = Math.max(vertex.colors[at]!, vertex.colors[at + 1]!, vertex.colors[at + 2]!);
      for (let channel = at; channel < at + 3; channel++) vertex.colors[channel]! *= light ** (HOLLOW - 1);
    }
    vertex.indices = piece.indices;
    vertex.applyToMesh(mesh, false);
    mesh.material = bone;
    mesh.isPickable = false;
    mesh.receiveShadows = true;
    // The mesh's bounds are its part's frame; the body walks away from them.
    mesh.alwaysSelectAsActiveMesh = true;
    mesh.rotationQuaternion = Quaternion.Identity();
    meshes.push(mesh);
    rows.push({ mesh, segment: built.segments.get(segment)!, onSegment });
    for (const socket of piece.eyes ?? []) {
      const eye = MeshBuilder.CreateSphere(`${prefix}${key}.eye`, { diameter: EYE, segments: 8 }, scene);
      eye.material = rune;
      eye.isPickable = false;
      eye.parent = mesh;
      eye.position = Vector3.FromArray(socket);
      meshes.push(eye);
    }
  }

  const segmentPose = new Matrix();
  const world = new Matrix();
  const turn = new Quaternion();
  const place = new Vector3();
  const unit = new Vector3();
  const update = () => {
    if (!meshes.some(mesh => mesh.isEnabled() && mesh.isVisible)) return;
    for (const { mesh, segment, onSegment } of rows) {
      const node = segment.node;
      Matrix.ComposeToRef(Vector3.OneReadOnly, node.rotationQuaternion!, node.position, segmentPose);
      onSegment.multiplyToRef(segmentPose, world);
      world.decompose(unit, turn, place);
      mesh.scaling.copyFrom(unit);
      mesh.rotationQuaternion!.copyFrom(turn);
      mesh.position.copyFrom(place);
    }
  };
  update();
  const observer = scene.onBeforeRenderObservable.add(update);
  return {
    meshes,
    setEnabled(enabled) { for (const mesh of meshes) mesh.setEnabled(enabled); },
    wear() { /* The skeleton wears nothing. */ },
    dispose() {
      scene.onBeforeRenderObservable.remove(observer);
      for (const mesh of meshes) mesh.dispose(false, false);
      bone.dispose();
      rune.dispose();
    },
  };
}
