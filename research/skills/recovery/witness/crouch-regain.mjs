import { footOn } from "../../../../src/control/support.ts";
/**
 * **Stand up's regain from a crouch** (`regaining`, `src/skills/recovery/regain/regain/regain.ts`): the body
 * placed in the Warrior's stored `squat` (its angles put on each body, seeds 1 up, refused draws
 * skipped), held by the stance as the regain holds it (its own motor, `legs.resume`, the
 * stance's goal), handed back once `standReady` holds 0.1 s, the host's stance after; timed to
 * verified standing (`STAND_CHECK`). Node stand, core world, Rapier, 120 Hz, calm, no assist.
 *
 * The regain is `research/skills/recovery/witness/climb.mjs`'s; a variant changes it:
 *
 * - `ease`: the posture eased from the crouch's angles to the guard's over `ease` s (smoothstep);
 * - `servo`, `tuning`: the regain's motor's servo time constant and stance settings (`StanceTuning`);
 * - `ahead`: `{ d, T }`, the centre of mass asked `d` m ahead of the feet's middle for `T` s;
 * - `fold`: `{ T, pitch, response, lumbar, thoracic }`, the stance's supported root pose
 *   (`StanceGoal.pose`) on the combat fold's schedule (`COMBAT_FOLD`), from the crouch's depth to
 *   none over `T` s;
 * - `lift`: `{ T, pitch, response }`, the supported root pose with every other joint held at the
 *   crouch's angles, the pelvis from `pitch` to upright and the height from the crouch's to the
 *   stance's over `T` s;
 * - `climb`: `{ T, kh, ka }`, no stance: every joint from the crouch's angle to the guard's over `T`
 *   s (minimum jerk), the hips' flexion and the ankles' dorsiflexion less `kh`, `ka` times the
 *   centre of mass's lead over the feet's middle (and 0.1 s of its velocity), then the stance.
 * - `ramp`: `{ T, delay, d, lean, reach, Tp }`, the climb: for `delay` s the height held, the centre of
 *   mass asked `d` m ahead of the feet's middle and the trunk's flexion and the shoulders' raised by
 *   `lean` and `reach` rad, then the height to standing over `T` s (minimum jerk) as they are let
 *   go, the posture from the crouch's angles to the guard's over `Tp` s; with `tuning.ankleSpare`
 *   null the ankles' floor does not lift the plan;
 * - `keep`: s the regain holds the body past ready before it hands it back;
 * - `path`: `{ T, s, d, lean, reach, Tp, gate, slow, below, flat, stay, top, keepPitch }`, the planned
 *   climb: the centre of mass on a quintic from where it is, at its speed, to `top` (standing) over
 *   the feet's middle (`d` ahead) at rest over `T` s, the pelvis from its pitch to upright, the
 *   posture to the guard's over `Tp` s with `lean` and `reach` on the way, the feet planted
 *   (`StanceGoal.pose`, followed at `s` s); with `gate`, begun once both soles are flat and
 *   touching, the centre of mass over them, slower than `slow` and lower than `below` of standing;
 *   `stay` and `keepPitch` hold the centre of mass's place and the pelvis's pitch where they are.
 *
 *   node research/skills/recovery/witness/crouch-regain.mjs [--model man] [--held empty] [--variant '{"ease":0.5}'] [--seeds 8] [--trace <seed>]
 *   node research/skills/recovery/witness/crouch-regain.mjs --search [--generations 40]
 *
 * `--search` is CMA-ES (`research/cma.mjs`) over `ease`, `servo` and the stance's time constants,
 * track and ankle spare, scored by the mean time to verified over the seeds, a body not verified
 * within 5 s counted at 6.
 */
