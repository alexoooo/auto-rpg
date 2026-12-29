/**
 * A gait's envelope (`src/control/balance/walk-envelope.ts`): on each core body as a fight plays it
 * with each thing its right hand holds (`HOLDS`: in the guard, under its character's steadiness), at
 * the game's rate, the fastest speed it walks each way (forward, right, back, left) at which every
 * trial held, with the pace those walks went there, and walking forward at each speed up to that,
 * the fastest rate its heading turns half round at which enough of its trials held (`TURN_HELD_SHARE`). Each body's readings are
 * over every thing held, and again over each alone (`holds`), which a body holding it reads. A run
 * of some of them alone (`--holds`) has no reading over every one.
 *
 * It plays only what that rule reads. Each way searches down from the fastest speed and stops at the
 * first speed whose trials all held; a speed stops at its first trial that did not hold (a fall, or
 * a walk or turn that did not go as asked: `wentAsAsked`, `turnedAsAsked`), a rate of turn once too few
 * can still hold, and its trials not yet begun are not played. A trial is played once a run: the readings over every thing held read the
 * trials each thing's own played.
 *
 *   node research/skills/locomotion/walk/walk-envelope.mjs [--legs balance|run|staggered] [--balance push] [--write] [--add] [--out file]
 *     [--models man,...] [--holds empty,club] [--walks] [--gusts 1:5:1,2,3,4] [--workers 30]
 *     [--physique '{"speed":1.25}']
 *
 * `--legs` names the walk measured: the balance's own (`balance`, the default), the walk and run
 * free to run (`run`), or one of the balance walk's gaits by its name (`WALK_PART.gaits`), measured
 * on the balance's grid and kept in its asset apart (`walks`, by `walk/<variation>`), beside the
 * readings of every other walk and body; `--write` writes its asset (`ASSET_OF`), `--add` adds this run's bodies to it, `--trials`
 * keeps every trial it played, each its job and its result, where it can be read afterwards, `--out`
 * that file in place of it. `--models` and `--holds` screen a few bodies or things held first.
 * `--walks` measures the walks alone, with no turns. `--gusts rate:strength:seeds` walks each walk
 * calm and again in the lab's gusts (`startWind`) on each seed, and a speed holds only if every one
 * of them held: calm, as asked; in the gusts, standing. `--physique` builds each body of that
 * physique (`Physique`, `src/core/bodies/human/physique.ts`) in place of its own. Each body's readings are kept under its model.
 *
 * `--add` writes the bodies measured into the asset as it stands, each with the day it was measured,
 * and keeps the others: the asset's grid (speeds, ways, rates and the rest) must be this run's. With
 * `--holds` it writes those things held alone, and a body's other readings stay.
 * `--balance` names the balance variation each body walks on (`BALANCE_VARIATIONS`), its own
 * (`push`) where none is named; the asset keeps each variation's bodies apart (`variations`).
 */
import { writeFile } from "node:fs/promises";
import { parseArgs } from "node:util";
import { CARRIED } from "../../../../src/core/bodies/items/carried.ts";
import { turnedAsAsked, wentAsAsked } from "../../../../src/evaluation/locomotion/acceptance.ts";
import { modelSpec } from "../../../../src/core/bodies/models.ts";
import { bodiesOf, DEFAULT_BALANCE, TURN_HELD_SHARE } from "../../../../src/skills/locomotion/shared/measured.ts";
import { BALANCE_VARIATIONS } from "../../../../src/skills/locomotion/balance/index.ts";
import { WALK_PART } from "../../../../src/skills/locomotion/walk/index.ts";
import { PHYSICS_HZ } from "../../../../src/core/world/world.ts";
import { CORE_HARNESS } from "./walk-trials.mjs";
import { readData, writeData } from "../../../../scripts/data-file.mjs";
import { defaultLanes, simulationWorker } from "../../../../scripts/lanes.mjs";

/**
 * The battery's speeds, m/s, by the legs it measures: the walk and run's reach past the balance
 * walk's to the run's.
 */
