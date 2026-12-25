import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh.js";
import { VertexBuffer } from "@babylonjs/core/Buffers/buffer.js";
import { Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import type { Material } from "@babylonjs/core/Materials/material.js";
import type { AssetContainer } from "@babylonjs/core/assetContainer.js";

import type { SolidSense } from "../../../core/bodies/object-senses.ts";
import type { Vec3 } from "../../../core/quantity.ts";
import { cos, sin } from "../../../core/math/real.ts";
import { assembleCryptKit } from "../environment/crypt-kit.ts";
import { levelDefinition, type ArenaLevel } from "../../../game/arena/levels.ts";
import { arenaSolids } from "../../../game/arena/solids.ts";
import type { RoomPiece } from "./forge-room.ts";

interface ShadowRegistry {
  add(mesh: AbstractMesh): void;
  remove(mesh: AbstractMesh): void;
}

/** A place in the scene, m. */
export interface Place {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

const CARTESIAN_AXES = Object.freeze(["x", "y", "z"] as const);

/** The corners of a solid, which is the space between them. */
function corners(solid: SolidSense): readonly Vec3[] {
  if (solid.kind === "hull") return solid.points;
  const [x, y, z] = solid.centre;
  const [c, s] = [cos(solid.turn ?? 0), sin(solid.turn ?? 0)];
  return [-.5, .5].flatMap(i => [-.5, .5].flatMap(j => [-.5, .5].map((k): Vec3 => {
    const [across, along] = [i * solid.size[0], k * solid.size[2]];
    return [x + across * c + along * s, y + j * solid.size[1], z - across * s + along * c];
  })));
}

/** The ways a drawn piece is measured against its solid: up, down, and round about at every turn the room's solids face. */
const MEASURED: readonly Vec3[] = Object.freeze([[0, 1, 0], [0, -1, 0],
  ...Array.from({ length: 48 }, (_, i): Vec3 => [sin(i * Math.PI / 24), 0, cos(i * Math.PI / 24)])]);
/** How far a drawn piece may stand out of its solid, m. */
const STANDS_OUT = .01;

/**
 * What is wrong with the pairs of a drawn mesh and the solid it stands for: one whose solid is not in the arena, or that
 * stands out of it, so that a body would pass through what is seen.
 */
export function validateSolidVisuals(
  pairs: readonly { readonly mesh: AbstractMesh; readonly collider: string }[],
  solids: readonly SolidSense[],
): string[] {
  const farthest = (points: readonly Vec3[], way: Vec3) =>
    points.reduce((most, p) => Math.max(most, p[0] * way[0] + p[1] * way[1] + p[2] * way[2]), -Infinity);
  return pairs.flatMap(({ mesh, collider }) => {
    const solid = solids.find(one => one.name === collider);
    if (!solid) return [`${mesh.name} stands for ${collider}, which is not in the arena`];
    const world = mesh.computeWorldMatrix(true);
    const positions = mesh.getVerticesData(VertexBuffer.PositionKind)!;
    const drawn: Vec3[] = [];
    for (let i = 0; i < positions.length; i += 3) {
      const at = Vector3.TransformCoordinates(Vector3.FromArray(positions, i), world);
      drawn.push([at.x, at.y, at.z]);
    }
    const held = corners(solid);
    const out = Math.max(...MEASURED.map(way => farthest(drawn, way) - farthest(held, way)));
    return out > STANDS_OUT ? [`${mesh.name} stands ${out.toFixed(3)} m out of ${collider}`] : [];
  });
}

/** Whether the way from `from` to `to` passes through the box round `mesh`. */
function standsBetween(from: Place, to: Place, mesh: AbstractMesh): boolean {
  const bounds = mesh.getBoundingInfo().boundingBox;
  let first = 0;
  let last = 1;
  for (const axis of CARTESIAN_AXES) {
    const start = from[axis];
    const low = bounds.minimumWorld[axis];
    const high = bounds.maximumWorld[axis];
    const delta = to[axis] - start;
    if (Math.abs(delta) < 1e-9) {
      if (start < low || start > high) return false;
      continue;
    }
    const a = (low - start) / delta;
    const b = (high - start) / delta;
    first = Math.max(first, Math.min(a, b));
    last = Math.min(last, Math.max(a, b));
    if (first > last) return false;
  }
  return true;
}

/** The Arena's room in a scene, and the furniture of its level. */
export interface ArenaRoom {
  /** Stands `level`'s furniture up in place of the last one's, and gives its meshes. */
  setLevel(level: ArenaLevel, kit: AssetContainer | undefined): readonly AbstractMesh[];
  /** Shows the walls the camera is on the inner side of, and what stands in the ring but where it is before a target. */
  updateOcclusion(camera: Place, targets: readonly Place[]): void;
}

/**
 * The room of `pieces`. The world that steps the bout holds the solids (`addArenaSolids`, `src/game/arena/solids.ts`);
 * here each piece that stands for one is held to it (`validateSolidVisuals`).
 */
export function arenaRoom(pieces: readonly RoomPiece[], furniture: Material, shadows: ShadowRegistry): ArenaRoom {
  const refuse = (faults: readonly string[]) => {
    if (faults.length) throw new Error(faults.join("\n"));
  };
  refuse(validateSolidVisuals(
    pieces.flatMap(({ meshes, collider }) => collider ? [{ mesh: meshes[0]!, collider }] : []), arenaSolids()));
  let removeFurniture = () => {};
  return {
    setLevel(level, kit) {
      const placements = levelDefinition(level).furniture;
      if (placements.length && !kit) throw new Error(`${level} needs the Crypt kit`);
      const props = kit && placements.length ? assembleCryptKit(kit, placements.map(entry => entry.placement), { merge: false }) : [];
      for (const mesh of props) {
        mesh.material = furniture;
        mesh.receiveShadows = true;
        shadows.add(mesh);
      }
      const remove = () => {
        for (const mesh of props) {
          shadows.remove(mesh);
          mesh.dispose(false, false);
        }
      };
      const faults = validateSolidVisuals(
        props.map(mesh => ({ mesh, collider: mesh.metadata.kitPlacement.obstacleId as string })), placements.map(entry => entry.solid));
      if (faults.length) remove();
      refuse(faults);
      removeFurniture();
      removeFurniture = remove;
      return props;
    },
    updateOcclusion(camera, targets) {
      for (const { meshes, side } of pieces) {
        const shown = side ? camera.x * side.x + camera.z * side.z < side.radius
          : !targets.some(target => standsBetween(camera, target, meshes[0]!));
        for (const mesh of meshes) mesh.isVisible = shown;
      }
    },
  };
}
