/**
 * **A skill read in fights as each change is made** (`fightReader`): in the matchups its finish
 * plays (`fightMatchups`), each matchup's bank forked at its share of `FIGHT_STATES` states more,
 * the fight for `FIGHT_HORIZON` s by the Mind holding the skill against by the Mind not holding it
 * (`fight-reading.mjs`), read whole and against each opponent (`combinedFights`), and how a change
 * moved it from its baseline, state by state (`pairedFights`): a change is judged on it first
 * (`judge`), and a skill is tuned and installed only once it shows the skill helps (`notWinning`).
 */
import { entrantOf, FIGHT_HORIZON, frontierOf } from "../src/app/hub-record.ts";
import { bankFor } from "../research/minds/record.mjs";
import { errorLine } from "./runs.mjs";

/** The scripts a fight reading runs: they are part of the code a measure reads (`repository`). */
export const FIGHTS = ["research/minds/bank.mjs", "research/minds/fork-bank.mjs", "research/skills/fight-reading.mjs"];

/**
 * How many fight states more a change is forked at, its skill added (`fork-bank.mjs --skill`), shared
 * among its matchups; under how many nudges; and how many of the measuring protocol's bouts a
 * matchup with no bank is banked on (`bank.mjs --bouts`), each from both sides.
 */
export const FIGHT_STATES = 200, FIGHT_NUDGES = 4, FIGHT_BOUTS = 6;

const round4 = (x) => Math.round(x * 1e4) / 1e4;

/**
 * **A skill's fight readings against each opponent, as one** (`fight-reading.mjs`'s each, its
 * `opponent` named): their means and shares weighted by the states each read (one that read none,
 * the skill never on offer against it, weighs nothing), the gap's standard error of the weighted
 * mean (of those with one), each state's value named by its opponent, and each opponent's own
 * states read, gap and error, so what a change does against one is not lost in the mean.
 */
export function combinedFights(all) {
  const reads = all.filter((r) => r.read > 0), n = reads.reduce((a, r) => a + r.read, 0), mean = (of) => reads.reduce((a, r) => a + r.read * of(r), 0) / n;
  if (!n) return { failed: `the skill was on offer at none of the states forked against ${all.map((r) => r.opponent).join(", ")}` };
  const erred = reads.filter((r) => Number.isFinite(r.se)), counted = erred.reduce((a, r) => a + r.read, 0);
  return { game: reads[0].game, horizon: reads[0].horizon, read: n, value: round4(mean((r) => r.value)), without: round4(mean((r) => r.without)),
    gap: round4(mean((r) => r.gap)), se: round4(Math.sqrt(erred.reduce((a, r) => a + (r.read * r.se) ** 2, 0)) / counted), beats: round4(mean((r) => r.beats)),
    moved: round4(mean((r) => r.moved)), opponents: Object.fromEntries(all.map((r) => [r.opponent, r.read ? { read: r.read, gap: r.gap, se: r.se, bank: r.bank } : { read: 0, forked: r.forked, bank: r.bank }])),
    states: Object.fromEntries(reads.flatMap((r) => Object.entries(r.states).map(([save, value]) => [`${r.opponent} ${save}`, value]))) };
}

/**
 * **A change's fights against its baseline's**, state by state over the states both read: the mean
 * change of the skill's value and its standard error, or null where they share too few.
 */
export function pairedFights(before, after) {
  const diffs = Object.keys(before ?? {}).filter((file) => file in (after ?? {})).map((file) => after[file] - before[file]);
  if (diffs.length < 10) return null;
  const mean = diffs.reduce((a, b) => a + b, 0) / diffs.length, spread = diffs.reduce((a, d) => a + (d - mean) ** 2, 0) / (diffs.length - 1);
  return { states: diffs.length, mean: round4(mean), se: round4(Math.sqrt(spread / diffs.length)) };
}

