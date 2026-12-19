import kept from "../../hub/frontier.json" with { type: "json" };
import type { Loadout } from "../core/bodies/items/carried.ts";
import { MINDS } from "./catalog.ts";
import type { FrontierFighter } from "./hub/ratings.ts";

export type { FrontierFighter } from "./hub/ratings.ts";

/** The frontier the hub keeps for the game (`hub/frontier.mjs`), the cheapest first. */
const frontier = kept as readonly FrontierFighter[];

/**
 * **The frontier for a body of `model` holding `loadout`**, as the hub kept it when this build was
 * made: the fighters no other is both stronger and cheaper than, the cheapest first; those of its
 * own physique only, which the Arena does not set; and those whose Mind the game still has (a preset
 * deleted since is not; a Mind given as its config is its own).
 */
export function frontierFor(model: string, loadout: Loadout): readonly FrontierFighter[] {
  return frontier.filter(({ configuration: c }) => c.body === model && c.loadout[0] === loadout.left && c.loadout[1] === loadout.right
    && Object.keys(c.physique).length === 0 && (typeof c.mind !== "string" || Object.hasOwn(MINDS, c.mind)));
}