const RUN_SPEEDS = [0.2, 0.3, 0.4, 0.5, 0.7, 1, 1.2, 1.4, 1.5, 1.7, 2, 2.5, 3, 3.5, 4, 4.5];
const SPEEDS_OF = { balance: [0.2, 0.3, 0.4, 0.5, 0.7, 1, 1.2, 1.4, 1.5, 1.7, 2, 2.5], "run": RUN_SPEEDS };
/** The ways a walk is measured, degrees to the right of forward: the four `WalkEnvelope.ways` reads. */
const WAYS = [0, 90, 180, 270];
/**
 * How long a walk trial sets off before it is measured and rests after, s, by the legs it measures
 * (`walk`): the run comes up to its pace and down from it at 0.6 m/sÂ² (`RunCycleSettings.accel`,
 * `brake`), from 0 to 4.5 m/s and back in some 8 s each way.
 */
const TIMES_OF = { balance: {}, "run": { setOff: 10, rest: 10 } };
const MODELS = ["man", "woman", "skeleton"];
/**
 * The turn battery's rates, rad/s, by the legs it measures: the walk and run's finer, for its turns
 * set the Run's pace round a bend and a turn read between two rates is the slower's.
 */
const FINE_RATES = [0.25, 0.35, 0.5, 0.7, 1, 1.4, 2, 4];
/** Each walk's asset, by `--legs`: the balance's walk's and the run's, each where its reader finds it. */
const ASSET_OF = { balance: "balance/walk-envelope.bin", "run": "run/run-envelope.bin" };
const RATES_OF = { balance: [0.25, 0.5, 1, 2, 4], "run": FINE_RATES };
const SENSES = [1, -1];
/**
 * When a turn begins, s after the walk sets off: every eighth of a second to 1.5, over the first
 * strides, where a turn meets the walk in any phase of its weight shift; and at 3, under way.
 */
const AFTERS = [...Array.from({ length: 13 }, (_, k) => k / 8), 3];
/**
 * How a turn is walked (`turn`'s `onto`): along the heading, half round; and onto a way, a quarter
 * round, the walk asked along the heading it ends on from the turn's start within the side way's
 * fastest walk, as a fight walks to a place to one side of where the body faces.
 */
const TURNINGS = ["along", "onto"];

const { values } = parseArgs({ options: { write: { type: "boolean", default: false }, add: { type: "boolean", default: false }, workers: { type: "string" }, legs: { type: "string" },
  out: { type: "string" }, physique: { type: "string" }, walks: { type: "boolean", default: false }, gusts: { type: "string" },
  models: { type: "string" }, holds: { type: "string" }, balance: { type: "string" }, trials: { type: "string" } } });
/** The balance variation each trial equips. */
const variation = values.balance ?? DEFAULT_BALANCE;
if (!Object.hasOwn(BALANCE_VARIATIONS, variation)) throw new Error(`no balance variation ${variation}`);
const legs = values.legs ?? "balance";
/** A gait of the balance walk's that `--legs` names (`WALK_PART.gaits`), measured as the balance's own is; none, the balance's own or the run. */
const gait = WALK_PART.gaits.find((one) => one.name === legs);
/** The grid the legs are measured on, by `SPEEDS_OF`'s names: a gait of the balance walk's on the balance's. */
const grid = gait ? "balance" : legs;
if (!Object.hasOwn(SPEEDS_OF, grid)) throw new Error(`no envelope is measured for legs ${legs}`);
/** What each trial walks by: the legs' name, none for the balance's own. */
const walker = legs === "balance" ? null : legs;
/** The character each trial's body is built with (`modelSpec`): the physique asked. */
const physique = values.physique ? JSON.parse(values.physique) : undefined;
/** The key `model`'s readings are kept under: its model. */
const keyOf = (model) => modelSpec(model, physique).model;
/** The winds each walk is walked in: calm, and the gusts on each seed asked. */
const WINDS = [null, ...(() => {
  if (!values.gusts) return [];
  const [rate, strength, seeds] = values.gusts.split(":");
  return seeds.split(",").map((seed) => ({ rate: Number(rate), strength: Number(strength), seed: Number(seed) }));
})()];
const pick = (given, all, what) => {
  if (given === undefined) return all;
  const asked = given.split(",");
  for (const one of asked) if (!all.includes(one)) throw new Error(`no ${what} ${one}`);
  return asked;
};
const models = pick(values.models, MODELS, "model"), holds = pick(values.holds, CARRIED, "thing carried");
const SPEEDS = SPEEDS_OF[grid], RATES = RATES_OF[grid], TIMES = TIMES_OF[grid], hz = PHYSICS_HZ.value;

