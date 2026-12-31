/**
 * **A carried strike's throws read one by one** (`POST /throws`, `askThrows`): a few settings of one strike thrown from the same starts,
 * half standing and half walked up from farther, at the drill's Warrior or in the air, by `research/skills/strikes/throws.mjs`. It reads
 * what no drill's value says: how far the hips and the chest turn, how high the hand winds, how fast and how square the edge goes, and
 * what the blade met; each setting is set against the first, throw by throw. A skill's motion is worked out on it before its task on the
 * hub asks what it is worth.
 */
import { BUDGET_HOURS } from "./recipe.mjs";

const SCRIPT = "research/skills/strikes/throws.mjs";
/** Whom a throw is at: the drill's Warrior, or nobody, the Warrior standing where he is seen and met by nothing. */
const FOES = Object.freeze(["struck", "none"]);
/** The most throws of a setting, and the most settings. */
const MOST = Object.freeze({ throws: 400, settings: 8 });
const NAME = /^[a-z0-9-]+$/;

const SHAPE = "{ by, body, loadout: [left, right], skill, foe, throws, seed, settings: [{ name, variation?, tuning? }] }";

/** Why `asked` is not a call of the route, or null. */
function fault({ body, loadout, skill, foe, throws, seed, settings }) {
  if (typeof body !== "string" || typeof skill !== "string" || !Array.isArray(loadout) || loadout.length !== 2) return `${SHAPE}: skill, the table's name for the strike`;
  if (!FOES.includes(foe)) return `foe: ${FOES.join(" or ")}`;
  if (!Number.isInteger(throws) || throws < 2 || throws > MOST.throws || throws % 2) return `throws: an even number, ${MOST.throws} at the most`;
  if (!Number.isInteger(seed)) return "seed: a whole number, the starts'";
  if (!Array.isArray(settings) || !settings.length || settings.length > MOST.settings) return `settings: 1 to ${MOST.settings} of them, the first the one the others are set against`;
  if (!settings.every((one) => NAME.test(one?.name)) || new Set(settings.map((one) => one.name)).size < settings.length) return "settings: each a name of its own, of small letters, figures and hyphens";
  return null;
}

/** Answers a call of the route, `asked` being its body: a refusal, or the throws queued on `runs` (`LoggedRuns`) with where their log will be. */
export function askThrows(runs, asked) {
  const { by, body, loadout, skill, foe = "struck", throws, seed = 1, settings } = asked, refused = (status, error) => ({ status, body: { error } });
  const wrong = fault({ body, loadout, skill, foe, throws, seed, settings });
  if (wrong) return refused(400, wrong);
  const checkout = runs.checkout("."), changed = checkout.refusal();
  if (changed) return refused(409, changed);
  const started = runs.start("throws", { by, body, loadout, skill, foe, throws, seed, settings }, BUDGET_HOURS, async (log) => {
    const since = checkout.refusal();
    if (since) return log.say(`not played: ${since}`);
    const out = log.file.replace(/\.log$/, "");
    log.say(`${skill} on ${body} holding ${loadout.join(" and ")}, ${throws} throws of each ${foe === "none" ? "in the air" : "at a Warrior"}, starts of seed ${seed}, at ${checkout.commit()}`);
    await log.play([SCRIPT, JSON.stringify({ body, loadout: loadout.join(), skill, foe, throws, seed, settings, out })], checkout.path);
  });
  return { status: 202, body: { playing: started, then: "GET /throws" } };
}
