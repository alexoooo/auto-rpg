import record from "../../hub/log.jsonl?raw";
import type { Loadout } from "../core/bodies/items/carried.ts";
import { readRecord } from "./hub/facts.ts";
import { frontierOf, type FrontierFighter } from "./hub/ratings.ts";

export type { FrontierFighter } from "./hub/ratings.ts";

let frontier: readonly FrontierFighter[] | null = null;

/**
 * **The frontier for a body of `model` holding `loadout`**, from the hub's record as this build
 * holds it (`frontierOf`): the fighters no other is both stronger and cheaper than, the cheapest
 * first; those of its own physique only, which the Arena does not set.
 */
export function frontierFor(model: string, loadout: Loadout): readonly FrontierFighter[] {
  frontier ??= frontierOf(readRecord(record));
  return frontier.filter(({ configuration: c }) => c.body === model && c.loadout[0] === loadout.left && c.loadout[1] === loadout.right
    && Object.keys(c.physique).length === 0);
}
