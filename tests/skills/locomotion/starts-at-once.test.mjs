import "../../harness/preload-data.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { CONTEXT } from "../../../src/app/node/context.ts";
import { characterSkills } from "../../../src/core/bodies/models.ts";
import { DEFAULT_ENGINE } from "../../../src/core/physics/engines.ts";
import { loneWorld } from "../../../src/evaluation/lone.ts";

/** How far the Warrior has gone the way `x`, `z` (his right, ahead), m, on balance `variation`, 1.1 s after he is asked there from a stand. */
async function started(variation, x, z) {
  const face = { x: 0, z: 1 };
  const built = await loneWorld(CONTEXT).build({ kind: "lone", engine: DEFAULT_ENGINE, lone: {
    floorSize: 400,
    model: "man",
    skills: characterSkills("man", [`balance/${variation}`]),
    mind: CONTEXT.catalog.minds["option-tuned"].config,
    script: [
      { at: 0, orders: { move: null, face } },
      { at: 2, orders: { move: { kind: "direct", direction: { x, z } }, face, pace: 1.5 } },
    ],
  } });
  assert.equal(built.refused, undefined);
  const { world, body: { body } } = built;
  try {
    const gone = () => {
      const { centre } = body.commanded.view.legs;
      return centre.x * x + centre.z * z;
    };
    world.step(2 * world.hz);
    const from = gone();
    world.step(Math.round(1.1 * world.hz));
    assert.ok(!body.down);
    return gone() - from;
  } finally { built.dispose(); }
}

/**
 * Asked aside from a stand, he shifted his weight away from where he was going to lift the foot on that side, and his pace came up at the
 * limit on a swerve's: for his first second he went nowhere, or back, and most of his walks between kicks last no longer.
 */
test("asked aside from a stand, he is on his way within a step", async () => {
  for (const side of [1, -1]) {
    const slow = await started("halting", side, 0), quick = await started("starting", side, 0);
    assert.ok(slow < .1, `the case: he has gone ${slow} m`);
    assert.ok(quick > .13, `he has gone ${quick} m`);
  }
});

/**
 * Asked ahead or back from his guard he starts with the foot behind, the other standing ahead of him. That foot ahead was read as one he
 * would fall back off, so he shifted onto it, set the first foot down beside it and slipped on the second: .35 m gone ahead, .16 back.
 */
test("asked ahead or back from his guard, he pushes off both feet and his first step goes past the other", async () => {
  for (const [way, least] of [[1, .4], [-1, .3]]) {
    const gone = await started("starting", 0, way);
    assert.ok(gone > least, `he has gone ${gone} m`);
  }
});

/**
 * Asked aside or back, his pace came up at .75 m/s² where ahead it came up at 2, though from a stand nothing carries him another way:
 * in his first second he went .18 m aside for .37 ahead.
 */
test("from a stand his pace comes up as fast aside as it does ahead", async () => {
  for (const side of [1, -1]) {
    const slow = await started("easing", side, 0), quick = await started("quickening", side, 0);
    assert.ok(quick > slow + .1, `he has gone ${quick} m, and ${slow} before`);
  }
});
