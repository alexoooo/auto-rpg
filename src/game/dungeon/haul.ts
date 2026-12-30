import type { Item } from "../../core/bodies/items/carried.ts";
import type { DungeonMap } from "./map.ts";
import type { RunStatus } from "./run.ts";

/**
 * **What a run that ended won**: what lies in the places nobody holds any more, for one who left on his feet, and nothing for one who fell.
 * `alive` says of each foe, by his place among the spawns, whether he still lives.
 */
export function haulOf({ posts = [], yields = [] }: DungeonMap, status: RunStatus, alive: (spawn: number) => boolean): readonly Item[] {
  if (status !== "won") return [];
  return yields.filter(({ held }) => !posts.some(({ group }, i) => held.includes(group) && alive(i))).map(({ item }) => item);
}
