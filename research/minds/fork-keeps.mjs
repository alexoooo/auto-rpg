/**
 * **What keeping a running Option is worth, forked by policy**: each state of a matchup's bank
 * (`bank.mjs`) where a choice of `--kind` ran on to the decision and yielded there, forked under
 * each of the same nudges once for each arm, the side's Mind its own throughout for `--window` s.
 * An arm is the Mind as it played (`keep`, its target kept a while: `Deciding.keep`), or the Mind
 * charging letting a running choice of the kind go `c` while it has run at its target less than
 * `τ` s, none after (`c@τ`; `c` alone, for as long as it runs), its target not kept (`switchCost`
 * measured, the arm's costs read in place of the asset: `rollout`'s `switchCost`), or the Mind
 * keeping no target of any kind (`unkept`, `keep` 0), or the Mind as it played with one setting
 * changed (`<path>=<JSON>`, the path in its config by dots, as `--ablate` names a slot). States are taken where the bout had run from
 * `--after` s to before `--before` s. A fork of one
 * choice against another measures no commitment, past it both arms the same Mind
 * (`fork-switch.mjs`); a fork by policy measures what each Mind does with the choice, its own
 * choices after.
 *
 *   node research/minds/fork-keeps.mjs <entrant> [--bank <sha>] [--kind walk] [--arms keep,0,0.1@1,1@1,0.1] [--after 0] [--before Infinity] [--window 6] [--nudges 2] [--nudge 0.5] [--states N] [--workers N]
 *   node research/minds/fork-keeps.mjs <entrant> --read [--bank <sha>] [--kind <kind>] [--window 6] [--aggression 4] [--game <sha>] [--fewest 100] [--write]
 *
 * Its rows are a line a state in the bank's `keeps.jsonl`: the state (its bout's key, side, time
 * and save), the settings, the running choice (its key, its kind, how long it had run at its
 * target, s), and each arm's forks, one a nudge: each side's bar and who was out at the window's
 * end, and each choice the side began (`rollout`'s `tally`). A state is forked again only for arms,
 * settings or a game it has no line of, so a run stopped by its PID goes on when run again. It
 * refuses with the game changed and not committed (`gameChanged`), and fails where a fork did not
 * start on the bank's poses.
 *
 * `--read` says, of the forks played on the game in hand (or `--game`'s), for each kind forked (or `--kind`) and each arm against `keep` on the same states
 * and nudges, what it gained in life at the objective's aggression (its aggression times the life
 * dealt less the life taken, over the window), each state's nudges averaged first, with its
 * standard error; and, a second each, the strikes it began, the walks it began, and of those the
 * ones to another window or target than the walk before (`window`) and the ones to the same by
 * another gait or navigator (`gait`). A kind is charged nothing (arm `0`) unless a charge gained
 * over none by more than its error (95 %), then the one that gained most; a kind forked from
 * fewer than `--fewest` states is not charged as measured. `--write` puts each kind's charge in
 * `assets/minds/switch-cost.json` (`SwitchCostFit`), naming the bank, the game, the forks'
 * settings, the arm each kind is charged as and the states read.
 */
import { appendFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { parseArgs } from "node:util";
import { deserialize } from "node:v8";
import { gunzipSync } from "node:zlib";
import { defaultLanes } from "../../scripts/lanes.mjs";
import { commitOf } from "../../scripts/build-identity.mjs";
import { rolloutPool } from "../rollout-pool.mjs";
import { nudgesOf } from "../rollouts.mjs";
import { bankFor, gameChanged, gameCommit, gameOf } from "./record.mjs";

const USAGE = "usage: node research/minds/fork-keeps.mjs <entrant> [--read] [--bank <sha>] [--kind walk] [--arms keep,0,0.1@1,1@1,0.1] [--after 0] [--before Infinity] [--window 6] [--nudges 2] [--nudge 0.5] [--states N] [--workers N] [--aggression 4] [--game <sha>] [--fewest 100] [--write]";
const { values: flags, positionals } = parseArgs({ allowPositionals: true, options: {
  read: { type: "boolean", default: false }, bank: { type: "string" }, kind: { type: "string" }, arms: { type: "string", default: "keep,0,0.1@1,1@1,0.1" },
  window: { type: "string", default: "6" }, nudges: { type: "string", default: "2" }, nudge: { type: "string", default: "0.5" }, states: { type: "string" }, workers: { type: "string" },
  after: { type: "string", default: "0" }, before: { type: "string", default: "Infinity" },
  aggression: { type: "string", default: "4" }, game: { type: "string" }, fewest: { type: "string", default: "100" }, write: { type: "boolean", default: false },
} });
if (positionals.length !== 1) { console.error(USAGE); process.exit(1); }
const window = Number(flags.window), nudges = Number(flags.nudges), nudge = Number(flags.nudge), kind = flags.kind ?? "walk", HZ = 120, SIDES = ["left", "right"];
const KEEP = "keep", UNKEPT = "unkept", NONE = "0", arms = flags.arms.split(",");
if (!arms.includes(KEEP)) throw new Error(`the arms must hold ${KEEP}, the Mind as it played: each other is read against it`);

/** The costs arm `arm` charges a running choice of `kind` (`SwitchCostStep`s, by how long it has run), or null for the Mind as it played. */
function costsOf(arm) {
  if (arm === KEEP || arm === UNKEPT || setting(arm)) return null;
  const [c, tau] = arm.split("@").map(Number);
  if (!(c >= 0) || tau !== undefined && !(tau > 0)) throw new Error(`an arm is ${KEEP}, c or c@τ, c not negative and τ more than none: ${arm}`);
  const costs = tau === undefined ? [{ upTo: null, cost: c, states: 1 }] : [{ upTo: tau, cost: c, states: 1 }, { upTo: null, cost: 0, states: 1 }];
  return costs;
}
/** The switch costs arm `arm` reads in a fork (`SwitchCostFit`, for the body `body`), or null for the Mind as it played. */
/** The setting arm `arm` changes in the Mind as it played (`<path>=<JSON>`, the path in its config by dots), or null where it is no such arm. */
function setting(arm) {
  const at = arm.indexOf("=");
  return at < 0 ? null : { path: arm.slice(0, at).split("."), value: JSON.parse(arm.slice(at + 1)) };
}
/** `mind` with the value at `path` set to `value`, each object along it copied. */
const withSetting = (mind, [key, ...rest], value) => ({ ...mind, [key]: rest.length ? withSetting(mind[key] ?? {}, rest, value) : value });
const armCosts = (arm, body) => arm === KEEP || arm === UNKEPT || setting(arm) ? null : { made: { script: "research/minds/fork-keeps.mjs", arm }, bodies: [body], kinds: { [kind]: costsOf(arm) } };

await import("../../tests/harness/preload-data.mjs");
const { EVALUATIONS } = await import("../../src/app/node/evaluation.ts");
const { subjectBody } = await import("./bodies.mjs");
const subject = EVALUATIONS.tournament.subjects([positionals[0]])[0], entrant = subject.id, body = subjectBody(subject);
const folder = bankFor([entrant, entrant], flags.bank), commit = basename(folder), index = join(folder, "bank.jsonl"), out = join(folder, "keeps.jsonl");
const settings = { kind, window, nudge };
const same = (line) => line.kind === kind && line.window === window && line.nudge === nudge;
if (flags.read) await read();
else await fork();

async function fork() {
  const { DEFAULT_ENGINE } = await import("../../src/core/physics/engines.ts");
  const game = gameCommit(), changed = gameChanged(), at = commitOf(), lanes = flags.workers ? Number(flags.workers) : defaultLanes();
  if (changed.length) throw new Error(`each fork names the game it was forked on: commit ${changed.join(", ")} first`);
  if (!existsSync(index)) throw new Error(`no bank of this matchup at ${commit}: node research/minds/bank.mjs first`);
  /** The first choice of the kind that ran on to the state's decision and yielded there, not open, as the bank's line keeps it; null where none did. */
  const runningOf = (state) => state.running?.find(([, , status, open, , of]) => status === "yields" && !open && of === kind) ?? null;
  const states = readFileSync(index, "utf8").split("\n").filter(Boolean).map((line) => JSON.parse(line)).filter((state) => !state.none);
  const running = states.filter(runningOf);
  /** What each state was forked under already, on this game and these settings: each arm's nudges. */
  const done = new Map();
  if (existsSync(out)) for (const line of readFileSync(out, "utf8").split("\n").filter(Boolean).map((text) => JSON.parse(text))) if (same(line) && gameOf(line, commit) === game)
    for (const [arm, forks] of Object.entries(line.arms)) done.set(`${line.file} ${arm}`, Math.max(done.get(`${line.file} ${arm}`) ?? 0, line.trials[0] + forks.length));
  const left = (state) => arms.filter((arm) => (done.get(`${state.file} ${arm}`) ?? 0) < nudges);
  // In an order drawn from the saves' names, so the first states forked are spread over the bank's bouts and times.
  const drawn = (name) => { let h = 2166136261; for (const c of name) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return h; };
  const todo = running.filter((state) => state.time >= Number(flags.after) && state.time < Number(flags.before) && left(state).length).sort((a, b) => drawn(a.file) - drawn(b.file)).slice(0, flags.states === undefined ? Infinity : Number(flags.states));
  console.log(`keeps forked from the bank made at ${commit}, on the game at ${game}: ${running.length} of its ${states.length} states had a running ${kind} yield, ${todo.length} to fork; arms ${arms.join(", ")}, ${nudges} nudges, ${window} s, ${nudge} N s, on ${lanes} workers`);
  const pool = rolloutPool(lanes), began = performance.now();
  let forked = 0, failed = 0;
  try {
    for (let b = 0; b < todo.length; b += lanes) {
      const batch = todo.slice(b, b + lanes), from = performance.now();
      const jobs = batch.flatMap((state) => {
        const save = deserialize(gunzipSync(readFileSync(join(folder, state.file)))), engine = EVALUATIONS.tournament.protocols[state.protocol].engine ?? DEFAULT_ENGINE;
        const mind = save.recipe.minds[state.side], measured = { ...mind, predictions: { ...mind.predictions, switchCost: "measured" } }, unkept = { ...mind, chooser: { ...mind.chooser, keep: 0 } };
        const mindOf = (arm) => arm === KEEP ? mind : arm === UNKEPT ? unkept : setting(arm) ? withSetting(mind, setting(arm).path, setting(arm).value) : measured;
        return left(state).flatMap((arm) => {
          const first = done.get(`${state.file} ${arm}`) ?? 0, recipe = arm === KEEP ? save.recipe : { ...save.recipe, minds: { ...save.recipe.minds, [state.side]: mindOf(arm) } };
          return Array.from({ length: nudges - first }, (_, n) => ({ state, arm, trial: first + n,
            job: { recipe, save, from: state.from, steps: Math.round(window * HZ), engine, nudges: nudgesOf(state.from, first + n, nudge), switchCost: armCosts(arm, body), tally: state.side } }));
        });
      });
      const rows = await pool.run(jobs.map(({ job }) => job));
      for (const state of batch) {
        const forks = jobs.flatMap((fork, n) => fork.state === state ? [{ ...fork, row: rows[n] }] : []);
        const astray = forks.filter(({ row }) => row.at !== state.at).length;
        if (astray) { failed++; console.log(`${state.key} ${state.side} at ${state.t.toFixed(3)} s: ${astray} of ${forks.length} forks did not start on the bank's poses`); }
        const [i, k, , , since] = runningOf(state), first = Math.min(...forks.map(({ trial }) => trial));
        const byArm = Object.fromEntries([...new Set(forks.map(({ arm }) => arm))].map((arm) => [arm, forks.filter((fork) => fork.arm === arm).sort((p, q) => p.trial - q.trial)
          .map(({ row }) => ({ bars: row.bars, out: row.out, verdict: row.verdict, begun: row.begun.map(([time, of, name, target]) => [time - state.time, of, name, target]) }))]));
        appendFileSync(out, JSON.stringify({ commit: at, game, key: state.key, side: state.side, t: state.t, time: state.time, from: state.from, file: state.file, ...settings,
          trials: [first, nudges], running: { key: `${i}:${k}`, kind, ran: state.time - since }, arms: byArm }, round) + "\n");
        forked++;
      }
      if (b === 0) {
        const perState = (performance.now() - from) / 1000 * lanes / batch.length;
        console.log(`the price, from the first ${batch.length} states: ${perState.toFixed(0)} worker-seconds a state; about ${((todo.length - batch.length) * perState / lanes / 60).toFixed(0)} min more for the other ${todo.length - batch.length}`);
      } else console.log(`${forked} of ${todo.length} states, ${((performance.now() - began) / 60000).toFixed(1)} min`);
    }
  } finally { await pool.close(); }
  console.log(`forked ${forked} states in ${((performance.now() - began) / 60000).toFixed(1)} min; ${failed} states astray`);
  if (failed) process.exitCode = 1;
}

async function read() {
  if (!existsSync(out)) throw new Error(`no forked keeps at ${commit}: fork them first`);
  const aggression = Number(flags.aggression), games = new Set(), game = flags.game ?? gameCommit();
  /** Each kind's states' forks at this window, arm by arm, nudge by nudge, each state's lines merged. */
  const byKind = new Map();
  for (const line of readFileSync(out, "utf8").split("\n").filter(Boolean).map((text) => JSON.parse(text))) {
    if (line.window !== window || line.nudge !== nudge || flags.kind !== undefined && line.kind !== flags.kind || gameOf(line, commit) !== game) continue;
    games.add(line.game);
    const states = byKind.get(line.kind) ?? new Map(), state = states.get(line.file) ?? { side: line.side, arms: {} };
    for (const [arm, forks] of Object.entries(line.arms)) forks.forEach((fork, n) => { (state.arms[arm] ??= [])[line.trials[0] + n] = fork; });
    states.set(line.file, state);
    byKind.set(line.kind, states);
  }
  if (!games.size) throw new Error(`no forks on the game at ${game}${flags.game ? "" : " (the game in hand; --game names another)"}`);
  const life = (fork, side) => { const own = SIDES.indexOf(side); return aggression * (1 - fork.bars[1 - own]) - (1 - fork.bars[own]); };
  /** What `arm` gained over `against` on the states both were forked from, each state's nudges averaged first: the mean, its standard error and the states. */
  const gained = (states, arm, against) => {
    const gains = [];
    for (const state of states.values()) {
      const mine = state.arms[arm], theirs = state.arms[against];
      if (!mine || !theirs) continue;
      const paired = mine.flatMap((fork, n) => fork && theirs[n] ? [life(fork, state.side) - life(theirs[n], state.side)] : []);
      if (paired.length) gains.push(mean(paired));
    }
    const m = mean(gains);
    return { mean: m, se: Math.sqrt(gains.reduce((s, g) => s + (g - m) ** 2, 0) / Math.max(1, gains.length - 1) / gains.length), states: gains.length };
  };
  const kinds = {}, chosen = {};
  for (const [kind, states] of [...byKind].sort(([a], [b]) => a.localeCompare(b))) {
    const seen = [...new Set([...states.values()].flatMap((state) => Object.keys(state.arms)))].sort((a, b) => a === KEEP ? -1 : b === KEEP ? 1 : a.localeCompare(b));
    console.log(`keeps of ${entrant} at ${commit}: running ${kind}, ${window} s, ${nudge} N s; against ${KEEP}, life at aggression ${aggression}`);
    for (const arm of seen) {
      const g = gained(states, arm, KEEP), rates = { strikes: [], walks: [], window: [], gait: [] };
      for (const state of states.values()) for (const fork of (state.arms[arm] ?? []).filter(Boolean)) for (const [name, count] of Object.entries(tallied(fork.begun))) rates[name].push(count / window);
      console.log(`  ${arm.padEnd(8)} ${String(g.states).padStart(5)} states: gained ${g.mean.toFixed(4)} (± ${(1.96 * g.se).toFixed(4)}); a second, strikes ${mean(rates.strikes).toFixed(2)}, walks ${mean(rates.walks).toFixed(2)} (window ${mean(rates.window).toFixed(2)}, gait ${mean(rates.gait).toFixed(2)})`);
    }
    // Charged nothing unless a charge measured better than none, by more than its error: then the best such.
    if (!seen.includes(NONE)) { console.log(`  no arm ${NONE}: nothing to read a charge against`); continue; }
    let best = { arm: NONE, mean: 0, states: gained(states, NONE, KEEP).states };
    for (const arm of seen.filter((one) => one !== KEEP && one !== UNKEPT && one !== NONE && !setting(one))) {
      const g = gained(states, arm, NONE);
      if (g.mean - 1.96 * g.se > 0 && g.mean > best.mean) best = { arm, mean: g.mean, states: g.states };
    }
    if (best.states < Number(flags.fewest)) { console.log(`  ${best.states} states: fewer than ${flags.fewest}, not charged as measured`); continue; }
    console.log(`  charged as ${best.arm}${best.arm === NONE ? "" : `, ${best.mean.toFixed(4)} over ${NONE}`}`);
    kinds[kind] = costsOf(best.arm).map((one) => ({ ...one, states: best.states }));
    chosen[kind] = best.arm;
  }
  if (flags.write) {
    // Where it came from, as the inventory reads it: each Mind that played the bank the forks start from, as it played.
    const { duelSpec } = await import("../../src/game/arena/duel.ts"), { playedBy, playedOnce } = await import("../skills/profile-origin.mjs");
    const { recipe } = deserialize(gunzipSync(readFileSync(join(folder, [...byKind.values()][0].keys().next().value))));
    const played = playedOnce(SIDES.map((side) => playedBy(duelSpec(recipe, side), recipe.minds[side])));
    const states = Object.values(kinds).reduce((n, costs) => n + costs[0].states, 0);
    const origin = `research/minds/fork-keeps.mjs: ${states} states of ${entrant}'s mirror's bank at ${commit}, forked by policy on the game at ${[...games][0]}, ${window} s under ${nudge} N s, each kind charged as ${Object.entries(chosen).map(([one, arm]) => `${one} ${arm}`).join(", ")}`;
    const file = "assets/minds/switch-cost.json";
    writeFileSync(file, `${JSON.stringify({ origin, from: { minds: played }, made: { script: "research/minds/fork-keeps.mjs", bank: commit, game: [...games][0], forks: `${window} s, ${nudge} N s`, aggression, chosen }, bodies: [body], kinds }, null, 2)}\n`);
    console.log(`wrote ${file}`);
  }
}

/** Of the choices `begun`, the strikes, the walks, and of those the ones to another window or target than the walk before, and to the same by another gait or navigator. */
function tallied(begun) {
  const counts = { strikes: 0, walks: 0, window: 0, gait: 0 };
  let last = null, lastName = null;
  for (const [, of, name, target] of begun) {
    if (of === "strike") counts.strikes++;
    if (of !== "walk") continue;
    counts.walks++;
    const to = `${/ to (.*?'s window)/.exec(name)?.[1] ?? name.split(" (")[0]} ${target}`;
    if (last !== null && to !== last) counts.window++;
    else if (last !== null && name !== lastName) counts.gait++;
    last = to; lastName = name;
  }
  return counts;
}

function mean(values) { return values.length ? values.reduce((s, v) => s + v, 0) / values.length : 0; }
function round4(v) { return Math.round(v * 1e4) / 1e4; }
/** Numbers to four places, as the record's rows (`rowText`). */
function round(_, v) { return typeof v === "number" && !Number.isInteger(v) ? Math.round(v * 1e4) / 1e4 : v; }
