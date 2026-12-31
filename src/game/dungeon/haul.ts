import type { Item } from "../../core/bodies/items/carried.ts";
import type { DungeonMap, Point } from "./map.ts";
import type { RunStatus } from "./run.ts";

/**
 * **What a run that ended won**: what lies in the places nobody holds any more, of what was seen, for one who left on his feet, and
 * nothing for one who died. `alive` says of each foe, by his place among the spawns, whether he still lives, and `seen` of a place
 * whether anybody of the party has seen it.
 */
export function haulOf(
  { posts = [], yields = [] }: DungeonMap, status: RunStatus, alive: (spawn: number) => boolean, seen: (at: Point) => boolean,
): readonly Item[] {
  if (status !== "won") return [];
  const holds = (held: readonly string[]) => posts.some(({ group }, i) => held.includes(group) && alive(i));
  return yields.filter(({ at, held }) => seen(at) && !holds(held)).map(({ item }) => item);
}
