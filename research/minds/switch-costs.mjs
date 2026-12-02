/**
 * **What letting a running Option go costs, fitted** from `fork-switch.mjs`'s rows: for each kind
 * of the running choice, what keeping it measured over taking its best rival (`kept`, life at the
 * objective's aggression: its aggression times the life dealt less the life taken over the window,
 * from the two forks' bars under one nudge) against what the selection valued keeping it over the
 * rival (`valued`), each state's nudges averaged first. Where the selection would let it go, its
 * rival valued above it, the rival is the best of several valued with error, so valued high on the
 * mean: what keeping measured over what it was valued (`kept - valued`), on the mean over those
 * states, is what the selection's values miss when it lets the kind go, charged as what letting it
 * go costs, none below nothing (so charged to a walk, it loses to the keep: `docs/approaches.md`). Each kind by how long its choice had run at its target, in `--bins`
 * (s), where each bin has `--states` such states; else the kind whole, where it has that many.
 *
 *   node research/minds/switch-costs.mjs <entrant> [--bank <sha>] [--window 3] [--once] [--same-place] [--aggression 4] [--bins 0.5,1.5] [--states 40] [--write]
 *
 * It reads the forks of one game under one setting: the window, whether each arm was held
 * (`--once`, taken at the fork's decision alone), and whether the rival went to the same place
 * (`--same-place`, `fork-switch.mjs`). `--write` puts them in
 * `assets/minds/switch-costs.json` (`SwitchCosts`, `src/minds/option/predictions/switch-costs.ts`):
 * a same place's as its `samePlace`, the rest kept; the others' in place of the rest, any `samePlace` kept;
 * naming the bank, the game, the forks' settings, the body the mirror's forks played (the
 * entrant's, `<mind>/<body>/<held>`) and the states each read.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { parseArgs } from "node:util";
import { bankFor } from "./record.mjs";

const USAGE = "usage: node research/minds/switch-costs.mjs <entrant> [--bank <sha>] [--window 3] [--once] [--same-place] [--aggression 4] [--bins 0.5,1.5] [--states 40] [--write]";
const { values: flags, positionals } = parseArgs({ allowPositionals: true, options: {
  bank: { type: "string" }, window: { type: "string", default: "3" }, once: { type: "boolean", default: false }, "same-place": { type: "boolean", default: false }, aggression: { type: "string", default: "4" },
  bins: { type: "string", default: "0.5,1.5" }, states: { type: "string", default: "40" }, write: { type: "boolean", default: false },
} });
if (positionals.length !== 1) { console.error(USAGE); process.exit(1); }
const aggression = Number(flags.aggression), edges = flags.bins.split(",").map(Number), fewest = Number(flags.states), window = Number(flags.window), held = !flags.once;
await import("../../tests/harness/preload-data.mjs");
const { EVALUATIONS } = await import("../../src/app/node/evaluation.ts");
const { subjectBody } = await import("./bodies.mjs");
const subject = EVALUATIONS.tournament.subjects([positionals[0]])[0], entrant = subject.id, folder = bankFor([entrant, entrant], flags.bank), file = join(folder, "switches.jsonl");
if (!existsSync(file)) throw new Error(`no forked switches at ${basename(folder)}: node research/minds/fork-switch.mjs first`);
const SIDES = ["left", "right"];

/** Each state's nudges averaged: what keeping measured and was valued over the rival, the kind, and how long it had run. */
const states = [], games = new Set(), nudges = new Set();
for (const line of readFileSync(file, "utf8").split("\n").filter(Boolean).map((text) => JSON.parse(text))) {
  if (line.window !== window || (line.held ?? true) !== held || (line.samePlace ?? false) !== flags["same-place"]) continue;
  const own = SIDES.indexOf(line.side), foe = 1 - own;
  const pairs = line.forks.filter(({ keep, switch: other }) => keep.chose?.taken && other.chose?.taken);
  if (!pairs.length) continue;
  const kept = pairs.map(({ keep, switch: other }) => aggression * (other.bars[foe] - keep.bars[foe]) - (other.bars[own] - keep.bars[own]));
  const valued = pairs.map(({ switch: other }) => other.chose.worths[0] - other.chose.worths[1]);
  states.push({ kind: line.running.kind, ran: line.running.ran, kept: mean(kept), valued: mean(valued) });
  games.add(line.game); nudges.add(line.nudge);
}
if (!states.length) throw new Error(`no forks at ${window} s, ${held ? "held" : "once"}`);
if (games.size !== 1 || nudges.size !== 1) throw new Error(`fit one game's forks under one nudge: ${[...games].join(", ")}; ${[...nudges].join(", ")} N s`);
const forks = `${window} s, ${[...nudges][0]} N s, ${held ? "held" : "once"}${flags["same-place"] ? ", the rival to the same place" : ""}`;

