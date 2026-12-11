/**
 * A tendon in series with a freedom's muscles (`MuscleSpec.tendonPositive`, `tendonNegative`;
 * `src/core/bodies/muscle/driver.ts`). Node stand, 120 Hz, no gravity: a rod on a pinned post, its
 * muscles pressing through a tendon against a steady load as strong as they are; then the load goes
 * and their drive stops. The tendon's recoil turns the rod as the series model says -- the rod
 * turned by the tendon's pull, k (fibres' angle - joint's angle) while stretched, and the fibres
 * moving at the speed at which activation x peak x force-velocity equals that pull, the activation
 * falling over the muscle's deactivation time -- integrated here finely.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import { forceVelocityFactor } from "../src/core/bodies/muscle/force-velocity.ts";
import { driveMuscles } from "../src/core/bodies/muscle/driver.ts";
import { frameOf } from "../src/core/bodies/spec/body.ts";
import { sourced } from "../src/core/quantity.ts";
import { coreStand } from "./harness/core-stand.mjs";

const q = (value, unit = "m") => sourced(value, unit, "de-leva-1996", "a stand-in leaf for the tendon tests");

/** A curve unlike any human's, so a test cannot pass on a remembered number. */
const CURVE = { unloadedSpeed: 12, curvature: 0.3, eccentricCeiling: 1.5, eccentricSlopeRatio: 3 };
const PEAK = 6, STIFFNESS = 20;
/** The muscle's deactivation time constant, s, as the driver takes it (Zajac 1989). */
const DEACTIVATION = 0.04;

/** A rod hung on a static post, a tendon of `STIFFNESS` on its freedom's `tendon` side. */
function rod(tendon, axis = [0.8, 0.6, 0]) {
  const speed = () => Object.fromEntries(Object.entries(CURVE).map(([k, v]) => [k, q(v, k === "unloadedSpeed" ? "rad/s" : "1")]));
  const segment = (name, proximal, distal, mass) => ({
    name, proximal: q(proximal), distal: q(distal), mass: q(mass, "kg"),
    centreOfMass: q(proximal.map((p, i) => (p + distal[i]) / 2)),
    inertia: q([0.02 * mass, 0.004 * mass, 0.03 * mass], "kg m2"),
    shape: { kind: "capsule", from: q(proximal), to: q(distal), radius: q(0.04) }, surface: { stiffness: q(1e5, "N/m") },
  });
  const spring = { stiffness: q(STIFFNESS, "N m/rad") };
  const dofs = [{
    positive: "p0", negative: "n0", axis: q(axis, "1"), min: q(-3, "rad"), max: q(3, "rad"),
    muscle: { peakPositive: q(PEAK, "N m"), peakNegative: q(PEAK, "N m"), speedPositive: speed(), speedNegative: speed(),
      ...(tendon === "positive" ? { tendonPositive: spring } : { tendonNegative: spring }) },
  }];
  return {
    model: "rod", mass: q(3, "kg"), stature: q(1.5),
    segments: [segment("post", [0, 1.5, 0], [0, 1, 0], 2), segment("rod", [0, 1, 0], [0.1, 0.55, 0.05], 1)],
    joints: [{ name: "pin", parent: "post", child: "rod", centre: q([0, 1, 0]), dofs }],
  };
}

/** The rod's moment of inertia about `axis` through the pin, from its spec: its own, turned, plus m d^2. */
function inertiaAboutPin(spec, axis) {
  const s = spec.segments[1], n = Math.hypot(...axis), u = axis.map((x) => x / n), frame = frameOf(s);
  const inFrame = [frame.x, frame.y, frame.z].map((e) => e[0] * u[0] + e[1] * u[1] + e[2] * u[2]);
  const own = s.inertia.value.reduce((sum, i, k) => sum + i * inFrame[k] ** 2, 0);
  const r = s.centreOfMass.value.map((c, i) => c - spec.joints[0].centre.value[i]);
  const across = [r[1] * u[2] - r[2] * u[1], r[2] * u[0] - r[0] * u[2], r[0] * u[1] - r[1] * u[0]];
  return own + s.mass.value * across.reduce((sum, v) => sum + v * v, 0);
}

