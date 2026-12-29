import "../../harness/preload-data.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { CONTEXT } from "../../../src/app/node/context.ts";
import { characterSkills } from "../../../src/core/bodies/models.ts";
import { DEFAULT_ENGINE } from "../../../src/core/physics/engines.ts";
import { loneWorld } from "../../../src/evaluation/lone.ts";
import { nudged } from "../../../hub/nudged.mjs";

/** Whether the Warrior falls on balance `variation`, walking to his right and shoved on 1 m/s that way `late` s into a step, `aside` rad off it. */
async function falls(variation, late, aside) {
  const face = { x: 0, z: 1 };
  const built = await loneWorld(CONTEXT).build({ kind: "lone", engine: DEFAULT_ENGINE, lone: {
    floorSize: 400,
    model: "man",
    skills: characterSkills("man", [`balance/${variation}`]),
    mind: CONTEXT.catalog.minds["option-tuned"].config,
    script: [
      { at: 0, orders: { move: null, face } },
      { at: 1, orders: { move: { kind: "direct", direction: { x: 1, z: 0 } }, face, pace: 1.2 } },
    ],
  } });
  assert.equal(built.refused, undefined);
  const { world, body: { body, minded } } = built;
  try {
    const stepping = () => minded.state.mind.layers.motor.balance.step.underway;
    const lifts = () => stepping().phase === "swing" && stepping().lifted && stepping().time < .03;
    world.step(3 * world.hz);
    for (let i = 0; i < 2 * world.hz && !lifts(); i++) world.step(1);
    assert.ok(lifts(), "he takes a step");
    world.step(Math.round(late * world.hz));
    nudged(built.body.built, { speed: 1, angle: aside });
    for (let i = 0; i < 2 * world.hz && !body.down; i++) world.step(1);
    return body.down;
  } finally { built.dispose(); }
}

/**
 * Shoved on the way he walks with a foot in the air, he kept the step where the walk had it. His body went past the landing, the leg was
 * straight before it got there, the foot came down late and he fell over it: every one of these shoves felled him.
 */
test("shoved on past the step he is taking, he puts the foot down and stays up", async () => {
  for (const aside of [-.3, 0, .3]) {
    assert.ok(await falls("quickening", .09, aside), `the case: shoved ${aside} rad off his way he falls`);
    assert.ok(!await falls("bracing", .09, aside), `shoved ${aside} rad off his way he stays up`);
  }
});
