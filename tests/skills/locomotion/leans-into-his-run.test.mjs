import "../../harness/preload-data.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { CONTEXT } from "../../../src/app/node/context.ts";
import { characterSkills } from "../../../src/core/bodies/models.ts";
import { DEFAULT_ENGINE } from "../../../src/core/physics/engines.ts";
import { loneWorld } from "../../../src/evaluation/lone.ts";

/** How far the Warrior's head rides ahead of his pelvis on run `variation`, m, the mean over 3 s at a jog's 2.5 m/s straight on. */
async function headAhead(variation) {
  const face = { x: 0, z: 1 };
  const built = await loneWorld(CONTEXT).build({ kind: "lone", engine: DEFAULT_ENGINE, lone: {
    floorSize: 400,
    model: "man",
    skills: characterSkills("man", ["walk/turning", `run/${variation}`]),
    mind: CONTEXT.catalog.minds["option-tuned"].config,
    script: [
      { at: 0, orders: { move: null, face } },
      { at: 1, orders: { move: { kind: "direct", direction: face }, face, pace: 2.5, gait: "run" } },
    ],
  } });
  assert.equal(built.refused, undefined);
  const { world, body: { body } } = built;
  try {
    const { segments } = built.body.built;
    world.step(3 * world.hz);
    let ahead = 0;
    for (let i = 0; i < 3 * world.hz; i++) {
      world.step(1);
      ahead += segments.get("head").pose.position.z - segments.get("lowerTrunk").pose.position.z;
    }
    assert.ok(!body.down);
    return ahead / (3 * world.hz);
  } finally { built.dispose(); }
}

/**
 * He ran leaning back: his trunk was asked upright and nothing held it through a stride's flight, so his legs' swing tipped it, and his
 * head rode 10 degrees behind his hips.
 */
test("running, his head is ahead of his hips, not behind them", async () => {
  const back = await headAhead("jogging"), ahead = await headAhead("leaning");
  assert.ok(back < -.05, `the case: his head is ${back} m ahead`);
  assert.ok(ahead > 0, `his head is ${ahead} m ahead`);
});
