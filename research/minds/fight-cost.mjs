/**
 * **What a fight costs** (the predictors plan's tool): the Arena's mirror of the empty-handed man
 * under a preset, in Node, as the game builds it (`buildBout`).
 *
 *   node research/minds/fight-cost.mjs [--mind option-lean] [--outcomes predicted] [--dist] [--profile]
 *
 * - **What it loads**: each data key its Minds read (`treeData`), with its size as text, one copy;
 *   with `--dist`, how many files of the built game (`dist/`, `npm run build`) hold a copy, found
 *   by the digits of its most precise number, and their sizes.
 * - **What it takes**: the seconds to build the bout, its first step, and the mean of the `STEPS`
 *   after it, ms.
 * - **Where the first step went** (`--profile`): the functions it spent the most time in, by
 *   their own time, `TOP` of them.
 *
 * `--outcomes` reads the preset with that outcome model (`MeasuredConfig.outcomes`).
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { Session } from "node:inspector/promises";

const ROOT = fileURLToPath(new URL("../..", import.meta.url));
const { values: flags } = parseArgs({ options: { mind: { type: "string", default: "option-lean" }, outcomes: { type: "string" }, dist: { type: "boolean", default: false }, profile: { type: "boolean", default: false } } });

/** How many steps after the first are timed. */
const STEPS = 120;
/** How many functions the profile names. */
const TOP = 20;

await import("../../tests/harness/preload-data.mjs");
const { Logger } = await import("@babylonjs/core/Misc/logger.js");
Logger.LogLevels = Logger.NoneLogLevel;
const { buildBout } = await import("../../src/app/node/evaluation.ts");
const { OPTION_PRESETS } = await import("../../src/entrants/option/mind.ts");
const { treeData } = await import("../../src/app/catalog.ts");
const { dataOf } = await import("../../src/core/data/store.ts");

const preset = OPTION_PRESETS[flags.mind]?.config;
if (!preset) throw new Error(`no preset ${flags.mind}: ${Object.keys(OPTION_PRESETS).join(", ")}`);
const mind = flags.outcomes ? { ...preset, predictions: { ...preset.predictions, outcomes: flags.outcomes } } : preset;

/** Every file under `folder`, with its size. */
const filesIn = (folder) => readdirSync(folder, { withFileTypes: true }).flatMap((one) => one.isDirectory() ? filesIn(join(folder, one.name)) : [{ path: join(folder, one.name), size: statSync(join(folder, one.name)).size }]);

/** The digits of `value`'s most precise number, past its point: what a copy of it in a bundle holds however it is written. */
function signatureOf(value) {
  let best = "";
  const visit = (x) => {
    if (typeof x === "number") { const digits = String(Math.abs(x)).split(".")[1] ?? ""; if (digits.length > best.length) best = digits; }
    else if (Array.isArray(x)) x.forEach(visit);
    else if (x && typeof x === "object") Object.values(x).forEach(visit);
  };
  visit(value);
  return best.length >= 6 ? best : null;
}

const keys = [...new Set(treeData(mind))].sort(), dist = flags.dist ? filesIn(join(ROOT, "dist")).filter((file) => /\.(js|json)$/.test(file.path)) : [];
const texts = new Map(dist.map((file) => [file.path, readFileSync(file.path, "utf8")]));
let total = 0;
console.log(`${flags.mind}${flags.outcomes ? `, outcomes ${flags.outcomes}` : ""}: the empty-handed man's mirror`);
console.log("\nWhat it loads, each key's size as text:");
for (const key of keys) {
  const text = JSON.stringify(dataOf(key)) ?? "", signature = flags.dist ? signatureOf(dataOf(key)) : null;
  total += text.length;
  const copies = signature ? dist.filter((file) => texts.get(file.path).includes(signature)) : [];
  const where = !flags.dist ? "" : !signature ? ", no number to find it by" : copies.length === 0 ? ", its number in no file of dist (built before it, or written otherwise)"
    : `, ${copies.length} cop${copies.length === 1 ? "y" : "ies"} in dist: ${copies.map((file) => `${relative(join(ROOT, "dist"), file.path)} ${(file.size / 1e3).toFixed(0)} KB`).join(", ")}`;
  console.log(`  ${key.padEnd(24)} ${(text.length / 1e3).toFixed(1).padStart(9)} KB${where}`);
}
console.log(`  ${"all".padEnd(24)} ${(total / 1e3).toFixed(1).padStart(9)} KB`);

const empty = { left: "empty", right: "empty" };
let started = performance.now();
const { world, duel, dispose } = await buildBout({ left: "man", right: "man", loadouts: { left: empty, right: empty }, minds: { left: mind, right: mind }, capSeconds: 30 }, {});
const built = performance.now() - started;
const session = flags.profile ? new Session() : null;
if (session) { session.connect(); await session.post("Profiler.enable"); await session.post("Profiler.setSamplingInterval", { interval: 100 }); await session.post("Profiler.start"); }
started = performance.now();
world.step();
const first = performance.now() - started;
const profile = session ? (await session.post("Profiler.stop")).profile : null;
started = performance.now();
for (let k = 0; k < STEPS && !duel.verdict; k++) world.step();
const after = (performance.now() - started) / STEPS;
console.log(`\nWhat it takes: the bout built in ${built.toFixed(0)} ms, its first step ${first.toFixed(0)} ms, each of the next ${STEPS} ${after.toFixed(1)} ms`);
dispose();

if (profile) {
  const byNode = new Map(profile.nodes.map((node) => [node.id, node])), self = new Map(), interval = (profile.endTime - profile.startTime) / 1e3 / Math.max(1, profile.samples.length);
  for (const id of profile.samples) {
    const frame = byNode.get(id).callFrame, url = frame.url.startsWith("file:") ? relative(ROOT, fileURLToPath(frame.url)) : frame.url || "(native)";
    const name = `${frame.functionName || "(anonymous)"} ${url}:${frame.lineNumber + 1}`;
    self.set(name, (self.get(name) ?? 0) + interval);
  }
  console.log(`\nWhere the first step went, by own time (of ${first.toFixed(0)} ms):`);
  for (const [name, ms] of [...self].sort((a, b) => b[1] - a[1]).slice(0, TOP)) console.log(`  ${ms.toFixed(1).padStart(7)} ms  ${name}`);
}
