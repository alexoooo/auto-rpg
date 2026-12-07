/**
 * **What holding a skill does in fights, read from forks**: at fight states of a matchup's bank
 * (an entrant's mirror, or the first against the second, the skill the first's) where the skill,
 * added, is on offer, the fight for a few seconds from there by the side's Mind
 * holding it, against by the bank's own Mind, not holding it (`fork-bank.mjs --skill <it> --horizon
 * H`, its `fights.jsonl`), on one game. It plays nothing: the hub forks the states
 * (`hub/skill.mjs`, each change measured) and reads them here, so a change to a skill is read in
 * fights as it is made, not only once installed.
 *
 *   node research/skills/fight-reading.mjs <entrant> [<entrant>] --skill <skill/variation> [--bank <sha>] [--game <sha>] [--beside <sha>] [--horizon 3] [--nudge 0.5]
 *
 * Each fork is a Mind deciding as it always does from the state for H s, starting fresh from its
 * save; it ends with the two bars (`end`), and its value is its side's bar less its foe's. At a
 * state, the Mind holding the skill's value is the mean over the nudges (`value`), the Mind not
 * holding it likewise (`without`): where the one holding it does not take it, the two play alike.
 * Over the states: those means, the mean gap and its standard error (`gap`, `se`), the share of
 * states where holding the skill did better (`beats`) and where it changed the fight at all
 * (`moved`), and each state's value (`states`), so two codes' readings are compared state by
 * state; and what each fork holding it traded where the skill was first run (`firstRuns`,
 * `firstRunsOf`), over its own windows, what a later change is set beside, and with `--beside`
 * also over the windows of the reading on that game (`besideRuns`), the one this code is set
 * beside, its baseline's. And why (`why`, `whyOf`), over each nudge's pair of forks that kept their wounds, with what
 * each run of the skill traded beside the runs it stands in for (`runs`, `fight-runs.mjs`): sums, so
 * readings against several opponents add up. Its last line is that reading as JSON (`{ "fights": ... }`). Where states were forked but
 * the skill was on offer at none, it reads none (`read` 0): the skill does not come into those
 * fights. It fails where no state was forked at all.
 */
import { existsSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { parseArgs } from "node:util";

const USAGE = "usage: node research/skills/fight-reading.mjs <entrant> [<entrant>] --skill <skill/variation> [--bank <sha>] [--game <sha>] [--beside <sha>] [--horizon 3] [--nudge 0.5]";
const { values: flags, positionals } = parseArgs({ allowPositionals: true, options: {
  skill: { type: "string" }, bank: { type: "string" }, game: { type: "string" }, beside: { type: "string" },
  horizon: { type: "string", default: "3" }, nudge: { type: "string", default: "0.5" },
} });
if (positionals.length < 1 || positionals.length > 2 || !flags.skill) { console.error(USAGE); process.exit(1); }

await import("../../tests/harness/preload-data.mjs");
const { EVALUATIONS } = await import("../../src/app/node/evaluation.ts");
const { bankFor, gameCommit, gameOf } = await import("../minds/record.mjs");
const { mean, variance } = await import("../minds/runs.mjs");
const { firstRunsOf, ownRun, runsOf } = await import("./fight-runs.mjs");

const ids = positionals.map((one) => EVALUATIONS.tournament.subjects([one])[0].id), skill = flags.skill, horizon = Number(flags.horizon), nudge = Number(flags.nudge);
const folder = bankFor([ids[0], ids[1] ?? ids[0]], flags.bank), bank = basename(folder), file = join(folder, "fights.jsonl"), game = flags.game ?? gameCommit();
if (!existsSync(file)) throw new Error(`no fights forked of the bank made at ${bank}: fork-bank.mjs --skill ${skill} --horizon ${horizon} first`);
const forked = readFileSync(file, "utf8").split("\n").filter(Boolean).map((text) => JSON.parse(text))
  .filter((line) => line.added === skill && line.horizon === horizon && line.nudge === nudge && line.against === "without");
const linesOf = (of) => forked.filter((line) => gameOf(line, bank) === of), lines = linesOf(game);

/** A fork's value: its side's bar at its end less its foe's. */
const valueOf = (fork) => fork.end.own - fork.end.foe;
/**
 * **Why holding the skill did what it did**, over each pair of forks under one nudge, one holding
 * it and one not, that kept their wounds (`fork-bank.mjs`'s `blows`): how many pairs (`forks`);
 * at how many the one holding it took the skill up (`began`: an Option naming it begun, a walk to
 * its window too) and at how many it ran the skill itself (`ran`), and the pairs' gap summed where it did
 * and where it did not (`gapBegan`, `gapNot`); the life dealt and taken more holding it, summed
 * (`dealt`, `taken`, bars); and the life each place took, struck on the foe (`dealtAt`) and on the
 * side (`takenAt`), each [holding it, not], summed. Divided by `forks`, each is a pair's mean.
 * And each run of the skill's kind, holding it and not (`runs`, `runsOf`).
 */
function whyOf(lines) {
  const why = { forks: 0, began: 0, ran: 0, gapBegan: 0, gapNot: 0, dealt: 0, taken: 0, dealtAt: {}, takenAt: {} };
  const add = (at, place, k, life) => { at[place] ??= [0, 0]; at[place][k] += life; };
  for (const line of lines) for (const free of line.free) {
    const without = line.without.find((fork) => fork.trial === free.trial);
    if (!without || !free.blows || !without.blows) continue;
    const gap = valueOf(free) - valueOf(without);
    why.forks++;
    if (free.began) { why.began++; why.gapBegan += gap; } else why.gapNot += gap;
    if (free.picks?.some(([, , name]) => ownRun(skill, name))) why.ran++;
    why.dealt += without.end.foe - free.end.foe;
    why.taken += without.end.own - free.end.own;
    [free, without].forEach((fork, k) => { for (const [, struck, place, , life] of fork.blows) add(struck === line.side ? why.takenAt : why.dealtAt, place, k, life); });
  }
  const round = (x) => Math.round(x * 1e4) / 1e4, rounded = (at) => Object.fromEntries(Object.entries(at).map(([place, lives]) => [place, lives.map(round)]));
  return { ...why, gapBegan: round(why.gapBegan), gapNot: round(why.gapNot), dealt: round(why.dealt), taken: round(why.taken), dealtAt: rounded(why.dealtAt), takenAt: rounded(why.takenAt), runs: runsOf(lines, skill, horizon) };
}

/** Each state's forks both ways, the lines of it forked under more nudges joined. */
const states = new Map();
for (const line of lines) {
  const state = states.get(line.file) ?? states.set(line.file, { free: [], without: [] }).get(line.file);
  state.free.push(...line.free);
  state.without.push(...line.without);
}

const read = [];
for (const [save, { free, without }] of states)
  if (free.length && without.length) read.push({ save, value: mean(free.map(valueOf)), without: mean(without.map(valueOf)) });
if (!lines.length) throw new Error(`no state of the bank made at ${bank}, on the game at ${game}, was forked for ${horizon} s with ${skill} and without it`);
if (!read.length) {
  console.log(`${skill} was on offer at none of the ${states.size} fight states forked of the bank made at ${bank}, on the game at ${game}`);
  console.log(JSON.stringify({ fights: { bank, game, horizon, read: 0, forked: states.size, states: {}, why: whyOf([]) } }));
  process.exit(0);
}

const round = (x) => Math.round(x * 1e4) / 1e4, gaps = read.map((one) => one.value - one.without);
const fights = {
  bank, game, horizon, read: read.length, value: round(mean(read.map((one) => one.value))), without: round(mean(read.map((one) => one.without))),
  gap: round(mean(gaps)), se: round(Math.sqrt(variance(gaps) / gaps.length)), beats: round(gaps.filter((gap) => gap > 1e-4).length / gaps.length),
  moved: round(gaps.filter((gap) => Math.abs(gap) > 1e-4).length / gaps.length),
  states: Object.fromEntries(read.map((one) => [one.save, round(one.value)])), firstRuns: firstRunsOf(lines, skill, horizon), ...(flags.beside === undefined ? {} : { besideRuns: firstRunsOf(lines, skill, horizon, linesOf(flags.beside)) }), why: whyOf(lines),
};
console.log(`${skill} held, at ${fights.read} fight states of the bank made at ${bank} where it is on offer, on the game at ${game}, the fight for ${horizon} s: `
  + `${fights.value} bar ahead, against ${fights.without} not holding it; gap ${fights.gap} ± ${fights.se}; it changed the fight at ${(fights.moved * 100).toFixed(0)}% of them, for the better at ${(fights.beats * 100).toFixed(0)}%`);
console.log(JSON.stringify({ fights }));