/** A fight reading in words. */
export const inFights = (f) => !f ? "" : f.failed ? `; in fights not read, ${f.failed}`
  : `; in fights, holding it, ${f.value} bar ahead after ${f.horizon} s against ${f.without} without (gap ${f.gap} ± ${f.se}, the fight changed at ${Math.round(f.moved * 100)}% of ${f.read} states, for the better at ${Math.round(f.beats * 100)}%`
    + (f.against ? `; ${f.against.mean >= 0 ? "+" : ""}${f.against.mean} ± ${f.against.se} against its baseline at ${f.against.states} of them` : "")
    + (f.opponents ? `; by opponent, ${Object.entries(f.opponents).map(([o, r]) => r.read ? `${o} ${r.gap >= 0 ? "+" : ""}${r.gap} ± ${r.se ?? "?"} at ${r.read}` : `${o} on offer at none of ${r.forked}`).join(", ")}` : "")
    + ")";

/**
 * **The matchups `body`'s `variation` is read in fights in**: its finish's first fighter, the
 * frontier's best on the body, holding the variation or not, against each fighter the hub plays that
 * fighter against holding it (`opponentsOf`), each as an entrant (`entrantOf`), one no entrant
 * names left out; with no frontier on the body, its Warrior's mirror. The fighter is named without
 * the variation, which its forks add.
 */
export function fightMatchups(facts, opponentsOf, body, variation) {
  const best = bestOn(facts, body);
  const fighter = best && entrantOf(without(best.configuration, variation));
  if (!fighter) return [{ opponent: "its mirror", entrants: [`option-tuned/${body}/empty,empty`] }];
  return opponentsOf(holding(best.configuration, variation))
    .flatMap((o) => { const named = o.configuration && entrantOf(o.configuration); return named ? [{ opponent: o.id, entrants: [fighter, named] }] : []; });
}

/** The frontier's best fighter on `body`, or none. */
export const bestOn = (facts, body) => frontierOf(facts).filter((f) => f.configuration.body === body).sort((a, b) => b.rating - a.rating)[0];

/** Fighter `configuration` without `variation`, and holding it. */
export const without = (configuration, variation) => ({ ...configuration, skills: configuration.skills.filter((one) => one !== variation) });
export const holding = (configuration, variation) => ({ ...configuration, skills: [...new Set([...configuration.skills, variation])].sort() });

/** Whether a matchup has a bank to fork (`bankFor`). */
const banked = (entrants) => { try { bankFor([entrants[0], entrants[1] ?? entrants[0]]); return true; } catch { return false; } };

/**
 * **What `body`'s `variation` does in fights as the code stands**, its scripts run by `ranNode`: in
 * each of its matchups (`fightMatchups`), banked on `FIGHT_BOUTS` bouts where it has no bank, the
 * bank forked at its share of `FIGHT_STATES` states more, the variation added to its first fighter,
 * then read (`fight-reading.mjs`); the readings as one (`combinedFights`), or why there is none.
 * Its `against` names the opponents it reads against now: a reading against others is not current.
 */
export const fightReader = ({ facts, opponentsOf, ranNode }) => Object.assign(async (body, variation) => {
  const matchups = fightMatchups(facts(), opponentsOf, body, variation), states = Math.ceil(FIGHT_STATES / Math.max(1, matchups.length)), reads = [];
  if (!matchups.length) return { failed: "no opponent of its finish's fighter is named as an entrant" };
  for (const { opponent, entrants } of matchups) {
    if (!banked(entrants)) {
      const bank = await ranNode(["research/minds/bank.mjs", ...entrants, "--every", "10", "--bouts", String(FIGHT_BOUTS)]);
      if (bank.exit !== 0) return { failed: `its bank against ${opponent}: ${errorLine(bank)}` };
    }
    const forked = await ranNode(["research/minds/fork-bank.mjs", ...entrants, "--skill", variation, "--states", String(states), "--nudges", String(FIGHT_NUDGES), "--horizon", String(FIGHT_HORIZON)]);
    if (forked.exit !== 0) return { failed: `its forks against ${opponent}: ${errorLine(forked)}` };
    const read = await ranNode(["research/skills/fight-reading.mjs", ...entrants, "--skill", variation, "--horizon", String(FIGHT_HORIZON)]);
    if (read.exit !== 0) return { failed: `its reading against ${opponent}: ${errorLine(read)}` };
    reads.push({ opponent, ...JSON.parse(read.out.trim().split("\n").at(-1)).fights });
  }
  return combinedFights(reads);
}, { against: (body, variation) => fightMatchups(facts(), opponentsOf, body, variation).map((one) => one.opponent) });
