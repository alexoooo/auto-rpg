import "../../harness/preload-data.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { CONTEXT } from "../../../src/app/node/context.ts";
import { characterSkills } from "../../../src/core/bodies/models.ts";
import { Quaternion } from "../../../src/core/math/vector.ts";
import { DEFAULT_ENGINE } from "../../../src/core/physics/engines.ts";
import { loneWorld } from "../../../src/evaluation/lone.ts";

/** How far the Warrior's chest is tipped forward jogging, degrees, the mean over 3 s at 2.4 m/s straight on. */
async function chestForward() {
  const face = { x: 0, z: 1 };
  const built = await loneWorld(CONTEXT).build({ kind: "lone", engine: DEFAULT_ENGINE, lone: {
    floorSize: 400,
    model: "man",
    skills: characterSkills("man", ["walk/turning", "run/jogging"]),
    mind: CONTEXT.catalog.minds["option-tuned"].config,
    script: [
      { at: 0, orders: { move: null, face } },
      { at: 1, orders: { move: { kind: "direct", direction: face }, face, pace: 2.4, gait: "run" } },
    ],
  } });
  assert.equal(built.refused, undefined);
  const { world, body: { body } } = built;
  try {
    const { pose, rest } = built.body.built.segments.get("upperTrunk");
    const turn = new Quaternion();
    world.step(3 * world.hz);
    let tipped = 0;
    for (let i = 0; i < 3 * world.hz; i++) {
      world.step(1);
      pose.rotation.multiplyToRef(Quaternion.Inverse(rest), turn);
      tipped += Math.atan2(2 * (turn.y * turn.z + turn.w * turn.x), 1 - 2 * (turn.x * turn.x + turn.z * turn.z));
    }
    assert.ok(!body.down);
    return tipped / (3 * world.hz) * 180 / Math.PI;
  } finally { built.dispose(); }
}

/**
 * He ran leaning back, his chest 4 degrees behind the upright and his pelvis 21: his flight was planned on a push from the
 * ground there is none of, so its legs' swing threw his trunk back at every stride. Read by where his head was, ahead of his
 * hips, it passed.
 */
test("running, his chest leans forward, not back", async () => {
  const tipped = await chestForward();
  assert.ok(tipped > 0, `his chest is tipped ${tipped} degrees forward`);
});
