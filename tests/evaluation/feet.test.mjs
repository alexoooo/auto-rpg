import test from "node:test";
import assert from "node:assert/strict";
import { modelSpec } from "../../src/core/bodies/models.ts";
import { FAST, feetBrief, FeetReader } from "../../src/evaluation/feet.ts";
import { coreStand } from "../harness/core-stand.mjs";

/** The seconds of step `k` of the made play. */
const at = (k) => k / 100;

/**
 * The feet of a made run read by a `FeetReader`: the man built in the air with his left knee bent
 * `bent` rad, his centre going `speed` m/s along z and sinking 0.5, a walk ordered that way. Both
 * soles stand at 0.05 m; the right lifts, the left leaves the ground after step 2, the right comes
 * down 4 m/s and on 2 m/s to land at step 6, and the left comes down 2 m/s to land beside it at step 9.
 */
async function madeRun(speed, bent) {
  const stand = await coreStand(modelSpec("man"), { gravity: false, ground: false, joints: { "knee.left": [bent] } });
  try {
    const sole = (y, z, touching) => ({ middle: { x: 0, y, z }, touching, asked: { force: { y: 0 } } });
    const steps = [
      [sole(0.05, 0, true), sole(0.05, 0, true)],
      [sole(0.05, 0, true), sole(0.3, 0, false)],
      [sole(0.05, 0, true), sole(0.3, 0, false)],
      [sole(0.1, 0, false), sole(0.25, 0, false)],
      [sole(0.1, 0, false), sole(0.2, 0.1, false)],
      [sole(0.1, 0, false), sole(0.16, 0.12, false)],
      [sole(0.1, 0, false), sole(0.05, 0.13, true)],
      [sole(0.09, 0, false), sole(0.05, 0.13, true)],
      [sole(0.07, 0, false), sole(0.05, 0.13, true)],
      [sole(0.05, 0, true), sole(0.05, 0.13, true)],
    ];
    const reader = new FeetReader();
    steps.forEach(([left, right], k) => reader.take(at(k), {
      body: stand.built, rotation: { x: 0, y: 0, z: 0, w: 1 }, goal: null, ordered: [0, speed], down: false, doing: null,
      balance: { centre: { x: 0, y: 0.9, z: 0 }, velocity: { x: 0, y: -0.5, z: speed }, facing: 0, phase: "stand", own: null,
        recoveries: 0, unheld: null, whose: null, ends: { "foot.left": left, "foot.right": right } },
    }));
    return reader.read();
  } finally {
    stand.dispose();
  }
}

// The run's straight-knee landings were read only from traces by hand (`archive/run-trials/walk/knee.py`), so no drill trial said them; a drill plays a whole run, where no landing's knee, flight or sole speed is known beforehand, and this play's are.
test("a landing at a run reads its knee, its sole's takeoff height and speed, the centre and the flight", async () => {
  const spec = modelSpec("man");
  const bind = spec.joints.find((joint) => joint.name === "knee.right").dofs[0].bind.value;
  const degrees = (rad) => Math.round(rad * 18000 / Math.PI) / 100;
  const [straight, bent] = [degrees(bind), degrees(bind + 1)];
  assert.ok(straight < 30 && bent >= 30, `the fixture's knees: ${straight} lands straight and ${bent} does not`);
  const read = await madeRun(3, 1);
  assert.deepEqual(read.fast, [
    [0.06, "foot.right", straight, 0.2, 4, 2, 0.9, 0.5, 0.04],
    [0.09, "foot.left", bent, null, 2, 0, 0.9, 0.5, 0],
  ]);
  const { fastLandings, landKnee, landKneeLow, landStraight, takeoffHeight, landDown, landSlide, landCentre, landSink, flight } = feetBrief(read);
  assert.deepEqual({ fastLandings, landKnee, landKneeLow, landStraight, takeoffHeight, landDown, landSlide, landCentre, landSink, flight }, {
    fastLandings: 2, landKnee: Math.round((straight + bent) * 5) / 10, landKneeLow: straight, landStraight: 0.5, takeoffHeight: 0.2,
    landDown: 3, landSlide: 1, landCentre: 0.9, landSink: 0.5, flight: 0.02,
  });
});

// A walk's landings counted among a run's would move every reading of them (a walk lands on a straighter knee with no flight); the same made play a little slower than `FAST` shows whether they are left out, which a drill's whole run cannot.
test("a landing slower than a run is no landing at a run, and a play with none reads each null", async () => {
  const read = await madeRun(FAST - 0.1, 1);
  assert.equal(read.landings[0], 2, "the fixture's two landings");
  assert.deepEqual(read.fast, []);
  const { fastLandings, landKnee, landKneeLow, landStraight, takeoffHeight, landDown, landSlide, landCentre, landSink, flight } = feetBrief(read);
  assert.deepEqual({ fastLandings, landKnee, landKneeLow, landStraight, takeoffHeight, landDown, landSlide, landCentre, landSink, flight }, {
    fastLandings: 0, landKnee: null, landKneeLow: null, landStraight: null, takeoffHeight: null, landDown: null, landSlide: null,
    landCentre: null, landSink: null, flight: null,
  });
});