/** Whether this run holds every thing a hand can, so that what holds over all of them can be read. */
const everything = CARRIED.every((one) => holds.includes(one));

/** The trials this run has played, by their inputs. */
const kept = new Map();

const lanes = Number(values.workers ?? defaultLanes());
const pool = [];
const queue = [], counts = { played: 0, reused: 0, skipped: 0 }, started = Date.now();
let failed = null;
function fail(error) {
  if (failed) return;
  failed = error;
  for (const worker of pool) { worker.current?.reject(error); worker.current = null; }
  for (const job of queue.splice(0)) job.reject(error);
}
/** Each idle worker takes the next trial whose search still wants it; a trial a search has given up on is not begun. */
function feed(worker) {
  let next;
  while ((next = queue.shift()) && next.group.done) { counts.skipped++; next.resolve(null); }
  if (!next) { worker.idle = true; return; }
  worker.idle = false;
  worker.current = next;
  worker.once("message", ({ result, error }) => {
    if (failed) return;
    if (error) { fail(new Error(error)); return; }
    worker.current = null;
    kept.set(next.key, result); counts.played++;
    next.resolve(result);
    feed(worker);
  });
  worker.postMessage({ ...next.job, id: 0 });
}
/** Workers' waits for their lanes, given up when the search closes. */
const unwanted = new AbortController();
/** A worker put to work once its lane of the machine's comes; one that comes after the search ended is terminated. */
async function startWorker() {
  const worker = await simulationWorker(new URL("./walk-worker.mjs", import.meta.url), { signal: unwanted.signal });
  if (failed) { void worker.terminate(); return; }
  pool.push(worker);
  worker.on("error", fail);
  worker.on("exit", code => fail(new Error(`balance worker exited (${code})`)));
  feed(worker);
}
/** `job`'s result: kept, or played on the pool; null where its search gave up on it before it began. */
function play(job, group) {
  if (failed) return Promise.reject(failed);
  const key = JSON.stringify(job);
  if (kept.has(key)) { counts.reused++; return Promise.resolve(kept.get(key)); }
  return new Promise((resolve, reject) => {
    queue.push({ job, key, group, resolve, reject });
    const idle = pool.find((w) => w.idle);
    if (idle) feed(idle);
  });
}
const progress = setInterval(() => {
  const seconds = (Date.now() - started) / 1000;
  console.error(`${seconds.toFixed(0)} s: ${counts.played} played (${(counts.played / seconds).toFixed(1)} a second), ${counts.reused} kept, ${counts.skipped} not begun, ${queue.length} queued`);
}, 20_000);

/** Trial `job`, which did not hold, and what it did: its fall, its pace along and across its way, the pace its legs capped it at, its lag. */
const unheld = (job, result) => {
  const asked = Object.entries(job).filter(([key, value]) => ["trial", "model", "degrees", "speed", "rate", "sense", "after", "onto", "held"].includes(key) && value !== undefined && value !== null);
  const did = Object.entries(result).filter(([, value]) => typeof value === "number" || typeof value === "boolean").map(([key, value]) => [key, typeof value === "number" ? Number(value.toFixed(3)) : value]);
  console.error(`unheld: ${JSON.stringify(Object.fromEntries([...asked, ...(job.wind ? [["wind", job.wind.seed]] : [])]))} ${JSON.stringify(Object.fromEntries(did))}`);
};

/**
 * **The fastest level at which every trial held**, or at least `share` of them, searching down from the fastest (`levels`
 * slowest first): each level's trials (`trialsAt`) together, given up once too many did not
 * hold (`ok`); 0 where none held. Each level tried gives how many of its trials held, or null where
 * the search gave up on it before all were played; and, given `pace`, the least `pace` of a trial
 * that held there (a walk's pace along its way, `went`), null where none held or none had one. Each
 * trial that did not hold is said (`unheld`), so a run's log says why a level failed.
 */
