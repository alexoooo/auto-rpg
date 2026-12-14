/**
 * Each gait's stops (`assets/skills/locomotion/stops.json`): a body sent to a place under the
 * speed rule (`arrive`, `walk-trials.mjs`) at each stopping rate of `RATES`, from each distance
 * of its battery, from a stand and from a walk, and how far past the place it went at the worst
 * of them, and how many fell, braked after the lag its stop states. Each gait is the legs a
 * trial names (`skillOf`), braked at each rate at every speed.
 *
 *   node research/skills/locomotion/walk/walk-stops.mjs [--models man] [--holds empty] [--gaits quick-start,...] [--balance feet] [--workers 30] [--write] [--out file]
 *
 * `--write` writes the asset with the bodies and gaits measured over the ones it holds; `--out`
 * a file in place of it. `--balance` names the balance variation each body walks on
 * (`BALANCE_VARIATIONS`), its own (`balance`) where none is named; the asset keeps each
 * variation's bodies apart (`variations`).
 */
import { readFile, writeFile } from "node:fs/promises";
import { parseArgs } from "node:util";
import { CORE_HARNESS } from "./walk-trials.mjs";
import { defaultLanes, simulationWorker } from "../../../../scripts/lanes.mjs";
import { workerJobPool } from "../../../worker-jobs.mjs";
import { PHYSICS_HZ } from "../../../../src/core/world/world.ts";
import { modelSpec } from "../../../../src/core/bodies/models.ts";
import { bodiesOf } from "../../../../src/skills/locomotion/shared/measured.ts";
import { BALANCE_VARIATIONS } from "../../../../src/skills/locomotion/balance/index.ts";
import { WALK_PART } from "../../../../src/skills/locomotion/walk/index.ts";

/** The stopping rates the speed rule is given, m/s². */
const RATES = [0.1, 0.15, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 1, 1.2, 1.5, 2, 3];
/**
 * A walk's battery: the places' distances, m, and the paces it walks at before the order, m/s (0,
 * from a stand); a trial from a walk at a rate that cannot stop it by the place at all
 * (`arrive`'s `reachable`) is no trial of that rate.
 */
const WALKS = { distances: [0.5, 1, 2, 4], walking: [0, 1] };
/** The gaits measured, each of the walk's (`WALK_PART.gaits`) by the name a trial builds its legs by (`skillOf`), and the key the asset keeps them under. */
const GAITS = Object.fromEntries(WALK_PART.gaits.map((gait) => [gait.name, `walk/${gait.legs.variation}`]));

const { values } = parseArgs({ options: { models: { type: "string" }, holds: { type: "string" }, gaits: { type: "string" }, workers: { type: "string" },
  write: { type: "boolean", default: false }, out: { type: "string" }, balance: { type: "string" }, trials: { type: "string" } } });
/** The balance variation measured, and the tuning each trial's balance is given for it. */
const variation = values.balance ?? "balance";
if (!Object.hasOwn(BALANCE_VARIATIONS, variation)) throw new Error(`no balance variation ${variation}`);
const tuning = BALANCE_VARIATIONS[variation];
const models = (values.models ?? "man").split(","), holds = (values.holds ?? "empty").split(",");
const gaits = (values.gaits ?? Object.keys(GAITS).join(",")).split(",");
for (const gait of gaits) if (!Object.hasOwn(GAITS, gait)) throw new Error(`no gait ${gait}`);
const hz = PHYSICS_HZ.value;

const lanes = Number(values.workers ?? defaultLanes());
let played = 0, asked = 0;
const started = Date.now();
const pool = workerJobPool({ lanes, create: (signal) => simulationWorker(new URL("./walk-worker.mjs", import.meta.url), { signal }),
  message: (job) => ({ ...job, id: 0 }), result: ({ result }) => { played++; return result; } });
/** Every trial played, its job and its result, kept where `--trials` asks. */
const trials = [];
const play = async (job) => {
  asked++;
  const result = (await pool.run([job]))[0];
  trials.push([job, result]);
  return result;
};
const progress = setInterval(() => console.error(`${((Date.now() - started) / 1000).toFixed(0)} s: ${played} played, ${asked - played} to play`), 20_000);

/**
 * A gait's curve: the lag it was braked after, and at each rate, the worst past over its trials
 * (null where every trial fell) and how many fell, of `trials`.
 */
async function curve(model, held, legs, { distances, walking }) {
  let lag = null;
  const rows = await Promise.all(RATES.map(async (rate) => {
    const results = await Promise.all(distances.flatMap((distance) => walking.map((pace) =>
      play({ trial: "arrive", model, held, legs, distance, rate, walking: pace, hz, balance: tuning }))));
    lag = results[0].lag;
    const tried = results.filter((r) => r.reachable), stood = tried.filter((r) => !r.fell);
    return { past: stood.length ? +Math.max(...stood.map((r) => r.past)).toFixed(3) : null, fell: tried.length - stood.length, trials: tried.length };
  }));
  return { lag, past: rows.map((r) => r.past), fell: rows.map((r) => r.fell), trials: rows.map((r) => r.trials) };
}

let measured;
try {
  measured = Object.fromEntries(await Promise.all(models.map(async (model) => [model, Object.fromEntries(await Promise.all(holds.map(async (held) =>
    [held, Object.fromEntries(await Promise.all(gaits.map(async (gait) => {
      return [GAITS[gait], await curve(model, held, gait, WALKS)];
    })))]))) ])));
} finally {
  clearInterval(progress);
  await pool.close();
}

if (values.trials) await writeFile(values.trials, `${JSON.stringify(trials)}\n`);
const today = new Date().toISOString().slice(0, 10);
const asset = new URL("../../../../assets/skills/locomotion/stops.json", import.meta.url);
const kept = values.write ? JSON.parse(await readFile(asset, "utf8").catch(() => "{}")) : {};
const merged = structuredClone(kept.variations?.[variation]?.models ?? {});
for (const [model, byCarried] of Object.entries(measured)) for (const [carried, byGait] of Object.entries(byCarried))
  for (const [key, reading] of Object.entries(byGait)) ((merged[model] ??= {})[carried] ??= {})[key] = { measured: today, ...reading };
const stops = { harness: CORE_HARNESS, hz,
  played: "each body in the guard, holding each of its holds, sent straight ahead to a place under the speed rule at each rate from a stand and from a walk (`arrive`); `past` the farthest past the place over the trials that stood, null where none did, `fell` how many fell",
  rates: RATES, walks: WALKS, variations: { ...kept.variations, [variation]: { bodies: bodiesOf(merged, modelSpec), models: merged } } };
console.log(`${played} trials in ${((Date.now() - started) / 1000).toFixed(0)} s`);
const text = `${JSON.stringify(stops, null, 2).replace(/\[[-\d.,\s(null)]*\]/g, (list) => list.replace(/\s+/g, "").replaceAll(",", ", "))}\n`;
if (values.out) await writeFile(values.out, text);
else if (values.write) await writeFile(asset, text);
else console.log(text);
