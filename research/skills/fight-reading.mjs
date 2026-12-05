/**
 * **What a skill does in fights, read from forks**: at fight states of a matchup's bank, the fight
 * for a few seconds from the skill's Option, against the fight from the same Mind deciding for
 * itself there (`fork-bank.mjs --skill <it> --horizon H`, its `fights.jsonl`), on one game. It plays nothing: the
 * hub forks the states (`hub/skill.mjs`, each change measured) and reads them here, so a change to
 * a skill is read in fights as it is made, not only once installed.
 *
 *   node research/skills/fight-reading.mjs <entrant> --skill <skill/variation> [--bank <sha>] [--game <sha>] [--horizon 3] [--nudge 0.5]
 *
 * Each fork is the side's Mind, holding the skill and starting cold, taking one Option at the
 * state's first decision and deciding as it always does after, for H s; it ends with the two bars
 * (`end`), and its value is its side's bar less its foe's, so a walk to the skill's window counts
 * with the blow the Mind throws when it gets there. At a state the skill's Option is the first of
 * its Options the cold Mind lists (the one it would take: `offered` is best first), its value the
 * mean over the nudges; the Mind's own (`pick`) is that of its forks deciding for themselves
 * (`free`), likewise. Over the states where both were forked: the skill's mean value (`value`), the Mind's own (`pick`),
 * the mean gap and its standard error (`gap`, `se`), the share of states where the skill did better
 * (`beats`), and each state's value (`states`), so two codes' readings are compared state by state.
 * Its last line is that reading as JSON (`{ "fights": ... }`). It fails where no state had both.
 */
import { existsSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { parseArgs } from "node:util";

const USAGE = "usage: node research/skills/fight-reading.mjs <entrant> --skill <skill/variation> [--bank <sha>] [--game <sha>] [--horizon 3] [--nudge 0.5]";
const { values: flags, positionals } = parseArgs({ allowPositionals: true, options: {
  skill: { type: "string" }, bank: { type: "string" }, game: { type: "string" },
  horizon: { type: "string", default: "3" }, nudge: { type: "string", default: "0.5" },
} });
if (positionals.length !== 1 || !flags.skill) { console.error(USAGE); process.exit(1); }

await import("../../tests/harness/preload-data.mjs");
const { EVALUATIONS } = await import("../../src/app/node/evaluation.ts");
const { bankFor, gameCommit, gameOf } = await import("../minds/record.mjs");
const { mean, variance } = await import("../minds/runs.mjs");

const id = EVALUATIONS.tournament.subjects(positionals)[0].id, skill = flags.skill, horizon = Number(flags.horizon), nudge = Number(flags.nudge);
const folder = bankFor([id, id], flags.bank), bank = basename(folder), file = join(folder, "fights.jsonl"), game = flags.game ?? gameCommit();
if (!existsSync(file)) throw new Error(`no fights forked of the bank made at ${bank}: fork-bank.mjs --skill ${skill} --horizon ${horizon} first`);
const lines = readFileSync(file, "utf8").split("\n").filter(Boolean).map((text) => JSON.parse(text))
  .filter((line) => gameOf(line, bank) === game && line.added === skill && line.horizon === horizon && line.nudge === nudge && line.against === "free");

/** A fork's value: its side's bar at its end less its foe's. */
const valueOf = (fork) => fork.end.own - fork.end.foe;
/** Each state's forks together, the lines of it forked under more nudges joined. */
const states = new Map();
for (const line of lines) {
  const state = states.get(line.file) ?? states.set(line.file, { forks: [], free: [] }).get(line.file);
  state.forks.push(...line.forks);
  state.free.push(...line.free);
}

const read = [];
for (const [save, { forks, free }] of states) {
  const own = forks.find((fork) => fork.name.includes(skill))?.name;
  const value = own ? forks.filter((fork) => fork.name === own && fork.chose?.taken).map(valueOf) : [], picked = free.map(valueOf);
  if (value.length && picked.length) read.push({ save, value: mean(value), pick: mean(picked) });
}
if (!read.length) throw new Error(`no state of the bank made at ${bank}, on the game at ${game}, had ${skill} forked for ${horizon} s beside its Mind deciding for itself`);

const round = (x) => Math.round(x * 1e4) / 1e4, gaps = read.map((one) => one.value - one.pick);
const fights = {
  bank, game, horizon, read: read.length, value: round(mean(read.map((one) => one.value))), pick: round(mean(read.map((one) => one.pick))),
  gap: round(mean(gaps)), se: round(Math.sqrt(variance(gaps) / gaps.length)), beats: round(gaps.filter((gap) => gap > 0).length / gaps.length),
  states: Object.fromEntries(read.map((one) => [one.save, round(one.value)])),
};
console.log(`${skill} at ${fights.read} fight states of the bank made at ${bank}, on the game at ${game}, the fight for ${horizon} s from it: `
  + `${fights.value} bar ahead, against ${fights.pick} from the Mind deciding for itself; gap ${fights.gap} ± ${fights.se}, better at ${(fights.beats * 100).toFixed(0)}% of them`);
console.log(JSON.stringify({ fights }));