/** Over `rows`, where the rival was valued above the running choice: what keeping measured, was valued, and their difference on the mean, with its standard error; and the cost, none below nothing. */
function fit(rows) {
  const lets = rows.filter((r) => r.valued < 0), n = lets.length, missed = lets.map((r) => r.kept - r.valued), m = n ? mean(missed) : 0;
  const se = n > 1 ? Math.sqrt(missed.reduce((s, x) => s + (x - m) ** 2, 0) / (n - 1) / n) : Infinity;
  return { states: rows.length, lets: n, kept: n ? mean(lets.map((r) => r.kept)) : 0, valued: n ? mean(lets.map((r) => r.valued)) : 0, missed: m, se, cost: Math.max(0, m) };
}
const bins = [0, ...edges, Infinity];
const kinds = [...new Set(states.map((s) => s.kind))].sort();
const costs = {};
const say = (label, f) => console.log(`${label}: ${f.states} states, ${f.lets} letting it go; there kept ${f.kept.toFixed(4)}, valued ${f.valued.toFixed(4)}, missed ${f.missed.toFixed(4)} (± ${(1.96 * f.se).toFixed(4)}); cost ${f.cost.toFixed(4)}`);
console.log(`forks of ${entrant} at ${basename(folder)}, ${forks}`);
for (const kind of kinds) {
  const rows = states.filter((s) => s.kind === kind), whole = fit(rows);
  say(kind, whole);
  const binned = bins.slice(1).map((upTo, k) => ({ from: bins[k], upTo, rows: rows.filter((s) => s.ran >= bins[k] && s.ran < upTo) }));
  for (const { from, upTo, rows: r } of binned) if (r.length) say(`  ran ${from} to ${upTo} s`, fit(r));
  if (binned.every(({ rows: r }) => fit(r).lets >= fewest)) costs[kind] = binned.map(({ upTo, rows: r }) => ({ upTo: Number.isFinite(upTo) ? upTo : null, cost: round(fit(r).cost), states: fit(r).lets }));
  else if (whole.lets >= fewest) costs[kind] = [{ upTo: null, cost: round(whole.cost), states: whole.lets }];
}
if (flags.write) {
  const out = "assets/minds/switch-costs.json";
  const made = { made: { script: "research/minds/switch-costs.mjs", bank: basename(folder), game: [...games][0], forks, aggression }, kinds: costs };
  const was = existsSync(out) ? JSON.parse(readFileSync(out, "utf8")) : null, bodies = [subjectBody(subject)];
  if (flags["same-place"] && !was) throw new Error(`${out} holds no costs of any rival to set the same place's beside`);
  writeFileSync(out, `${JSON.stringify(flags["same-place"] ? { ...was, bodies, samePlace: made } : { ...made, bodies, ...was?.samePlace ? { samePlace: was.samePlace } : {} }, null, 2)}\n`);
  console.log(`wrote ${out}`);
}

function mean(values) { return values.reduce((s, v) => s + v, 0) / values.length; }
function round(v) { return Math.round(v * 1e4) / 1e4; }
