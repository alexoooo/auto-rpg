import "../../harness/preload-data.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { CONTEXT } from "../../../src/app/node/context.ts";
import { characterSkills } from "../../../src/core/bodies/models.ts";
import { DEFAULT_ENGINE } from "../../../src/core/physics/engines.ts";
import { loneWorld } from "../../../src/evaluation/lone.ts";

/** `read` of the Warrior on balance `variation`, just told back, `told` s into a full walk ahead, facing his way. */
async function toldBack(variation, told, read) {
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
    const value = read(world, () => body.commanded.view);
    assert.ok(!body.down);
    return value;
  } finally { built.dispose(); }
}

/** How far back he has come after 3.5 s, m. */
function back(world, view) {
  const from = view().legs.centre.z;
  world.step(Math.round(3.5 * world.hz));
  return from - view().legs.centre.z;
}

/** How long his hips take to come within 20 degrees of the way back, s; 3.5 where they have not by then. */
function round(world, view) {
  let steps = 0;
  for (; steps < 3.5 * world.hz && Math.cos(view().balance.facing) > -Math.cos(Math.PI / 9); steps++) world.step(1);
  return steps / world.hz;
}

/** `read`'s mean over walks told back at a quarter of a second's steps, each in another phase of his stride. */
async function mean(variation, read) {
  const moments = [3, 3.25, 3.5, 3.75];
  let sum = 0;
  for (const told of moments) sum += await toldBack(variation, told, read);
  return sum / moments.length;
}

/**
 * Told back at a full walk he turned round by his steps within 2 s, and his pace the old way came down at the limit on a swerve's: he
 * went on backward, and passed the place he was told at only after 3.5 s. No other test turns him at a walk and asks where he is.
 */
test("told back at a full walk, he is on his way back within three seconds and a half", async () => {
  const slow = await mean("halting", back), quick = await mean("swerving", back);
  assert.ok(slow < 0, `the case: he has come ${slow} m back`);
  assert.ok(quick > 1, `he has come ${quick} m back`);
});

/**
 * His hips came to rest at each step's heading, each foot landed facing no further round than that, and his push off the new way turned
 * them back: they were 60 degrees behind his feet at a full walk, for most of a second. The test above asks where he is, not how he faces.
 */
test("told back at a full walk, his hips come round with his feet", async () => {
  const slow = await mean("swerving", round), quick = await mean("wheeling", round);
  assert.ok(slow > 2.1, `the case: his hips are round in ${slow} s`);
  assert.ok(quick < 1.8, `his hips are round in ${quick} s`);
});
