/**
 * **A bout of two of the hub's fighters, built**: `a` on the left and `b` on the right (each a
 * `Configuration`, `src/app/hub/facts.ts`), `gap` m apart, as the Arena plays its link
 * (`boutSearch`): the recipe the Arena reads from it (`recipeOf`), so the link plays this bout.
 * What plays it (`hub/play.mjs`), what keeps its moments (`hub/moments.mjs`) and what draws it
 * (`hub/strip.mjs`) build the one bout, at the gaps a reading plays (`gapsOf`).
 */
import { buildBout } from "../src/app/node/evaluation.ts";
import { boutSearch } from "../src/app/hub/facts.ts";
import { recipeOf } from "../src/app/node/setup.ts";
import { arenaAttributes } from "../src/game/arena/matchup.ts";
import { BOUT_ENGINE } from "../research/bout.mjs";

/** How far apart the two start, m: the empty-hand league's gaps. */
export const GAPS = [3, 3.2, 3.4, 3.6, 3.8, 4, 4.2, 4.4, 4.6, 4.8, 5];

/** The gaps a reading of `starts` plays: `GAPS` where none is given, else that many spread evenly over them, its nearest to its farthest, each to a millimetre. */
export const gapsOf = (starts = null) => !starts ? GAPS
  : Array.from({ length: starts }, (_, k) => Math.round((GAPS[0] + (GAPS.at(-1) - GAPS[0]) * k / Math.max(1, starts - 1)) * 1000) / 1000);

/** The bout's `{ world, duel, dispose }`. */
export function builtBout(a, b, gap) {
  const search = boutSearch(a, b, gap);
  return buildBout(recipeOf(search, arenaAttributes(search), "open"), { engine: BOUT_ENGINE });
}
