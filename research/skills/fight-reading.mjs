/**
 * **What a skill does in fights, read from forks**: at fight states of a matchup's bank where the
 * skill, added (`fork-bank.mjs --skill`), was on offer, the life it traded a second held to its
 * end, against what the side did there as the bank played it (its `warm` pick), on one game. It
 * plays nothing: the hub forks the states (`hub/skill.mjs`, each change measured) and reads them
 * here, so a change to a skill is read in fights as it is made, not only once installed.
 *
 *   node research/skills/fight-reading.mjs <entrant> --skill <skill/variation> [--bank <sha>] [--game <sha>] [--cap 6] [--until 3] [--nudge 0.5]
 *
 * At each state the skill's Options (those whose names hold it) are each read over their nudges as
 * the life traded a second (`traded`: the life dealt less the life taken, over the seconds they
 * ran), the best of them its value there (a Mind picks its better hand); the pick's likewise.
 * Over the states: the skill's mean value (`value`), the pick's (`pick`), the mean gap and its
 * standard error (`gap`, `se`), the share of states where the skill traded better (`beats`), and
 * each state's value (`states`), so two codes' readings are compared state by state. Its last line
 * is that reading as JSON (`{ "fights": ... }`). It fails where no state had the skill on offer.
 */
import { parseArgs } from "node:util";

const USAGE = "usage: node research/skills/fight-reading.mjs <entrant> --skill <skill/variation> [--bank <sha>] [--game <sha>] [--cap 6] [--until 3] [--nudge 0.5]";
const { values: flags, positionals } = parseArgs({ allowPositionals: true, options: {
  skill: { type: "string" }, bank: { type: "string" }, game: { type: "string" },
  cap: { type: "string", default: "6" }, until: { type: "string", default: "3" }, nudge: { type: "string", default: "0.5" },
} });
if (positionals.length !== 1 || !flags.skill) { console.error(USAGE); process.exit(1); }

await import("../../tests/harness/preload-data.mjs");
const { EVALUATIONS } = await import("../../src/app/node/evaluation.ts");
const { gameCommit } = await import("../minds/record.mjs");
const { mean, runsOf, variance } = await import("../minds/runs.mjs");

const ids = EVALUATIONS.tournament.subjects(positionals).map((one) => one.id), skill = flags.skill;
const states = runsOf(ids, { bank: flags.bank, game: flags.game ?? gameCommit(), added: skill },
  { cap: Number(flags.cap), until: Number(flags.until), nudge: Number(flags.nudge) });

/** The life traded a second over `forks` (each a nudge's run): what they dealt less what they took, over the seconds they ran; null where none ran. */
const traded = (forks) => {
  const runs = forks.map((fork) => fork.run).filter((run) => run && run.seconds > 0);
  const seconds = runs.reduce((sum, run) => sum + run.seconds, 0);
  return seconds > 0 ? runs.reduce((sum, run) => sum + run.dealt - run.taken, 0) / seconds : null;
};
/** Forks by their Option's name. */
const byName = (forks) => Map.groupBy(forks, (fork) => fork.name);

const read = [];
for (const [file, state] of states) {
  const own = [...byName(state.forks.filter((fork) => fork.name.includes(skill))).values()].map(traded).filter((one) => one !== null);
  const pick = traded(state.warm);
  if (own.length && pick !== null) read.push({ file, value: Math.max(...own), pick });
}
if (!read.length) throw new Error(`no state of the bank made at ${states.bank}, on the game at ${states.game}, had ${skill} on offer`);

const round = (x) => Math.round(x * 1e4) / 1e4, gaps = read.map((one) => one.value - one.pick);
const fights = {
  bank: states.bank, game: states.game, read: read.length, value: round(mean(read.map((one) => one.value))), pick: round(mean(read.map((one) => one.pick))),
  gap: round(mean(gaps)), se: round(Math.sqrt(variance(gaps) / gaps.length)), beats: round(gaps.filter((gap) => gap > 0).length / gaps.length),
  states: Object.fromEntries(read.map((one) => [one.file, round(one.value)])),
};
console.log(`${skill} at ${fights.read} fight states of the bank made at ${fights.bank}, on the game at ${fights.game}: `
  + `${fights.value} life traded a second, against ${fights.pick} by what was done there; gap ${fights.gap} ± ${fights.se}, better at ${(fights.beats * 100).toFixed(0)}% of them`);
console.log(JSON.stringify({ fights }));
