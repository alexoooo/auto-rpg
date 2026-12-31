/**
 * **A skill read in whole games** (`wholeOf`): what its task's mirror (whole bouts, `hub/finish.mjs`) and the Crypt's sets with it and
 * without have come to on the code it was measured on. None is played for it: whoever holds the task asks for one where the fight
 * reading's few seconds cannot tell, or where the skill should pay over longer than they last. One already played counts at no cost.
 */
import { mixes } from "./crypt-play.mjs";
import { gainMixed } from "./mixed.mjs";
import { MIRROR } from "./recipe.mjs";

/** Whom the Crypt's sets are played with, and what he holds where a set does not say. */
const HERO = "man", EMPTY = ["empty", "empty"];

/** The change of the Crypt's set `asked` that gives the fighter `variation` and nothing else, or undefined. */
const giving = (variation, asked) => (asked.changes ?? []).find((change) => {
  if (Object.keys(change).sort().join() !== "name,skills") return false;
  const [without, held] = mixes(asked, [change]).map(({ skills }) => skills), added = held.filter((one) => !without.includes(one));
  return added.length === 1 && added[0] === variation;
});

/**
 * Task state `s`'s whole games among the facts `events`, on the code it was measured on (`codeOf`, a commit's), the newest of each kind:
 * `gain`, 1 where it surely wins more or clears sooner and wins no less, -1 where it surely wins less, else 0; and as `said`.
 */
export function wholeOf(events, s, codeOf) {
  if (s.closed || !s.baseline) return [];
  const { body, variation, loadout = EMPTY } = s.task, { code } = s.baseline;
  const mirror = s.facts.findLast((f) => f.type === "ran" && f.run === MIRROR.run && f.code === code && !f.failed && f.rated?.pooled?.se);
  const sets = body !== HERO ? [] : events.filter((e) => e.type === "crypt" && e.at >= s.task.at && (e.asked.loadout ?? EMPTY).join() === loadout.join() && giving(variation, e.asked));
  const crypt = sets.findLast((e) => codeOf(e.commit) === code);
  const read = [];
  if (mirror) {
    const { mean, se, bouts } = mirror.rated.pooled;
    read.push({ gain: mean > 2 * se ? 1 : mean < -2 * se ? -1 : 0, said: `${mean} ± ${se} a bout over a half in ${bouts} bouts against itself without it` });
  }
  if (crypt) read.push(gainMixed(crypt.read, giving(variation, crypt.asked).name));
  return read;
}
