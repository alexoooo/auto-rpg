import type { SolidSense } from "../../core/bodies/object-senses.ts";
import { cos, sin } from "../../core/math/real.ts";
import { deepFreeze } from "../../core/state.ts";

import type { Vec3 } from "../../core/quantity.ts";
import { cryptFurnishing } from "../environment/furniture.ts";
import type { ArenaSeat as Side } from "./seat.ts";

/** Court columns leave open routes on either side of its central obstruction, m. */
const court = [
  ...[[0, 0], [-3, -3], [-3, 3], [3, -3], [3, 3]].map(([x, z], i) => cryptFurnishing("column", `court.column.${i}`, x!, z!)),
  cryptFurnishing("tomb", "court.tomb", 0, 5), cryptFurnishing("bench", "court.bench", 0, -5),
];

/** Where each side stands, along x across the centre, and which way it faces (rad, zero facing +z): each toward the other. */
const FACING = { left: { direction: [-1, 0, 0], heading: Math.PI / 2 }, right: { direction: [1, 0, 0], heading: -Math.PI / 2 } } as const;

/** A stage's content and spawn policy, independent of either renderer or physics engine. */
export const LEVELS = deepFreeze({
  open: { label: "Open stage", gap: { default: 4, min: 0, max: 24 }, furniture: [] as typeof court,
    spawns: FACING },
  "obstacle-court": { label: "Obstacle court", gap: { default: 6, min: 4, max: 8 }, furniture: court,
    spawns: FACING },
});

export type ArenaLevel = keyof typeof LEVELS;

/** A recipe's level must exist; a misspelled stage never silently changes its environment. */
export function levelDefinition(level: ArenaLevel = "open") {
  if (!Object.hasOwn(LEVELS, level)) throw new Error(`unknown Arena level ${level}`);
  return LEVELS[level];
}

/** Whether `level` lets its two stand `distance` apart, m: more than nothing, within its gap's range. */
export function gapFits(level: ArenaLevel, distance: number): boolean {
  const { min, max } = levelDefinition(level).gap;
  return Number.isFinite(distance) && distance > 0 && distance >= min && distance <= max;
}

/** Spawn pairs scale only within their level's allowed gap; geometry is checked after posing. */
export function levelSpawn(level: ArenaLevel, side: Side, gap?: number): { position: Vec3; heading: number } {
  const definition = levelDefinition(level);
  const distance = gap ?? definition.gap.default;
  if (!gapFits(level, distance))
    throw new Error(`invalid starting gap ${distance} for ${level}`);
  const spawn = definition.spawns[side];
  const [x, y, z] = spawn.direction;
  return { position: [x * distance / 2, y * distance / 2, z * distance / 2], heading: spawn.heading };
}

/** Conservative overlap of posed collider bounds with a level's boxes or hull bounds. */
function overlaps(body: SolidSense, solid: SolidSense): boolean {
  if (body.kind !== "box") throw new Error("spawn collider bounds must be boxes");
  let centre: Vec3;
  let size: Vec3;
  let turn = 0;
  switch (solid.kind) {
    case "box":
      ({ centre, size } = solid);
      turn = solid.turn ?? 0;
      break;
    case "hull": {
      const low = [Infinity, Infinity, Infinity];
      const high = [-Infinity, -Infinity, -Infinity];
      for (const p of solid.points) for (let k = 0; k < 3; k++) {
        low[k] = Math.min(low[k]!, p[k]!);
        high[k] = Math.max(high[k]!, p[k]!);
      }
      centre = [(low[0]! + high[0]!) / 2, (low[1]! + high[1]!) / 2, (low[2]! + high[2]!) / 2];
      size = [high[0]! - low[0]!, high[1]! - low[1]!, high[2]! - low[2]!];
      break;
    }
    default: {
      const never: never = solid;
      throw new Error(`unknown level solid ${never}`);
    }
  }
  const c = cos(turn);
  const s = sin(turn);
  const dx = body.centre[0] - centre[0];
  const dz = body.centre[2] - centre[2];
  return Math.abs(body.centre[1] - centre[1]) < (body.size[1] + size[1]) / 2
    && Math.abs(c * dx - s * dz) < (Math.abs(c) * body.size[0] + Math.abs(s) * body.size[2] + size[0]) / 2
    && Math.abs(s * dx + c * dz) < (Math.abs(s) * body.size[0] + Math.abs(c) * body.size[2] + size[2]) / 2;
}

/** A spawn clears every solid above its supporting floor, with attached loadout geometry included. */
export function spawnClearanceFaults(bounds: readonly SolidSense[], solids: readonly SolidSense[]): string[] {
  return bounds.flatMap(body => solids.filter(solid => solid.name !== "ground" && overlaps(body, solid))
    .map(solid => `${body.name} overlaps ${solid.name} at spawn`));
}
