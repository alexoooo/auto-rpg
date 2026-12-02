/**
 * **What letting a running Option go costs, forked**: each state of a matchup's bank (`bank.mjs`)
 * where a choice ran on to the decision and yielded there, forked twice under each of the same
 * nudges. In one the side's Mind keeps the running choice, held while it yields; in the other it
 * takes in its place the best other choice on offer that claims what it claims, held the same
 * (`rollout`'s `instead`); with `--once`, each is taken at that decision alone, the Mind's own
 * from the next on. Both play `--window` s from the fork, the side's Mind keeping no target
 * (`keep` 0), so neither is refused for the keep it replaces; past the held choice's exit each
 * is the Mind's own. With `--same-place`, the rival is one at a target of the same name as the
 * running choice's (another way to the same place: a walk's gait), and a state with none is not
 * forked. `switch-costs.mjs` fits what the selection's values missed from the rows.
 *
 *   node research/minds/fork-switch.mjs <entrant> [--bank <sha>] [--window 3] [--once] [--same-place] [--nudges 4] [--nudge 0.5] [--states N] [--workers N]
 *
 * Its rows are a line a state in the bank's `switches.jsonl`: the state (its bout's key, side,
 * time and save), the settings, the running choice (its key, its Option's kind, how long it had
 * run at its target, s), and each nudge's two forks: what became of the choice taken (`chose`,
 * with the rival's key and the two values the selection saw) and each side's bar and who was out
 * at the window's end. A state is forked again only under settings or a game it has no line of,
 * so a run stopped by its PID goes on when run again. It refuses with the game changed and not
 * committed (`gameChanged`), and fails where a state's forks did not start on the bank's poses.
 */
