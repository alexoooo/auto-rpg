import type { FixedCollider, PhysicsWorld } from "../../core/physics/engine.ts";
import { hypot } from "../../core/math/real.ts";
import { solidSenses, type SolidSense } from "../../core/bodies/object-senses.ts";
import { addSolid } from "../environment/standing.ts";
import { boundary, WALL_HEIGHT } from "./fog.ts";
import type { Door, DungeonMap, Point } from "./map.ts";

/** A body inside this distance opens a door, m; interaction staging stays inside the same radius. */
export const DOOR_OPEN_DISTANCE = 2.5;

/** A fixed box the level puts in the physics world: its name, which part of the level it is, and its centre and full size, world, m. */
export interface DungeonSolid {
  readonly name: string;
  readonly kind: "box";
  readonly part: "slab" | "obstacle" | "wall" | "door";
  readonly centre: readonly [number, number, number];
  readonly size: readonly [number, number, number];
}

/** The level `dungeonSolids` builds: its fixed boxes, what senses read of them, and its doors' opening. */
export interface DungeonLevel {
  /** Every fixed box the level put in the physics world, in the order it was built; an opened door's stays listed. */
  readonly solids: readonly DungeonSolid[];
  /** Current detached collision geometry, replaced only when a door opens. */
  readonly sensedSolids: readonly SolidSense[];
  /**
   * Open ordinary doors to whoever is near, and the exit gate once the level is `cleared` of its defenders, or before that to one of
   * `leaving`, the places of those who may leave sooner.
   */
  updateDoors(view: { actors: readonly Point[]; cleared: boolean; leaving: readonly Point[] }): void;
  /** Rebuild detached observations after the owning state is restored. */
  refresh(): void;
  /** Opens the doors of these ids, as a run in another world says it opened them. */
  opened(ids: readonly number[]): void;
  /** Removes the level's colliders from the physics world. */
  dispose(): void;
}

/** A straight stretch of wall: its first cell, which way it goes on, and how many cells it is. */
interface WallRun {
  readonly x: number;
  readonly z: number;
  readonly along: "x" | "z";
  readonly cells: number;
}

/**
 * The walls in whole straight runs, along x and along z, crossing where they meet; a cell in neither is a run of one. No run
 * is cut: at a joint in a flat wall a hand pressed in is pushed aside by both pieces and out by neither, and is held there.
 */
function wallRuns(map: DungeonMap): WallRun[] {
  const runs: WallRun[] = [];
  const stands = (x: number, z: number) => x >= 0 && z >= 0 && x < map.size && z < map.size && boundary(map, x, z);
  for (const [along, dx, dz] of [["x", 1, 0], ["z", 0, 1]] as const) {
    for (let z = 0; z < map.size; z++) for (let x = 0; x < map.size; x++) {
      if (!stands(x, z) || stands(x - dx, z - dz)) continue;
      let cells = 1;
      while (stands(x + cells * dx, z + cells * dz)) cells++;
      const alone = along === "x" && !stands(x, z - 1) && !stands(x, z + 1);
      if (cells > 1 || alone) runs.push({ x, z, along, cells });
    }
  }
  return runs;
}

/**
 * **The level's solids**, nothing drawn: fixed boxes in `physics` (`solids`), the floor's slab, each obstacle, the
 * walls in whole straight runs (`wallRuns`), and each door until it opens (`opened` is told of each it opens). With no
 * `physics`, `solids` still says what it would have put there. A crypt run is built on these alone (`DungeonRun`).
 */
export function dungeonSolids(map: DungeonMap, physics?: PhysicsWorld, opened: (door: Door) => void = () => {}): DungeonLevel {
  const colliders: FixedCollider[] = [];
  const solids: DungeonSolid[] = [];
  const box = (given: Omit<DungeonSolid, "kind">): FixedCollider | null => {
    const solid = { ...given, kind: "box" } as const;
    solids.push(solid);
    if (!physics) return null;
    const collider = addSolid(physics, solid);
    colliders.push(collider);
    return collider;
  };
  box({ name: "dungeon slab", part: "slab", centre: [(map.size - 1) / 2, -0.5, (map.size - 1) / 2], size: [map.size, 1, map.size] });
  for (const o of map.obstacles ?? []) {
    box({ name: o.id, part: "obstacle", centre: [o.x, o.height / 2, o.z], size: [o.width, o.height, o.depth] });
  }
  // `wallSurface` draws the walls' outer skin; these are what a body meets.
  for (const { x, z, along, cells } of wallRuns(map)) {
    const middle = (cells - 1) / 2;
    box({ name: `wall.${z}.${x}.${along}`, part: "wall",
      centre: along === "x" ? [x + middle, WALL_HEIGHT / 2, z] : [x, WALL_HEIGHT / 2, z + middle],
      size: along === "x" ? [cells, WALL_HEIGHT, 1] : [1, WALL_HEIGHT, cells] });
  }
  const doors = map.doors.map(d => d.open ? null : box({
    name: `door.${d.id}`,
    part: "door",
    centre: [d.point.x, 1.25, d.point.z],
    size: [d.axis === "x" ? 0.35 : 3, 2.5, d.axis === "z" ? 0.35 : 3],
  }));
  const senseSolids = () => solidSenses(solids.filter(solid =>
    solid.part !== "door" || !map.doors.find(door => solid.name === `door.${door.id}`)?.open));
  let sensed = senseSolids();
  /** Opens each of `opening` still closed: its collider gone. */
  const open = (opening: readonly Door[]) => {
    let changed = false;
    for (const door of opening) if (!door.open) {
      door.open = true;
      changed = true;
      doors[door.id]?.dispose();
      opened(door);
    }
    if (changed) sensed = senseSolids();
  };
  return {
    solids,
    get sensedSolids() { return sensed; },
    updateDoors({ actors, cleared, leaving }) {
      const near = (door: Door, those: readonly Point[]) =>
        those.some(p => hypot(p.x - door.point.x, p.z - door.point.z) < DOOR_OPEN_DISTANCE);
      open(map.doors.filter(door => door.id === map.battle?.exitDoor ? cleared || near(door, leaving) : near(door, actors)));
    },
    refresh() { sensed = senseSolids(); },
    opened(ids: readonly number[]) { open(map.doors.filter(door => ids.includes(door.id))); },
    dispose() { for (const collider of colliders) collider.dispose(); },
  };
}
