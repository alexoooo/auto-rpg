import "../../harness/preload-data.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { CONTEXT } from "../../../src/app/node/context.ts";
import { characterSkills } from "../../../src/core/bodies/models.ts";
import { DEFAULT_ENGINE } from "../../../src/core/physics/engines.ts";
import { loneWorld } from "../../../src/evaluation/lone.ts";

/** How far back the Warrior has come, m, on balance `variation`, 3.5 s after he is told back, `told` s into a full walk ahead, facing his way. */
async function back(variation, told) {
  const on = { x: 0, z: 1 }, off = { x: 0, z: -1 };
  const built = await loneWorld(CONTEXT).build({ kind: "lone", engine: DEFAULT_ENGINE, lone: {
    floorSize: 400,
    model: "man",
    skills: characterSkills("man", [`balance/${variation}`]),
    mind: CONTEXT.catalog.minds["option-tuned"].config,
    script: [
      { at: 0, orders: { move: { kind: "direct", direction: on }, face: on, pace: 1.3 } },
      { at: told, orders: { move: { kind: "direct", direction: off }, face: off, pace: 1.3 } },
    ],
  } });
  assert.equal(built.refused, undefined);
  const { world, body: { body } } = built;
  try {
    world.step(told * world.hz);
    const from = body.commanded.view.legs.centre.z;
    world.step(Math.round(3.5 * world.hz));
    assert.ok(!body.down);
    return from - body.commanded.view.legs.centre.z;
  } finally { built.dispose(); }
}

/** That over walks told back at a quarter of a second's steps, each in another phase of his stride. */
async function mean(variation) {
  const moments = [3, 3.25, 3.5, 3.75];
  let sum = 0;
  for (const told of moments) sum += await back(variation, told);
  return sum / moments.length;
}

/**
 * Told back at a full walk he turned round by his steps within 2 s, and his pace the old way came down at the limit on a swerve's: he
 * went on backward, and passed the place he was told at only after 3.5 s. No other test turns him at a walk and asks where he is.
 */
test("told back at a full walk, he is on his way back within three seconds and a half", async () => {
  const slow = await mean("halting"), quick = await mean("swerving");
  assert.ok(slow < 0, `the case: he has come ${slow} m back`);
  assert.ok(quick > 1, `he has come ${quick} m back`);
});