import { appendFileSync, existsSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { parseArgs } from "node:util";
import { deserialize } from "node:v8";
import { gunzipSync } from "node:zlib";
import { defaultLanes } from "../../scripts/lanes.mjs";
import { commitOf } from "../../scripts/build-identity.mjs";
import { rolloutPool } from "../rollout-pool.mjs";
import { nudgesOf } from "../rollouts.mjs";
import { bankFor, gameChanged, gameCommit, gameOf } from "./record.mjs";

const USAGE = "usage: node research/minds/fork-switch.mjs <entrant> [--bank <sha>] [--window 3] [--once] [--same-place] [--nudges 4] [--nudge 0.5] [--states N] [--workers N]";
const { values: flags, positionals } = parseArgs({ allowPositionals: true, options: {
  window: { type: "string", default: "3" }, once: { type: "boolean", default: false }, "same-place": { type: "boolean", default: false }, nudges: { type: "string", default: "4" }, nudge: { type: "string", default: "0.5" },
  bank: { type: "string" }, states: { type: "string" }, workers: { type: "string" },
} });
if (positionals.length !== 1) { console.error(USAGE); process.exit(1); }
const window = Number(flags.window), held = !flags.once, samePlace = flags["same-place"], nudges = Number(flags.nudges), nudge = Number(flags.nudge);
const lanes = flags.workers ? Number(flags.workers) : defaultLanes(), HZ = 120;

await import("../../tests/harness/preload-data.mjs");
const { EVALUATIONS } = await import("../../src/app/node/evaluation.ts");
const { DEFAULT_ENGINE } = await import("../../src/core/physics/engines.ts");

const game = gameCommit(), changed = gameChanged(), at = commitOf();
if (changed.length) throw new Error(`each fork names the game it was forked on: commit ${changed.join(", ")} first`);
const entrant = EVALUATIONS.tournament.subjects([positionals[0]])[0].id;
const folder = bankFor([entrant, entrant], flags.bank), commit = basename(folder), index = join(folder, "bank.jsonl"), out = join(folder, "switches.jsonl");
if (!existsSync(index)) throw new Error(`no bank of this matchup at ${commit}: node research/minds/bank.mjs first`);
/** The first choice that ran on to the state's decision and yielded there, not open, as the bank's line keeps it; null where none did. */
const runningOf = (state) => state.running?.find(([, , status, open]) => status === "yields" && !open) ?? null;
const states = readFileSync(index, "utf8").split("\n").filter(Boolean).map((line) => JSON.parse(line)).filter((state) => !state.none);
if (states.length && !states.some((state) => state.running)) throw new Error(`the bank at ${commit} keeps no running choices: bank the matchup again`);
const switching = states.filter(runningOf);
const settings = { window, nudge, held, ...samePlace ? { samePlace } : {} };
const same = (line) => gameOf(line, commit) === game && line.window === window && line.nudge === nudge && (line.held ?? true) === held && (line.samePlace ?? false) === samePlace;
const done = new Map();
if (existsSync(out)) for (const line of readFileSync(out, "utf8").split("\n").filter(Boolean).map((text) => JSON.parse(text))) if (same(line))
  done.set(line.file, Math.max(done.get(line.file) ?? 0, line.trials[1]));
// In an order drawn from the saves' names, so the first states forked are spread over the bank's bouts and times.
const drawn = (name) => { let h = 2166136261; for (const c of name) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return h; };
const todo = switching.filter((state) => (done.get(state.file) ?? 0) < nudges).sort((a, b) => drawn(a.file) - drawn(b.file))
  .slice(0, flags.states === undefined ? Infinity : Number(flags.states));
console.log(`switches forked from the bank made at ${commit}, on the game at ${game}: ${switching.length} of its ${states.length} states had a running choice yield, ${todo.length} to fork under nudges to ${nudges}; ${window} s, ${nudge} N s, on ${lanes} workers`);

/** `mind` keeping no target (`keep` 0), so a switch is not refused for the keep. */
const keepingNone = (mind) => ({ ...mind, chooser: { ...mind.chooser, keep: 0 } });
const pool = rolloutPool(lanes), began = performance.now();
let statesForked = 0, failed = 0, switched = 0, none = 0;
try {
  for (let b = 0; b < todo.length; b += lanes) {
    const batch = todo.slice(b, b + lanes), from = performance.now();
    const jobs = batch.flatMap((state) => {
      const save = deserialize(gunzipSync(readFileSync(join(folder, state.file)))), engine = EVALUATIONS.tournament.protocols[state.protocol].engine ?? DEFAULT_ENGINE;
      const recipe = { ...save.recipe, minds: { ...save.recipe.minds, [state.side]: keepingNone(save.recipe.minds[state.side]) } };
      const [i, k] = runningOf(state), key = `${i}:${k}`;
      state.trials = [done.get(state.file) ?? 0, nudges];
      return Array.from({ length: state.trials[1] - state.trials[0] }, (_, n) => state.trials[0] + n).flatMap((trial) => ["keep", "switch"].map((arm) => ({
        state, trial, arm,
        job: { recipe, save, from: state.from, steps: Math.round(window * HZ), engine, nudges: nudgesOf(state.from, trial, nudge),
          option: { side: state.side, key, hold: held, ...(arm === "switch" ? { instead: true, samePlace } : {}) } },
      })));
    });
    const rows = await pool.run(jobs.map(({ job }) => job));
    for (const state of batch) {
      const forks = jobs.flatMap((fork, n) => fork.state === state ? [{ ...fork, row: rows[n] }] : []);
      const astray = forks.filter(({ row }) => row.at !== state.at).length;
      if (astray) { failed++; console.log(`${state.key} ${state.side} at ${state.t.toFixed(3)} s: ${astray} of ${forks.length} forks did not start on the bank's poses`); }
      const [i, k, , , since, kind] = runningOf(state);
      const trials = [...new Set(forks.map(({ trial }) => trial))].map((trial) => Object.fromEntries(forks.filter((fork) => fork.trial === trial).map(({ arm, row }) => [arm, { chose: row.chose, bars: row.bars, out: row.out, verdict: row.verdict }])));
      for (const trial of trials) trial.switch.chose?.taken ? switched++ : none++;
      appendFileSync(out, JSON.stringify({ commit: at, game, key: state.key, side: state.side, t: state.t, time: state.time, from: state.from, file: state.file, ...settings,
        trials: state.trials, running: { key: `${i}:${k}`, kind, ran: state.time - since }, forks: trials }, round) + "\n");
      statesForked++;
    }
    if (b === 0) {
      const perState = (performance.now() - from) / 1000 * lanes / batch.length;
      console.log(`the price, from the first ${batch.length} states: ${perState.toFixed(0)} worker-seconds a state; about ${((todo.length - batch.length) * perState / lanes / 60).toFixed(0)} min more for the other ${todo.length - batch.length}`);
    } else console.log(`${statesForked} of ${todo.length} states, ${((performance.now() - began) / 60000).toFixed(1)} min`);
  }
} finally { await pool.close(); }
console.log(`forked ${statesForked} states (${switched} nudges switched, ${none} with no rival or refused) in ${((performance.now() - began) / 60000).toFixed(1)} min; ${failed} states astray`);
if (failed) process.exitCode = 1;

/** Numbers to four places, as the record's rows (`rowText`). */
function round(_, v) { return typeof v === "number" && !Number.isInteger(v) ? Math.round(v * 1e4) / 1e4 : v; }
