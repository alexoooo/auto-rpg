import kept from "../../hub/frontier.json" with { type: "json" };
import type { Loadout } from "../core/bodies/items/carried.ts";
import { boutRefusal } from "./hub/facts.ts";
import type { FrontierFighter } from "./hub/ratings.ts";

export type { FrontierFighter } from "./hub/ratings.ts";

/** The frontier the hub keeps for the game (`hub/frontier.mjs`), the cheapest first. */
const frontier = kept as readonly FrontierFighter[];

/**
 * **The frontier for a body of `model` holding `loadout`**, as the hub kept it when this build was
 * made (`listedOf`): a few of the fighters no other is both stronger and cheaper than, the cheapest first, those the game
 * can play (`boutRefusal`): not one whose Mind was deleted since, or reads a data version kept on the
 * hub's machine alone.
 */
export function frontierFor(model: string, loadout: Loadout, listed = frontier): readonly FrontierFighter[] {
  return listed.filter(({ configuration: c }) => c.body === model && c.loadout[0] === loadout.left && c.loadout[1] === loadout.right
    && boutRefusal(c) === null);
}
