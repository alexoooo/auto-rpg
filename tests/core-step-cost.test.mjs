/**
 * **What a step allocates is held under a ceiling.** A step's time is the machine's, and no test
 * can hold it; what it allocates is the same on every machine, and it is what a `map` put back
 * into a dear loop shows up as. Read by V8's sampling heap profiler, in KiB a body a step, each
 * reading in a process of its own (`stepAllocation`): two skeletons standing, the Warrior lying
 * under its ground reader, the Skeleton rising from a stand-up target fall under its stand's
 * verification, and each mind fighting itself (`FOUGHT`). Node, the core world, Rapier,
 * 120 Hz. Every reading is queued as the file loads, and as many run at once as a run's lanes
 * (`defaultLanes`, which `AUTO_RPG_LANES` sets), so the test takes no more of the machine than a
 * run is let take.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { stepAllocation } from "./harness/garbage.mjs";
import { defaultLanes } from "../scripts/lanes.mjs";
import { MINDS } from "../src/app/catalog.ts";
import { controlsFor } from "../src/app/node/setup.ts";
import { BODY_MODELS } from "../src/core/bodies/models.ts";

/**
 * The most a body's step may allocate, KiB, by fixture: the highest of five readings when it was
 * last set, and a quarter; `mind` is every game mind's, the highest of them. A change that goes
 * over it takes its allocation out of the step or, where the allocation is the feature's, raises
 * the ceiling and says why in its commit.
 */
const CEILING = { standing: 124, mind: 3091, down: 82, fall: 238 };

/** What a fighter's right hand may hold in a mind's bout, the first its body and mind take: the left is empty. */
const HELDS = Object.freeze(["sword", "empty", "club"]);

/**
 * **Every mind** (`MINDS`), each with the first body it fits and the
 * first of `HELDS` it fights with there: the bouts each mind's steady state is read in.
 */
const FOUGHT = Object.keys(MINDS).flatMap((id) => {
  for (const model of BODY_MODELS) for (const held of HELDS) if (controlsFor(model, { left: "empty", right: held }).includes(id)) return [{ id, model, held }];
  return [];
});

/** How many readings run at once: a run's lanes. */
const LANES = defaultLanes();

/** The readings waiting for a lane, each a function that starts it. */
const waiting = [];

/** How many readings are running. */
let running = 0;

/** Starts the waiting readings while a lane is free. */
function startWaiting() {
  while (running < LANES && waiting.length > 0) {
    running++;
    waiting.shift()();
  }
}

/**
 * The reading of `fixture` with `args` (`stepAllocation`), run when a lane is free. A failure is its
 * test's to report when it awaits it, not an unhandled one before.
 */
function queued(fixture, ...args) {
  const reading = new Promise((resolve, reject) => {
    waiting.push(() => stepAllocation(fixture, ...args).then(resolve, reject).finally(() => {
      running--;
      startWaiting();
    }));
  });
  reading.catch(() => {});
  startWaiting();
  return reading;
}

/** Each fixture's reading, KiB a body a step; `minds` is `FOUGHT`' in their order. */
const READING = {
  standing: queued("standing"),
  array: queued("standing-array"),
  down: queued("down"),
  fall: queued("fall"),
  minds: Promise.all(FOUGHT.map(({ id, model, held }) => queued("mind", id, model, held))),
};
READING.minds.catch(() => {});

/**
 * Two skeletons standing under the command layers: the control path every body runs. It grew from
 * 106 to 126 KiB a body a step unseen, most of it the arbiter's per-step iterators and a closure
 * per muscle channel.
 */
test("a_standing_body_s_step_allocates_no_more_than_its_ceiling", async () => {
  const kib = await READING.standing;
  assert.ok(kib <= CEILING.standing, `${kib.toFixed(0)} KiB a body a step, over ${CEILING.standing}`);
});

/**
 * Each game mind's bout, under one ceiling. Reproduces the report copy that read every key of the
 * kit and the gaits each step (798 KiB on `9acd8a3e`).
 */
test("every_game_mind_s_step_allocates_no_more_than_the_ceiling", async () => {
  assert.ok(FOUGHT.length > 0, "the fixture found a mind with a body to fight in");
  const readings = await READING.minds;
  const over = FOUGHT.map((mind, k) => ({ ...mind, kib: readings[k] })).filter(({ kib }) => !(kib <= CEILING.mind));
  assert.deepEqual(over.map(({ id, model, held, kib }) => `${id} on ${model} holding ${held}: ${kib.toFixed(0)} KiB a body a step`), [],
    `over the ceiling of ${CEILING.mind}`);
});

/**
 * The Warrior lying under its ground reader: every fixed support read each step, a path the
 * standing and bout fixtures do not reach.
 */
test("a_down_body_s_step_allocates_no_more_than_its_ceiling", async () => {
  const kib = await READING.down;
  assert.ok(kib <= CEILING.down, `${kib.toFixed(0)} KiB a body a step, over ${CEILING.down}`);
});

/**
 * A stand-up target fall under the stand's verification, which the evaluation and the Lab run
 * every step. Wait for the actual takeover when the bed needs another shove. Reproduces the
 * deep-frozen observation built each step to read three numbers (674 KiB on `9acd8a3e`).
 */
test("a_rising_body_s_step_allocates_no_more_than_its_ceiling", async () => {
  const kib = await READING.fall;
  assert.ok(kib <= CEILING.fall, `${kib.toFixed(0)} KiB a body a step, over ${CEILING.fall}`);
});

/**
 * The positive control: a 4096-element array made each step must read at least half its size, so a
 * meter that reads nothing cannot pass the ceilings.
 */
test("the_meter_sees_an_array_made_in_a_step", async () => {
  const plain = await READING.standing, more = await READING.array;
  // The two bodies share the array's 32 KiB a step: 16 a body, read to within about 2 by the
  // profiler's sampling, so half of it is the least the meter may see.
  assert.ok(more - plain >= 8, `${(more - plain).toFixed(1)} KiB a body a step more`);
});
