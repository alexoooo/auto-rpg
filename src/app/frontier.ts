import kept from "../../hub/frontier.json" with { type: "json" };
import type { Loadout } from "../core/bodies/items/carried.ts";
import type { MindConfig } from "../minds/catalog/config.ts";
import { isOptionMind } from "../minds/option/assembly/config.ts";
import { MINDS } from "./catalog.ts";
import { boutRefusal, mindKey, mindOf } from "./hub/facts.ts";
import type { FrontierFighter } from "./hub/ratings.ts";

export type { FrontierFighter } from "./hub/ratings.ts";

/** The fighters the hub lists for the game (`hub/frontier.mjs`), the weakest first. */
const frontier = kept as readonly FrontierFighter[];

/**
 * **The frontier for a body of `model` holding `loadout`**, as the hub kept it when this build was
 * made (`listedOf`): a few fighters across the range they rate, the weakest first, those the game
 * can play (`boutRefusal`): not one whose Mind was deleted since, or reads a data version kept on the
 * hub's machine alone.
 */
export function frontierFor(model: string, loadout: Loadout, listed = frontier): readonly FrontierFighter[] {
  return listed.filter(({ configuration: c }) => c.body === model && c.loadout[0] === loadout.left && c.loadout[1] === loadout.right
    && boutRefusal(c) === null);
}

/** The opponent that never attacks (`OPTION_PRESETS`'s `still`), by its preset's id. */
export const DUMMY = "still";

const STYLES = Object.freeze({
  dummy: "Dummy",
  ranked: "Reflex",
  unsearched: "Impulsive",
  judged: "Tactician",
  summed: "Planner",
});

/**
 * **What the game calls a fighter of `mind`**, by how it chooses, so one the hub lists later is named as it
 * is listed: by rank, by its next move's worth alone, or by a search whose lines end in a judged state or in
 * the life dealt and taken along them. Null for a Mind that chooses no such way.
 */
export function styleOf(mind: MindConfig): string | null {
  if (mindKey(mind) === mindKey(MINDS[DUMMY]!.config)) return STYLES.dummy;
  const chooser = isOptionMind(mind) ? mind.chooser : undefined;
  if (chooser?.kind === "ranked" || chooser?.kind === "unsearched") return STYLES[chooser.kind];
  if (chooser?.kind !== "tree") return null;
  return (chooser.leaf ?? "tail") === "tail" ? STYLES.summed : STYLES.judged;
}

/** The name of the fighter of the frontier whose Mind `mind` is, on any body; null where it is none's. */
export function listedName(mind: MindConfig): string | null {
  const key = mindKey(mind);
  const one = frontier.find(({ configuration }) => {
    const own = mindOf(configuration);
    return own !== null && mindKey(own) === key;
  });
  return one ? styleOf(mind) : null;
}
