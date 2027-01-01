/**
 * **A carried strike's throws read one by one** (`POST /throws`, `askThrows`): a few settings of one strike thrown from the same starts,
 * half standing and half walked up from farther, at the drill's Warrior or in the air, by `research/skills/strikes/throws.mjs`. It reads
 * what no drill's value says: how far the hips and the chest turn, how high the hand winds, how fast and how square the edge goes, and
 * what the blade met; each setting is set against the first, throw by throw. A motion being worked out is thrown by its own task on the hub,
 * once its look has a verdict: what it looks like is known before what it measures.
 */
import { BUDGET_HOURS, developedRefusal, orderRefusal } from "./recipe.mjs";

const SCRIPT = "research/skills/strikes/throws.mjs";
/** Whom a throw is at: a Warrior who stands, goes round him or walks in on him, or nobody, one standing where he is seen and met by nothing. */
const FOES = Object.freeze({ struck: "at a Warrior", round: "at a Warrior going round him", press: "at a Warrior walking in on him", none: "in the air" });
/** The most throws of a setting, and the most settings. */
const MOST = Object.freeze({ throws: 400, settings: 8 });
const NAME = /^[a-z0-9-]+$/, VARIATION = /^[a-z][a-z-]*\/[a-z][a-z-]*$/;

const SHAPE = "{ by, body, loadout: [left, right], skill, foe, throws, seed, settings: [{ name, variation?, tuning? }] }";

/** Why `asked` is not a call of the route, or null. */
function fault({ body, loadout, skill, foe, throws, seed, settings }) {
  if (typeof body !== "string" || typeof skill !== "string" || !Array.isArray(loadout) || loadout.length !== 2) return `${SHAPE}: skill, the table's name for the strike`;
  if (!Object.hasOwn(FOES, foe)) return `foe: ${Object.keys(FOES).join(" or ")}`;
  if (!Number.isInteger(throws) || throws < 2 || throws > MOST.throws || throws % 2) return `throws: an even number, ${MOST.throws} at the most`;
  if (!Number.isInteger(seed)) return "seed: a whole number, the starts'";
  if (!Array.isArray(settings) || !settings.length || settings.length > MOST.settings) return `settings: 1 to ${MOST.settings} of them, the first the one the others are set against`;
  if (!settings.every((one) => NAME.test(one?.name)) || new Set(settings.map((one) => one.name)).size < settings.length) return "settings: each a name of its own, of small letters, figures and hyphens";
  if (!settings.every((one) => one.variation === undefined ? one.tuning === undefined : VARIATION.test(one.variation))) return "settings: a variation as skill/variation, named wherever a tuning is given";
  return null;
}

/** Answers a call of the route, `asked` being its body: a refusal, or the throws queued on `runs` (`LoggedRuns`) with where their log will be.
 * A setting that names a variation not landed, or sets a `tuning` over one, is a motion being developed, by the record's `events`.
 */
export function askThrows(runs, asked, events) {
  const { by, body, loadout, skill, foe = "struck", throws, seed = 1, settings } = asked, refused = (status, error) => ({ status, body: { error } });
  const wrong = fault({ body, loadout, skill, foe, throws, seed, settings });
  if (wrong) return refused(400, wrong);
  const on = { kind: "throws", root: runs.checkout(".").path }, tuned = settings.filter((one) => one.tuning).map((one) => developedRefusal(events, body, one.variation, on));
  const held = orderRefusal(events, [{ body, skills: settings.flatMap((one) => one.variation ?? []) }], on) ?? tuned.find(Boolean);
  if (held) return refused(409, held);
  const checkout = runs.checkout("."), changed = checkout.refusal();
  if (changed) return refused(409, changed);
  const started = runs.start("throws", { by, body, loadout, skill, foe, throws, seed, settings }, BUDGET_HOURS, async (log) => {
    const since = checkout.refusal();
    if (since) return log.say(`not played: ${since}`);
    const out = log.file.replace(/\.log$/, "");
    log.say(`${skill} on ${body} holding ${loadout.join(" and ")}, ${throws} throws of each ${FOES[foe]}, starts of seed ${seed}, at ${checkout.commit()}`);
    await log.play([SCRIPT, JSON.stringify({ body, loadout: loadout.join(), skill, foe, throws, seed, settings, out })], checkout.path);
  });
  return { status: 202, body: { playing: started, then: "GET /throws" } };
}
