import type { SolidSense } from "../../core/bodies/object-senses.ts";
import { navigationPath } from "../../skills/locomotion/shared/navigation/route-search.ts";
import { clearSegment, distance, findPath, knownExit, type Door, type DungeonMap, type Point } from "./map.ts";
import { DOOR_OPEN_DISTANCE } from "./solids.ts";

/** Stand in front of the doorway, inside its opening radius with room to stop. */
function besideDoor(door: Door, from: Point): Point {
  const sign = from[door.axis] < door.point[door.axis] ? -1 : 1;
  return { ...door.point, [door.axis]: door.point[door.axis] + sign * DOOR_OPEN_DISTANCE * .8 };
}

/** Come square to the open gate when the wall still cuts across the walk to the exit. */
export function exitGoal(map: DungeonMap, explored: ReadonlySet<number>, from: Point, radius: number): Point | null {
  const exit = knownExit(map, explored);
  if (!exit || !map.battle || clearSegment(map, from, exit, radius, true)) return exit;
  return besideDoor(map.doors[map.battle.exitDoor]!, from);
}

/** Earliest contact of a segment with a closed physical door's inflated horizontal box. */
function crossing(from: Point, to: Point, solid: SolidSense, radius: number): number | null {
  if (solid.kind !== "box") throw new Error("a Crypt door must be a box");
  let first = 0;
  let last = 1;
  for (const [axis, k] of [["x", 0], ["z", 2]] as const) {
    const low = solid.centre[k] - solid.size[k] / 2 - radius;
    const high = solid.centre[k] + solid.size[k] / 2 + radius;
    const delta = to[axis] - from[axis];
    if (delta === 0) { if (from[axis] < low || from[axis] > high) return null; }
    else {
      const a = (low - from[axis]) / delta;
      const b = (high - from[axis]) / delta;
      first = Math.max(first, Math.min(a, b));
      last = Math.min(last, Math.max(a, b));
      if (first > last) return null;
    }
  }
  return first;
}

/**
 * The map's search identifies the first interactable door toward an objective. It does not
 * drive a path: the common navigator must reach the near-side opening point against actual
 * collider geometry. Staging at four fifths of the opening radius leaves room to stop inside it.
 */
export function doorApproach(
  map: DungeonMap,
  solids: readonly SolidSense[],
  from: Point,
  goal: Point,
  radius: number,
): { door: number; point: Point } | null {
  const route = findPath(map, from, goal, radius);
  let start = from;
  for (const end of route) {
    let found: { door: typeof map.doors[number]; fraction: number } | null = null;
    for (const door of map.doors.filter(door => !door.open && door.id !== map.battle?.exitDoor)) {
      const solid = solids.find(solid => solid.name === `door.${door.id}`);
      if (!solid) continue;
      const fraction = crossing(start, end, solid, radius);
      if (fraction !== null && (!found || fraction < found.fraction)) found = { door, fraction };
    }
    if (found) {
      const { door } = found;
      const point = besideDoor(door, start);
      if (distance(from, point) > 0 && navigationPath(from, point, solids, radius).length) return { door: door.id, point };
      return null;
    }
    start = end;
  }
  return null;
}
