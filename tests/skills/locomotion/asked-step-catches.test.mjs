import "../../harness/preload-data.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { nudged } from "../../../hub/nudged.mjs";
import { CONTEXT } from "../../../src/app/node/context.ts";
import { characterSkills } from "../../../src/core/bodies/models.ts";
import { DEFAULT_ENGINE } from "../../../src/core/physics/engines.ts";
import { loneWorld } from "../../../src/evaluation/lone.ts";

/** Whether the man on `variation`, stopped after a walk ahead and setting his feet back to his stance, falls to a shove at `angle` then. */
async function falls(variation, angle) {
  const orders = { move: null, face: { x: 0, z: 1 }, pace: 1 };
  const built = await loneWorld(CONTEXT).build({
    kind: "lone",
    engine: DEFAULT_ENGINE,
    lone: {
      floorSize: 40,
      model: "man",
      skills: characterSkills("man", [`balance/${variation}`, "walk/turning"]),
      mind: CONTEXT.catalog.minds["option-tuned"].config,
      script: [{ at: 0, orders }],
    },
  });
  assert.equal(built.refused, undefined);
  const { world, body: stood } = built;
  const step = (seconds) => {
    for (let i = 0; i < seconds * world.hz && !stood.body.down; i++) world.step(1);
  };
  const underway = () => stood.minded.state.mind.layers.motor.balance.step.underway;
  step(1.5);
  orders.move = { kind: "direct", direction: { x: 0, z: 1 } };
  step(0.9);
  orders.move = null;
  for (let i = 0; i < 2 * world.hz && !(underway().phase === "swing" && underway().whose === "asked"); i++) world.step(1);
  assert.equal(underway().whose, "asked", "the case: he steps back to his stance");
  step(0.05);
  nudged(stood.body.built ?? stood.built, { speed: 1.2, angle });
  step(2);
  const { down } = stood.body;
  built.dispose();
  return down;
}

/**
 * A step he was asked, his stance's after a stop, landed where it was asked whatever the body did: shoved with that foot in the air he
 * went over with no step taken to catch him. No other test shoves him in a step that is not a walk's.
 */
test("shoved as he sets his feet, he catches himself", async () => {
  let before = 0, after = 0;
  for (let k = 0; k < 6; k++) {
    before += await falls("catching", k * Math.PI / 3);
    after += await falls("righting", k * Math.PI / 3);
  }
  assert.ok(before >= 3, `the case: he falls ${before} times of 6`);
  assert.ok(after <= 1, `he falls ${after} times of 6, for ${before}`);
});