/** The fibres' speed at which `activation` x peak x force-velocity gives `pull`, by halving. */
function fibreSpeedFor(pull, activation) {
  let lo = -1e3 * CURVE.unloadedSpeed, hi = CURVE.unloadedSpeed;
  if (pull >= activation * PEAK * CURVE.eccentricCeiling) return -Infinity;
  for (let k = 0; k < 80; k++) {
    const mid = (lo + hi) / 2;
    if (activation * PEAK * forceVelocityFactor(mid, CURVE) > pull) lo = mid; else hi = mid;
  }
  return lo;
}

/**
 * The series model integrated finely from its hold, in the sense the muscles pull: the rod held
 * still with the tendon stretched by the load, then at 0 the load gone and the activation falling
 * from `activation` over `DEACTIVATION`, the fibres kept from shortening where they are `held`
 * (their side not asked); the rod's speed at `times` after.
 */
function seriesModel(inertia, activation, times, held) {
  const h = 2e-5;
  let theta = 0, omega = 0, fibre = activation * PEAK / STIFFNESS, t = 0;
  const out = [];
  for (const at of times) {
    for (; t < at - h / 2; t += h) {
      const pull = STIFFNESS * Math.max(0, fibre - theta);
      const v = fibreSpeedFor(pull, activation * Math.exp(-t / DEACTIVATION));
      omega += h * pull / inertia;
      theta += h * omega;
      fibre = Number.isFinite(v) ? fibre + h * (held ? Math.min(0, v) : v) : theta;
    }
    out.push(omega);
  }
  return out;
}

/**
 * The rod pressed by its muscles at `activation` against a load as strong until `release` s, when
 * the load goes and the drive stops (`after`: the same sense unactivated, or the other side
 * asked); its speed in the sense the tendon pulls at `times` s.
 */
async function pressAndRelease(spec, axis, sense, activation, release, after, times) {
  const stand = await coreStand(spec, { gravity: false, ground: false, pinned: "post", hz: 120, actuation: "directional", delay: 1 });
  const dt = stand.world.dt;
  // The drive is read a step after it is written: it stops a step before the load goes.
  const driver = driveMuscles(stand.built, stand.world, (d) => {
    const held = stand.world.time < release - dt - 1e-9;
    d.activation[0] = held ? activation : 0;
    d.velocity[0] = held || after === "unactivated" ? sense * Infinity : -sense * Infinity;
  });
  try {
    const body = stand.built.segments.get("rod").body, unit = new Vector3(...axis).normalize();
    const load = activation * PEAK;
    stand.world.beforeStep(() => { if (stand.world.time < release - 1e-9) body.applyTorqueImpulse(unit.scale(-sense * load * dt)); });
    const out = [];
    let stepped = 0;
    for (const at of times) {
      stand.step(stand.seconds(at) - stepped);
      stepped = stand.seconds(at);
      out.push({ omega: sense * driver.speed(0), pull: sense * driver.pulled[0] });
    }
    return out;
  } finally { driver.dispose(); stand.dispose(); }
}

/**
 * The driver dropped a stretched tendon's pull the step its side's drive stopped, its stored work
 * lost: the run's Achilles, stretched 0.38 rad under 170 N m, read 0 the step its sole left (probe
 * af709160f9ef), and the rod here stayed still once let go. No drill reads a tendon's energy apart
 * from the rest of a body's motion. Read a step early, as the driver reads a joint a step late; the
 * rod's speed is the model's within 3 % over the recoil.
 */
test("a tendon stretched by its muscles gives its stretch back through the joint as their drive stops", async () => {
  const activation = 0.5, release = 1, dt = 1 / 120, after = [0.0167, 0.0333, 0.05, 0.075, 0.1];
  for (const [tendon, sense] of [["positive", 1], ["negative", -1]]) for (const stop of ["unactivated", "the other side asked"]) {
    const axis = [0.8, 0.6, 0], spec = rod(tendon, axis);
    const read = await pressAndRelease(spec, axis, sense, activation, release, stop, [release - 0.5, release, ...after.map((t) => release + t)]);
    const label = `a ${tendon} tendon, ${stop}`;
    assert.ok(Math.abs(read[1].omega) < 0.01 && Math.abs(read[1].pull - activation * PEAK) < 0.01, `${label}, held: ${JSON.stringify(read[1])}`);
    const model = seriesModel(inertiaAboutPin(spec, axis), activation, after.map((t) => t - dt), stop !== "unactivated");
    const speeds = read.slice(2).map((r) => r.omega);
    assert.ok(speeds.every((omega, k) => Math.abs(omega - model[k]) < 0.03 * model[k]), `${label}: speeds ${speeds}, the model's ${model}`);
  }
});
