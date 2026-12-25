import { Matrix, Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import type { Material } from "@babylonjs/core/Materials/material.js";
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh.js";
import { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder.js";
import type { Scene } from "@babylonjs/core/scene.js";
import { ReflectionProbe } from "@babylonjs/core/Probes/reflectionProbe.js";
import { HDRFiltering } from "@babylonjs/core/Materials/Textures/Filtering/hdrFiltering.js";
// `Mesh.createInstance` is registered by this module rather than by Mesh itself.
import "@babylonjs/core/Meshes/instancedMesh.js";
import "@babylonjs/core/Shaders/hdrFiltering.vertex.js";
import "@babylonjs/core/Shaders/hdrFiltering.fragment.js";

import { cos, sin } from "../../../core/math/real.ts";
import { ARENA_POSTS, ROOM, arenaWalls } from "../../../game/arena/solids.ts";
import { BurningLights, type Fire } from "../render/burning-lights.ts";
import type { ForgeKit } from "./forge-assets.ts";

/** One piece of the room as it stands, and the solid it stands for, where it stands for one. */
export interface RoomPiece {
  /** What is shown and hidden together. */
  readonly meshes: readonly AbstractMesh[];
  readonly collider: string | null;
  /**
   * A piece of the walls faces the ring's middle: which way it lies from there, on the ground, and how far out its face is,
   * m. It has no back, and is drawn while the camera is on its inner side. A piece with no side stands in the ring.
   */
  readonly side: { readonly x: number; readonly z: number; readonly radius: number } | null;
}

/**
 * The walls are made for an eighth of the ring: the sections behind two fires and those between them. What is between fires
 * stands there mirrored every other time, and all of it a quarter turn on, `quarters` times.
 */
const EIGHTH = Object.freeze({ quarters: 4, behindFires: [0, 3], between: [1, 2], step: Math.PI / 12 });
/** How far out the arcade is taken to face, m: its pillars'. */
const ARCADE_FACE = 13.66;

/**
 * The fire on every post, set by eye: its flame's volume and how deep in the bowl it stands, m, its light's colour and
 * strength, and how it burns.
 */
const FORGE_FIRE = Object.freeze({
  size: { width: 1.05, height: 1.95, depth: 1.05 },
  sunk: .13,
  colour: [1, .42, .12], intensity: 39,
  burning: { flicker: 1.5, rate: 8, cutoff: .43 },
} as const);

/** The image the floor's metal and its shine reflect, the room's own: where it is taken, m, its side, px, and its filter's samples. */
const REFLECTION = Object.freeze({ height: 1.4, size: 128, samples: 256 });

/** Copies of `source` turned about the ring's middle, the first of them `source` itself. */
function turned(source: Mesh, material: Material, names: readonly string[], turns: readonly number[]): AbstractMesh[] {
  source.material = material;
  source.setEnabled(true);
  return names.map((name, i) => {
    const mesh = i === 0 ? source : source.createInstance(name);
    mesh.name = name;
    mesh.rotationQuaternion = null;
    mesh.rotation.y = turns[i]!;
    mesh.freezeWorldMatrix();
    return mesh;
  });
}

function mirrored(source: Mesh): Mesh {
  const mirror = source.clone(`${source.name}.mirrored`, null, true);
  mirror.makeGeometryUnique();
  mirror.setIndices(Array.from(mirror.getIndices()!));
  mirror.bakeTransformIntoVertices(Matrix.Scaling(-1, 1, 1));
  mirror.refreshBoundingInfo();
  return mirror;
}

function wallPieces(forge: ForgeKit): RoomPiece[] {
  const walls = arenaWalls();
  const pieces: RoomPiece[] = [];
  for (const [kind, material, radius] of [["wall", forge.materials.parapet, ROOM.wallHalfExtent],
    ["arcade", forge.materials.arcade, ARCADE_FACE]] as const) {
    for (const part of [...EIGHTH.behindFires, ...EIGHTH.between]) {
      const source = forge.walls.get(`${kind}.${part}`)!;
      for (const mirror of EIGHTH.between.includes(part) ? [false, true] : [false]) {
        const quarters = Array.from({ length: EIGHTH.quarters }, (_, quarter) => quarter);
        const step = mirror ? -part : part;
        const sections = quarters.map(quarter => (quarter * walls.length / EIGHTH.quarters + step + walls.length) % walls.length);
        const meshes = turned(mirror ? mirrored(source) : source, material,
          sections.map(section => `room.${kind}.${section}${mirror ? ".mirrored" : ""}`), quarters.map(quarter => quarter * Math.PI / 2));
        meshes.forEach((mesh, i) => {
          const angle = sections[i]! * EIGHTH.step;
          pieces.push({ meshes: [mesh], collider: kind === "wall" ? walls[sections[i]!]!.collider : null,
            side: { x: sin(angle), z: cos(angle), radius } });
        });
      }
    }
  }
  return pieces;
}

function floor(scene: Scene, forge: ForgeKit): void {
  const { slab, brass, bronze, mortar } = forge.materials;
  for (const [name, material] of [["paving", slab], ["brass", brass], ["bronze", bronze]] as const) {
    const mesh = forge.floor.get(name)!;
    mesh.name = `room.${name}`;
    mesh.material = material;
    mesh.receiveShadows = true;
    mesh.setEnabled(true);
    mesh.freezeWorldMatrix();
  }
  // The bed under the slabs, seen in their joints, and its edge, seen from outside the ring.
  const diameter = 2 * (ROOM.wallHalfExtent + ROOM.wallThickness);
  const bed = MeshBuilder.CreateCylinder("room.bed", { diameter, height: 2.4, tessellation: 96 }, scene);
  bed.position.y = -1.213;
  bed.material = mortar;
}

/** Draws `pieces` once as seen from the middle of the ring, filtered for a rough surface to reflect. */
async function reflect(scene: Scene, pieces: readonly RoomPiece[]): Promise<void> {
  const probe = new ReflectionProbe("room.reflection", REFLECTION.size, scene, true, true, true);
  probe.position = new Vector3(0, REFLECTION.height, 0);
  const meshes = pieces.flatMap(piece => piece.meshes);
  probe.cubeTexture.renderList = [...meshes];
  // A page can open in a view that draws neither image maps nor render targets, and still needs this for its other view.
  const { texturesEnabled } = scene;
  scene.texturesEnabled = true;
  await Promise.all([...new Set(meshes.map(mesh => mesh instanceof Mesh ? mesh : null))]
    .map(mesh => mesh?.material?.forceCompilationAsync(mesh, { useInstances: true })));
  probe.cubeTexture.refreshRate = 0;
  probe.cubeTexture.render();
  scene.texturesEnabled = texturesEnabled;
  await new HDRFiltering(scene.getEngine(), { quality: REFLECTION.samples }).prefilter(probe.cubeTexture);
  scene.environmentTexture = probe.cubeTexture;
}

/** Stands the room up in `scene`: its walls, its floor, and a brazier with its fire on every post. */
export async function dressForgeRoom(
  scene: Scene, forge: ForgeKit,
): Promise<{ readonly pieces: readonly RoomPiece[]; readonly fires: BurningLights }> {
  const walls = wallPieces(forge);
  floor(scene, forge);
  const posts = Array.from({ length: ARENA_POSTS.count }, (_, index) =>
    ({ name: `post${index}`, angle: index / ARENA_POSTS.count * Math.PI * 2 }));
  const braziers = turned(forge.walls.get("brazier")!, forge.materials.parapet,
    posts.map((_, i) => `room.brazier.${i}`), posts.map(post => post.angle));
  const { size, sunk, colour, intensity, burning } = FORGE_FIRE;
  const fires = new BurningLights(scene, "forge", posts.map(({ angle }): Fire => {
    const height = ARENA_POSTS.height - sunk + size.height / 2;
    const flame = new Vector3(sin(angle) * ARENA_POSTS.ring, height, cos(angle) * ARENA_POSTS.ring);
    return { flame, light: flame, size, intensity, colour: new Color3(...colour) };
  }), burning);
  scene.onDisposeObservable.addOnce(() => fires.dispose());
  // A flame ends where something solid stands in it: here only the brazier it burns in, and the depth map it reads needs no more.
  scene.enableDepthRenderer().getDepthMap().renderList = braziers;
  const stands = braziers.map((mesh, i): RoomPiece => ({ meshes: [mesh, fires.flames[i]!], collider: posts[i]!.name, side: null }));
  await reflect(scene, [...walls, ...braziers.map((mesh): RoomPiece => ({ meshes: [mesh], collider: null, side: null }))]);
  return { pieces: [...walls, ...stands], fires };
}