async function fastest(levels, trialsAt, ok, { pace = null, share = 1 } = {}) {
  const tried = new Map(), went = new Map();
  for (const level of [...levels].reverse()) {
    const group = { done: false }, jobs = trialsAt(level);
    let missed = 0;
    const results = await Promise.all(jobs.map((job) => play(job, group).then((result) => {
      if (result !== null && !ok(job, result)) { missed++; if (jobs.length - missed < share * jobs.length) group.done = true; unheld(job, result); }
      return result;
    })));
    const holding = results.map((result, i) => result !== null && ok(jobs[i], result));
    const held = holding.filter(Boolean).length;
    tried.set(level, results.includes(null) ? null : held);
    const paces = pace ? results.flatMap((result, i) => holding[i] ? [pace(jobs[i], result)].filter((p) => p !== null) : []) : [];
    went.set(level, results.includes(null) || paces.length === 0 ? null : Math.min(...paces));
    if (held >= share * jobs.length) return { top: level, tried, went };
  }
  return { top: 0, tried, went };
}

const walkJob = (model, held, degrees, speed, wind) => ({ trial: "walk", model, speed, degrees, held, hz, balance: variation, legs: walker, physique, wind, ...TIMES });
const turnJob = (model, held, speed, rate, sense, after, onto) => ({ trial: "turn", model, speed, rate, sense, held, after, hz, balance: variation, legs: walker, physique, ...(onto ? { onto } : {}) });
// A walk held if it did not fall and, calm, went the way asked at the pace asked: a gust throws a slow walk off its way, and is there to throw the body down.
const walked = (job, result) => !result.fell && (job.wind !== null || wentAsAsked(result.along, result.across, job.speed));
const turned = (_, result) => !result.fell && turnedAsAsked(result.lag);
/** The pace a walk went along its way, m/s: calm, where it is held to the pace asked; none in the gusts. */
const went = (job, result) => job.wind === null ? result.along : null;

/** `model`'s walks each way over `held`, each way's search together. */
const walksOf = (model, held) => Promise.all(WAYS.map((degrees) =>
  fastest(SPEEDS, (speed) => held.flatMap((h) => WINDS.map((wind) => walkJob(model, h, degrees, speed, wind))), walked, { pace: went })));
/**
 * `model`'s turns over `held` at each speed up to the fastest walk forward of its `ways` (`walksOf`),
 * each speed's search together: each turning of `TURNINGS`, a turn onto a way within that side's fastest walk.
 */
const turnsOf = (model, held, ways) => values.walks ? Promise.resolve([]) : Promise.all(SPEEDS.filter((speed) => speed <= ways[0].top).map((speed) =>
  fastest(RATES, (rate) => held.flatMap((h) => SENSES.flatMap((sense) => TURNINGS.flatMap((turning) => AFTERS.map((after) =>
    turnJob(model, h, speed, rate, sense, after, turning === "onto" ? { side: ways[sense > 0 ? 1 : 3].top } : null))))), turned, { share: TURN_HELD_SHARE })));
/**
 * A reading as the asset keeps it: each way's fastest (`byWay`), how many held at each level it
 * tried, null where not played through, and at each speed the least pace a walk that held went
 * along its way (`wayWent`, to the millimetre a second), null where none did; and at each speed how many
 * turns held at each rate (`turnHeld`), null where not played through.
 */
const reading = (ways, turns, held) => ({
  byWay: ways.map((w) => w.top),
  wayTrials: held.length * WINDS.length,
  wayHeld: ways.map((w) => SPEEDS.map((speed) => w.tried.get(speed) ?? null)),
  wayWent: ways.map((w) => SPEEDS.map((speed) => { const pace = w.went.get(speed); return pace == null ? null : Math.round(pace * 1000) / 1000; })),
  turnHeld: turns.map((t) => RATES.map((rate) => t.tried.get(rate) ?? null)),
});

// Each thing held alone first: what holds over all of them is read mostly from their rows.
let alone, today, all;
try {
if (!Number.isSafeInteger(lanes) || lanes < 1) throw new Error("balance workers must be a positive integer");
for (let i = 0; i < lanes; i++) startWorker().catch((error) => { if (!unwanted.signal.aborted) fail(error); });
alone = Object.fromEntries(await Promise.all(models.map(async (model) => [model, Object.fromEntries(await Promise.all(holds.map(async (h) => {
  const ways = await walksOf(model, [h]);
  return [h, reading(ways, await turnsOf(model, [h], ways), [h])];
})))])));
today = new Date().toISOString().slice(0, 10);
all = Object.fromEntries(await Promise.all(models.map(async (model) => {
  if (!everything) return [keyOf(model), { holds: alone[model] }];
  const ways = await walksOf(model, holds);
  return [keyOf(model), { ...(values.add ? { measured: today } : {}), ...reading(ways, await turnsOf(model, holds, ways), holds), holds: alone[model] }];
})));
} finally {
  clearInterval(progress);
  fail(new Error("balance search closed"));
  unwanted.abort();
  await Promise.all(pool.map((w) => w.terminate()));
}

