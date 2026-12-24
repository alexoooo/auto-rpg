import test from "node:test";
import assert from "node:assert/strict";
import { modelSpec } from "../../src/core/bodies/models.ts";
import { embody } from "../../src/minds/seat/embodiment.ts";
import { createScriptedMind } from "../../src/minds/scripted-mind.ts";
import { SERVO_SECONDS } from "../../src/control/body.ts";
import { bearerOf } from "../../src/control/balance/step.ts";
import { stockMotor } from "../../src/app/registration/stock-motor.ts";
import { coreStand } from "../harness/core-stand.mjs";

/**
 * Detect overlapping effector and point goals admitted because a bearing end identifier was
 * treated as a side and prefixed again. A capability drill can succeed without two controllers
 * claiming the same segment.
 */
test("balance's named bearing end excludes another controller of its segment", async () => {
  const spec = modelSpec("man");
  const end = spec.ends.find(end => end.kind === "foot" && spec.effectors.some(e => e.segment === end.segment));
  assert.ok(end, "the fixture needs balance end that is also a controllable effector");
  const point = spec.effectors.find(e => e.segment === end.segment).point;
  for (const owns of ["effectors", "points"]) {
    const stand = await coreStand(spec);
    const embodied = embody(stand.built, stand.world,
      own => createScriptedMind(own, { servoSeconds: SERVO_SECONDS, motor: stockMotor() }, stand.world));
    try {
      const body = embodied.made.mind.body;
      let carried = 0;
      embodied.made.mind.drive(() => { carried++; return { posture: {}, pushes: [],
        balance: { feet: [end.name], centre: null, height: body.view.standing, heading: 0 },
        ...(owns === "effectors"
          ? { effectors: { [end.segment]: { kind: "point", places: [{ point, position: [0, 0, 0] }], seconds: 1, path: 0 } } }
          : { points: [{ segment: end.segment, point, accel: [0, 0, 0] }] }),
      }; });
      let failed = null;
      try { stand.step(3); } catch (error) { failed = { name: error.name, message: error.message }; }
      assert.ok(carried > 0, "the fixture needs its overlapping command delivered");
      assert.deepEqual(failed, { name: "Error", message: `two controllers own ${end.segment}` }, owns);
    } finally { embodied.dispose(); stand.dispose(); }
  }
});

/**
 * A stance on one named foot (the back step's, the low kick's) whose catch swung that same foot left
 * no foot to bear: the balance asked nothing, the swing's clock stood at nought and the body dropped
 * between two soles on the ground. Four of the back step's five falls went so. A drill counts such a
 * fall as any other.
 */
test("a catch that swings the foot its goal stands on is borne by the other foot", () => {
  const s = { names: ["foot.left", "foot.right"] };
  const swinging = foot => ({ phase: "swing", flown: false, swing: { foot } });
  assert.deepEqual(bearerOf(s, { feet: ["foot.right"] }, swinging("foot.right")), ["foot.left"]);
  assert.deepEqual(bearerOf(s, { feet: ["foot.right"] }, swinging("foot.left")), ["foot.right"]);
  assert.deepEqual(bearerOf(s, { feet: ["foot.left", "foot.right"] }, swinging("foot.left")), ["foot.right"]);
});
