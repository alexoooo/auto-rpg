import "../../harness/preload-data.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { CONTEXT } from "../../../src/app/node/context.ts";
import { characterSkills } from "../../../src/core/bodies/models.ts";
import { DEFAULT_ENGINE } from "../../../src/core/physics/engines.ts";
import { loneWorld } from "../../../src/evaluation/lone.ts";
import { walkEnvelope } from "../../../src/skills/locomotion/shared/measured.ts";

/**
 * Sent to a place straight ahead, the Warrior was asked .72 m/s at most the whole way, where he holds 1.56: his own sway moves the way
 * to it a hair each step, and any turn left held him to the pace he turns at. He walked out of the Crypt so, 6.7 m in 12 s. The paces
 * the drill reads are walked along a fixed direction, which he faces exactly.
 */
test("a walk to a place it faces goes faster than the pace it turns at", async () => {
  const built = await loneWorld(CONTEXT).build({ kind: "lone", engine: DEFAULT_ENGINE, lone: {
    floorSize: 400, model: "man", skills: characterSkills("man", ["balance/thrown", "walk/staggered"]),
    mind: CONTEXT.catalog.minds["option-tuned"].config,
    script: [{ at: .5, orders: { move: { kind: "place", points: [{ x: 0, z: 8 }], near: .4 } } }],
  } });
  assert.equal(built.refused, undefined);
  try {
    const { world, body: { body } } = built;
    const { turns, ways } = walkEnvelope(body.built.spec);
    const turning = Math.max(...turns.filter(({ turn }) => turn.value > 0).map(({ speed }) => speed.value));
    assert.ok(turning < ways.forward.value, "the case: he walks faster than he turns");
    let steps = 0;
    while (body.commanded.view.legs.centre.z < 7 && steps < 20 * world.hz) {
      world.step(1);
      steps++;
    }
    assert.ok(!body.down && body.commanded.view.legs.centre.z >= 7, "the case: he gets there on his feet");
    const pace = 7 / (steps / world.hz - .5);
    assert.ok(pace > turning, `he went ${pace.toFixed(2)} m/s on the way, and turns at ${turning}`);
  } finally { built.dispose(); }
});