const envelope = { harness: CORE_HARNESS, played: "each body built in the guard and holding it, under its character's steadiness (the rulebook's per cent), with each of `holds` in its right hand"
  + (walker && !gait ? `, walking by the ${legs}` : "") + (TIMES.setOff ? `, each walk set off ${TIMES.setOff} s before it is measured and resting ${TIMES.rest} s after` : "")
  + (WINDS.length > 1 ? ", each walk calm and in each of `winds`" : "") + "; each way's and speed's fastest is the fastest at which every trial held, searched down from the fastest, and a level not played through is null"
  + "; `wayWent` is the least pace a calm walk that held went along its way at each speed",
  ...(walker && !gait ? { legs } : {}), ...TIMES, hz, measured: today,
  speeds: SPEEDS, ways: WAYS, rates: RATES, senses: SENSES, turnings: TURNINGS, holds, afters: AFTERS, ...(WINDS.length > 1 ? { winds: WINDS.slice(1) } : {}),
  variations: { [variation]: { bodies: bodiesOf(all, modelSpec), models: all } } };
const asset = new URL(`../../../../assets/skills/locomotion/${ASSET_OF[grid]}`, import.meta.url);
if (values.add || gait) {
  // The asset as it stands takes this run's bodies, its grid unchanged: a body measured on another grid is no body of it. A gait
  // of the balance walk's is kept apart in it (`walks`), every other walk's and body's readings kept: it adds its bodies, or with
  // no `--add` stands for that gait's alone.
  const kept = readData(asset);
  for (const field of ["legs", "setOff", "rest", "hz", "speeds", "ways", "rates", "senses", "turnings", "afters", "winds"])
    if (JSON.stringify(kept[field]) !== JSON.stringify(envelope[field])) throw new Error(`the asset's ${field} is not this run's: ${JSON.stringify(kept[field])} against ${JSON.stringify(envelope[field])}`);
  // Every thing held by some body of the asset: each body's own row says which were (`holds`).
  envelope.holds = CARRIED.filter((one) => kept.holds.includes(one) || holds.includes(one));
  // A body measured with some things held alone keeps its readings of the others, and the one over every thing if it has it.
  const added = (before) => ({ ...before, ...(everything ? all : Object.fromEntries(Object.entries(all).map(([model, row]) =>
    [model, { ...before?.[model], holds: { ...before?.[model]?.holds, ...Object.fromEntries(Object.entries(row.holds).map(([held, one]) => [held, { measured: today, ...one }])) } }]))) });
  if (gait) {
    const key = `walk/${gait.legs.variation}`, walked = kept.walks?.[key]?.variations;
    const models = values.add ? added(walked?.[variation]?.models) : all;
    Object.assign(envelope, { ...kept, holds: envelope.holds, walks: { ...kept.walks, [key]: { measured: today, variations: { ...walked, [variation]: { bodies: bodiesOf(models, modelSpec), models } } } } });
  } else {
    const models = added(kept.variations?.[variation]?.models);
    Object.assign(envelope, { ...kept, holds: envelope.holds, variations: { ...kept.variations, [variation]: { bodies: bodiesOf(models, modelSpec), models } } });
  }
}
console.log(`${CORE_HARNESS}, ${hz} Hz; ${counts.played} trials played, ${counts.reused} kept, ${counts.skipped} not begun, in ${((Date.now() - started) / 1000).toFixed(0)} s`);
// Two-space JSON with each list of numbers on one line.
const text = `${JSON.stringify(envelope, null, 2).replace(/\[[-\d.,\s(null)]*\]/g, (list) => list.replace(/\s+/g, "").replaceAll(",", ", "))}\n`;
if (values.trials) await writeFile(values.trials, `${JSON.stringify([...kept].map(([key, result]) => [JSON.parse(key), result]))}\n`);
if (values.out) await writeFile(values.out, text);
else if (values.write || values.add) writeData(asset, envelope);
else console.log(text);