import { isMainThread, parentPort, workerData } from "node:worker_threads";
import { parseArgs } from "node:util";
import "../../../../tests/harness/preload-data.mjs";
import poses from "../../../../assets/research/posture-holds.json" with { type: "json" };
import { stockBody } from "../../../../src/app/stock-body.ts";
import { pendingControl } from "../../../minds/pending-control.mjs";
import { plainHandle } from "../../../../src/minds/mind.ts";
import { buildBody } from "../../../../src/core/bodies/build/build-body.ts";
import { loadEngine } from "../../../../src/core/physics/engines.ts";
import { humanoidSpec } from "../../../../src/core/bodies/human/spec.ts";
import { modelSpec } from "../../../../src/core/bodies/models.ts";
import { armedWith } from "../../../../src/core/bodies/items/carried.ts";
import { guardPosture } from "../../../../src/skills/guard/shared/guard.ts";
import { createWorld } from "../../../../src/core/world/world.ts";
import { recoveryMeasurement } from "../../../../src/game/lab/recovery-measurement.ts";
import { observeBody } from "../../../../src/control/observation.ts";
import { clockSenses } from "../../../../src/core/world/senses.ts";
import { groundPlacement } from "../../../../src/game/lab/ground-starts.ts";
import { STAND_CHECK } from "../../../../src/game/lab/ground-mode.ts";
import { crouchRegain, traceRow } from "./climb.mjs";
import { defaultLanes } from "../../../../scripts/lanes.mjs";

/** The cap, and a failure's score, s. */
const CAP = 5, FAIL = 6;

const bodySpec = (model, held) => armedWith(modelSpec(model), "right", held);

/** The Warrior's stored squat put on `spec` at `seed`, or why it is refused. */
export function placement(spec, seed) {
  const reference = humanoidSpec("man"), source = poses.find(p => p.model === "man" && p.id === "squat");
  const angles = Object.fromEntries(reference.joints.flatMap(j => j.dofs.map((d, k) => [`${j.name} ${d.positive}`, source.placement.joints[j.name][k] + d.bind.value])));
  const waypoint = { ...source.placement, joints: Object.fromEntries(spec.joints.map(j => [j.name, j.dofs.map(d => (angles[`${j.name} ${d.positive}`] ?? 0) - d.bind.value)])) };
  return groundPlacement(spec, { seed, ground: { start: "placed", posture: "squat", degrees: null, impulse: null, foe: 0, gusts: false } }, waypoint);
}

/** The first `count` seeds from 1 whose placement is accepted. */
export function acceptedSeeds(spec, count) {
  const seeds = [];
  for (let seed = 1; seeds.length < count && seed < 100; seed++) if (!("refused" in placement(spec, seed))) seeds.push(seed);
  return seeds;
}

/** One regain from the squat at `seed`: when the body is first at 95 % of standing height, handed back and verified, s. */
export async function regain({ model = "man", held = "empty", seed, variant = {}, trace = false }) {
  const spec = bodySpec(model, held), placed = placement(spec, seed);
  if ("refused" in placed) return { seed, refused: placed.refused };
  const world = createWorld(await loadEngine());
  world.physics.addFixedBox([0, -.5, 0], [40, 1, 40]);
  const built = buildBody(spec, world, placed);
  let control = null;
  const body = stockBody(built, world, { servoSeconds: .1 }, [(own, view) => {
    const regaining = crouchRegain(own, view, variant);
    const pending = pendingControl(own.muscles.channels.length);
    control = regaining.control;
    return plainHandle("crouch regain", {
      state: { regain: regaining.state, pending: pending.state }, wants: () => control.on, begin() {}, end() {}, act: pending.act, interrupt: pending.interrupt,
      think() { pending.think(); regaining.step(pending.control, own.dt); },
    });
  }]);
  body.mind.drive(view => ({ posture: guardPosture(spec), pushes: [], stance: { feet: [footOn(spec, "left"), footOn(spec, "right")], centre: null, height: view.standing - .03, heading: 0 } }));
  const measure = recoveryMeasurement(built, observeBody(built, body.muscles, world, clockSenses(world), { contactPatches: true }));
  const rows = [];
  let quiet = 0, verified = null, fell = false, climbed = null;
  try {
    while (world.time < CAP && (verified === null || world.time - verified < 1)) {
      world.step();
      const m = measure(), o = m.observation, height = o.centre[1] / body.commanded.view.standing;
      if (verified === null) { quiet = m.ready ? quiet + world.dt : 0; if (quiet + 1e-9 >= STAND_CHECK.quiet) verified = world.time; }
      else if (o.down) fell = true;
      if (climbed === null && height >= .95) climbed = world.time;
      if (trace && Math.round(world.time / world.dt) % 6 === 0) {
        rows.push(traceRow(m, body, control, world));
      }
    }
  } finally { world.dispose(); }
  return { seed, climbed, handBack: control.handBack, verified: fell ? null : verified, fell, ...(trace ? { rows } : {}) };
}

