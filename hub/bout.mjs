/**
 * **A bout of two of the hub's fighters, built**: `a` on the left and `b` on the right (each a
 * `Configuration`, `src/app/hub-record.ts`), `gap` m apart, as the Arena plays its link
 * (`boutSearch`): the recipe the Arena reads from it (`recipeOf`), so the link plays this bout.
 * What plays it (`hub/play.mjs`) and what draws it (`hub/strip.mjs`) build the one bout.
 */
import { buildBout } from "../src/app/node/evaluation.ts";
import { boutSearch } from "../src/app/hub-record.ts";
import { recipeOf } from "../src/app/node/setup.ts";
import { arenaAttributes } from "../src/game/arena/matchup.ts";
import { BOUT_ENGINE } from "../research/bout.mjs";

/** The bout's `{ world, duel, dispose }`. */
export function builtBout(a, b, gap) {
  const search = boutSearch(a, b, gap);
  return buildBout(recipeOf(search, arenaAttributes(search), "open"), { engine: BOUT_ENGINE });
}
