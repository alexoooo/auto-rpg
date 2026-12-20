import type { FixedCollider, PhysicsWorld } from "../../core/physics/engine.ts";
import { hypot } from "../../core/math/real.ts";
import { solidSenses, type SolidSense } from "../../core/bodies/object-senses.ts";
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
  /** Open ordinary doors by proximity and the exit gate only once its defenders are defeated. */
  updateDoors(view: { actors: readonly Point[]; enemiesAlive: boolean }): void;
  /** Rebuild detached observations after the owning state is restored. */
  refresh(): void;
  /** Opens the doors of these ids, as a run in another world says it opened them. */
  opened(ids: readonly number[]): void;
  /** Removes the level's colliders from the physics world. */
  dispose(): void;
}

/**
 * **The level's solids**, nothing drawn: fixed boxes in `physics` (`solids`), the floor's slab, each obstacle, the
 * walls in runs of up to four cells, and each door until it opens (`opened` is told of each it opens). With no
 * `physics`, `solids` still says what it would have put there. A crypt run is built on these alone (`DungeonRun`).
 */
export function dungeonSolids(map: DungeonMap, physics?: PhysicsWorld, opened: (door: Door) => void = () => {}): DungeonLevel {
  const colliders: FixedCollider[] = [];
  const solids: DungeonSolid[] = [];
  const box = ({ name, part, centre, size }: Omit<DungeonSolid, "kind">): FixedCollider | null => {
    solids.push({ name, kind: "box", part, centre, size });
    if (!physics) return null;
    const collider = physics.addFixedBox(centre, size);
    colliders.push(collider);
    return collider;
  };
  box({ name: "dungeon slab", part: "slab", centre: [(map.size - 1) / 2, -0.5, (map.size - 1) / 2], size: [map.size, 1, map.size] });
  for (const o of map.obstacles ?? []) {
    box({ name: o.id, part: "obstacle", centre: [o.x, o.height / 2, o.z], size: [o.width, o.height, o.depth] });
  }
  // `wallSurface` draws the walls' outer skin; these are what a body meets.
  for (let z = 0; z < map.size; z++) for (let x = 0; x < map.size;) {
    if (!boundary(map, x, z)) {
      x++;
      continue;
    }
    const start = x;
    while (x < map.size && x - start < 4 && boundary(map, x, z)) x++;
    box({ name: `wall.${z}.${start}`, part: "wall", centre: [(start + x - 1) / 2, WALL_HEIGHT / 2, z], size: [x - start, WALL_HEIGHT, 1] });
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
    updateDoors({ actors, enemiesAlive }) {
      open(map.doors.filter(door => door.id === map.battle?.exitDoor ? !enemiesAlive
        : actors.some(p => hypot(p.x - door.point.x, p.z - door.point.z) < DOOR_OPEN_DISTANCE)));
    },
    refresh() { sensed = senseSolids(); },
    opened(ids: readonly number[]) { open(map.doors.filter(door => ids.includes(door.id))); },
    dispose() { for (const collider of colliders) collider.dispose(); },
  };
}
