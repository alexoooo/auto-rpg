/** Per-body allocations on the command, decision and recovery paths. */
import test, { describe } from "node:test";
import assert from "node:assert/strict";
import { allocatedIn, stepAllocation } from "./harness/garbage.mjs";
import { defaultLanes } from "../scripts/lanes.mjs";

/** KiB per body per step, the highest of five readings plus a quarter. */
const CEILING = { standing: 124, mind: 1956, fall: 238 };

/** Each reading runs in its own process so one fixture cannot warm up the next one. */
async function check(fixture, ...args) {
  const kib = await stepAllocation(fixture, ...args);
  assert.ok(kib > 0 && kib <= CEILING[fixture],
    `${fixture}: ${kib.toFixed(0)} KiB per body per step, ceiling ${CEILING[fixture]}`);
}

describe("step allocations", { concurrency: defaultLanes() }, () => {
  /**
   * The Option Mind's report copied the whole kit and gaits every step on 9acd8a3e.
   * Its presets share that publisher. Measure it once in the Warrior mirror.
   */
  test("Option Mind reporting", () => check("mind", "option-standard", "man", "sword"));

  /**
   * The standing skeletons went from 106 to 126 KiB per body per step, mostly the
   * arbiter's iterators and a closure per muscle channel.
   */
  test("standing under the command layers", () => check("standing"));

  /**
   * Stand verification built a deep-frozen observation each step to read three numbers
   * (674 KiB on 9acd8a3e). The standing and fighting fixtures miss this path.
   */
  test("verifying a Skeleton's rise after a fall", () => check("fall"));
});

/** A broken meter would pass every ceiling. Check it sees the bytes of a known allocation. */
test("the heap sampler sees at least half the storage of the arrays it measures", async () => {
  const arrays = [];
  const { bytes } = await allocatedIn(() => {
    for (let i = 0; i < 128; i++) arrays.push(new Array(4096));
  });
  assert.ok(bytes >= arrays.length * 4096 * 4, `only ${bytes} bytes measured`);
});
