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

/**
 * He walked as low as he stands in his guard, 10 cm down, his knees never straighter than 30 degrees: a shuffle of .45 m steps, 6 s
 * later to a lying skeleton's death than risen. No reading of a walk's pace or falls tells how low it goes.
 */
test("a walk that rises stands taller at its pace and is back in its guard once it stops", async () => {
  const built = await loneWorld(CONTEXT).build({ kind: "lone", engine: DEFAULT_ENGINE, lone: {
    floorSize: 400, model: "man", skills: characterSkills("man", ["balance/stepwise", "walk/upright"]),
    mind: CONTEXT.catalog.minds["option-tuned"].config,
    script: [{ at: 1.5, orders: { move: { kind: "place", points: [{ x: 0, z: 5 }], near: .1 } } }],
  } });
  assert.equal(built.refused, undefined);
  try {
    const { world, body: { body } } = built;
    const height = (from, to) => {
      let sum = 0, steps = 0;
      while (world.time < to) {
        world.step(1);
        if (world.time < from) continue;
        sum += body.commanded.view.balance.centre.y;
        steps++;
      }
      return sum / steps;
    };
    const guard = height(1, 1.5), walking = height(4, 5.5), stopped = height(11, 12);
    assert.ok(!body.down && body.commanded.view.legs.centre.z > 4.5, "the case: he gets there on his feet");
    assert.ok(walking - guard > .03, `walking he stands ${(walking - guard).toFixed(3)} m over his guard`);
    assert.ok(Math.abs(stopped - guard) < .015, `stopped he stands ${(stopped - guard).toFixed(3)} m over his guard`);
  } finally { built.dispose(); }
});
