import "../../harness/preload-data.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { CONTEXT } from "../../../src/app/node/context.ts";
import { characterSkills } from "../../../src/core/bodies/models.ts";
import { DEFAULT_ENGINE } from "../../../src/core/physics/engines.ts";
import { loneWorld } from "../../../src/evaluation/lone.ts";

/** How far the Warrior has gone to `side` (1 his right, -1 his left), m, on balance `variation`, 1.1 s after he is asked there from a stand. */
async function started(variation, side) {
  const face = { x: 0, z: 1 };
  const built = await loneWorld(CONTEXT).build({ kind: "lone", engine: DEFAULT_ENGINE, lone: {
    floorSize: 400,
    model: "man",
    skills: characterSkills("man", [`balance/${variation}`]),
    mind: CONTEXT.catalog.minds["option-tuned"].config,
    script: [
      { at: 0, orders: { move: null, face } },
      { at: 2, orders: { move: { kind: "direct", direction: { x: side, z: 0 } }, face, pace: 1.5 } },
    ],
  } });
  assert.equal(built.refused, undefined);
  const { world, body: { body } } = built;
  try {
    const x = () => body.commanded.view.legs.centre.x;
    world.step(2 * world.hz);
    const from = x();
    world.step(Math.round(1.1 * world.hz));
    assert.ok(!body.down);
    return (x() - from) * side;
  } finally { built.dispose(); }
}

/**
 * Asked aside from a stand, he shifted his weight away from where he was going to lift the foot on that side, and his pace came up at the
 * limit on a swerve's: for his first second he went nowhere, or back, and most of his walks between kicks last no longer.
 */
test("asked aside from a stand, he is on his way within a step", async () => {
  for (const side of [1, -1]) {
    const slow = await started("halting", side), quick = await started("starting", side);
    assert.ok(slow < .1, `the case: he has gone ${slow} m`);
    assert.ok(quick > .2, `he has gone ${quick} m`);
  }
});
