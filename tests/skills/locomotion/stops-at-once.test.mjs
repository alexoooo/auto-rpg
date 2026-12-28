import "../../harness/preload-data.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { CONTEXT } from "../../../src/app/node/context.ts";
import { characterSkills } from "../../../src/core/bodies/models.ts";
import { DEFAULT_ENGINE } from "../../../src/core/physics/engines.ts";
import { loneWorld } from "../../../src/evaluation/lone.ts";

/** How far the Warrior goes on ahead, m, on balance `variation`, asked to stand `at` s into a walk at 1.5 m/s, and whether he falls. */
async function stopped(variation, at) {
  const ahead = { x: 0, z: 1 };
  const built = await loneWorld(CONTEXT).build({ kind: "lone", engine: DEFAULT_ENGINE, lone: {
    floorSize: 400,
    model: "man",
    skills: characterSkills("man", [`balance/${variation}`]),
    mind: CONTEXT.catalog.minds["option-tuned"].config,
    script: [
      { at: 1, orders: { move: { kind: "direct", direction: ahead }, face: ahead, pace: 1.5 } },
      { at, orders: { move: null, face: ahead } },
    ],
  } });
  assert.equal(built.refused, undefined);
  const { world, body: { body } } = built;
  try {
    const z = () => body.commanded.view.legs.centre.z;
    world.step(Math.round(at * world.hz));
    const from = z(), speed = body.commanded.view.legs.velocity.z;
    let most = 0;
    for (let step = 0; step < 4 * world.hz && !body.down; step++) {
      world.step(1);
      most = Math.max(most, z() - from);
    }
    return { speed, most, fell: body.down };
  } finally { built.dispose(); }
}

/**
 * Slowed by the limit on every change of a walk's pace, he slid 2 m and seven steps past where he was told to stand, so a walk facing
 * its way overran its place and he had to come back, and sidling there was the quicker.
 */
test("told to stand in a full walk, he stops within a stride or two", async () => {
  for (const at of [5, 5.3]) {
    const slowed = await stopped("stepwise", at), halted = await stopped("halting", at);
    assert.ok(slowed.speed > 1 && slowed.most > 1.6, `the case: from ${slowed.speed} m/s he goes on ${slowed.most} m`);
    assert.ok(!halted.fell && halted.most < 1.2, `he goes on ${halted.most} m${halted.fell ? " and falls" : ""}`);
  }
});
