/**
 * **Whether a run of the Robbed Crypt comes to its end** (`POST /tasks/robbed { by, seeds, layouts, hp, dead, tree }`, `askRobbed`): each of
 * `seeds` played in each of `layouts` by one Warrior under the Level-clearer, every other setting the level's own. `hp` is the hero's own
 * where it is given, enough to live to the far end of the level, since how often he wins is not what is asked. `dead` is how many lie among the tombs and get up. The log under
 * `.tmp/robbed/` has a line for each start (`robbed-play.mjs`) and says at its end which were stuck.
 */
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { LAYOUTS } from "../src/game/dungeon/robbed/robbed-crypt.ts";
import { BUDGET_HOURS } from "./recipe.mjs";

/** The most starts one call plays. */
const MOST = 48;

/** How a call is made, for `GET /tasks/robbed`. */
export const ROBBED_STEPS = Object.freeze([
  "POST /tasks/robbed { by, seeds: [1, 2], layouts?: [\"cut\"], hp?, dead?, tree? }",
  `Plays each seed in each layout (${Object.keys(LAYOUTS).join(", ")}; all where none is named), ${MOST} starts at the most, and says how each ended, how long it took, which`,
  "areas he saw and the longest time with nobody hurt and no new floor seen. hp is the hero's own, for a run that is to reach the level's far end.",
  "dead (0 where it is not named, 2 at the most) is how many lie among the tombs and get up: of all who lie, a line says how many were stirred, and were up within 30 s.",
  "Read the returned log: a line a start, then those that were stuck.",
]);

/** Answers a call of the route, `asked` being its body: a refusal, or the starts queued on `runs` (`LoggedRuns`) with where their log will be. */
export function askRobbed(runs, { by, seeds, layouts = Object.keys(LAYOUTS), hp = null, dead = 0, tree = "." }) {
  const refused = (status, error) => ({ status, body: { error } });
  if (!Array.isArray(seeds) || !seeds.length || !seeds.every((seed) => Number.isInteger(seed) && seed >= 0)) return refused(400, "seeds: a list of whole numbers");
  if (!Array.isArray(layouts) || !layouts.length || !layouts.every((name) => Object.hasOwn(LAYOUTS, name))) return refused(400, `layouts: some of ${Object.keys(LAYOUTS).join(", ")}`);
  if (seeds.length * layouts.length > MOST) return refused(400, `seeds, layouts: ${MOST} starts at the most`);
  if (hp !== null && !(Number.isFinite(hp) && hp > 0)) return refused(400, "hp: the hero's own, above 0");
  if (![0, 1, 2].includes(dead)) return refused(400, "dead: 0, 1 or 2");
  const checkout = runs.checkout(tree);
  const refusal = checkout ? checkout.refusal() : `no checkout ${tree}`;
  if (refusal) return refused(409, refusal);
  const started = runs.start("robbed", { by, seeds, layouts, hp, dead, tree: checkout.name }, BUDGET_HOURS, async (log) => {
    const changed = checkout.refusal();
    if (changed) return log.say(`not played: ${changed}`);
    log.say(JSON.stringify({ commit: checkout.commit(), seeds, layouts, hp, dead }));
    await log.play(["hub/robbed-play.mjs", pathToFileURL(join(checkout.path, "/")).href, JSON.stringify({ seeds, layouts, hp, dead })], runs.root);
  });
  return { status: 202, body: { playing: started, then: "GET /tasks/robbed" } };
}