const SEARCH = { lg: (u, lo, hi) => Math.exp(Math.log(lo) + Math.min(1, Math.max(0, u)) * Math.log(hi / lo)), ul: (v, lo, hi) => Math.log(v / lo) / Math.log(hi / lo) };
/** A search point's variant: the stance's time constants, track and ankle spare, the servo's constant and the posture's ease. */
const decode = u => ({ ...(u[4] >= .02 ? { ease: Math.min(1, u[4]) } : {}), servo: SEARCH.lg(u[5], .04, .3),
  tuning: { seconds: { across: SEARCH.lg(u[0], .1, .8), height: SEARCH.lg(u[1], .06, .6), turn: SEARCH.lg(u[2], .06, .6), swing: .04 },
    track: SEARCH.lg(u[3], .08, .5), ankleSpare: SEARCH.lg(u[6], .005, .3) } });
/** The game's settings, the posture eased over 0.5 s. */
const START = [SEARCH.ul(.3, .1, .8), SEARCH.ul(.15, .06, .6), SEARCH.ul(.15, .06, .6), SEARCH.ul(.2, .08, .5), .5, SEARCH.ul(.1, .04, .3), SEARCH.ul(.01, .005, .3)];

if (!isMainThread && workerData.harness === "crouch-regain") {
  parentPort.on("message", async ({ id, x }) => {
    try { const r = await regain({ model: workerData.model, held: workerData.held, seed: x.seed, variant: decode(x.u) }); parentPort.postMessage({ id, r: { t: r.verified ?? FAIL } }); }
    catch (error) { parentPort.postMessage({ id, r: { t: FAIL, error: String(error?.stack ?? error) } }); }
  });
} else if (process.argv[1]?.endsWith("crouch-regain.mjs")) {
  const { values } = parseArgs({ options: { model: { type: "string" }, held: { type: "string" }, variant: { type: "string" }, seeds: { type: "string" },
    trace: { type: "string" }, search: { type: "boolean" }, generations: { type: "string" }, workers: { type: "string" } } });
  const model = values.model ?? "man", held = values.held ?? "empty", variant = JSON.parse(values.variant ?? "{}");
  const seeds = acceptedSeeds(bodySpec(model, held), Number(values.seeds ?? 8));
  const fmt = v => v === null ? "-" : v.toFixed(2);
  if (values.trace) {
    const r = await regain({ model, held, seed: Number(values.trace), variant, trace: true });
    console.table(r.rows);
    console.log(`at 95 % ${fmt(r.climbed)} s, handed back ${fmt(r.handBack)} s, verified ${fmt(r.verified)} s${r.fell ? ", fell" : ""}`);
  } else if (values.search) {
    const { cmaSearch, workerPool } = await import("../../../cma.mjs");
    const pool = workerPool(new URL(import.meta.url), { harness: "crouch-regain", model, held }, Number(values.workers ?? defaultLanes()));
    let result;
    try {
    result = await cmaSearch({ look: { body: model, variation: "regain/regain" }, n: START.length, start: START, sigma: .15, lambda: 12, generations: Number(values.generations ?? 40), seed: 7,
      score: async u => { const ts = await Promise.all(seeds.map(seed => pool.evaluate({ u, seed }).then(r => { if (r.error) throw new Error(r.error); return r.t; }))); return { score: -ts.reduce((a, b) => a + b, 0) / ts.length, ts }; },
      onGeneration: (entry, search) => console.log(`g${entry.g} mean ${(-entry.best).toFixed(2)} s, best so far ${(-search.best.score).toFixed(2)} s`) });
    } finally { await pool.terminate(); }
    console.log(JSON.stringify(decode(result.best.u)), result.best.r.ts.map(fmt).join(" "));
  } else {
    const rows = [];
    for (const seed of seeds) rows.push(await regain({ model, held, seed, variant }));
    const stood = rows.filter(r => r.verified !== null).map(r => r.verified).sort((a, b) => a - b), m = stood.length;
    const median = m ? (stood[(m - 1) >> 1] + stood[m >> 1]) / 2 : null;
    console.log(`${model} ${held} ${JSON.stringify(variant)}: stood ${m} of ${rows.length}, median ${fmt(median)} s; ${rows.map(r => `${r.seed}: ${fmt(r.verified)}`).join(", ")}`);
  }
}
