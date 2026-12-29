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
 * Ordered along a way of points he went to within .18 m of each corner before he turned, and at a run overshot it and fell, where a
 * route the navigator found itself begins a slight turn a metre before. No drill gives a way with a corner in it.
 */
test("ordered round a slight corner, he turns onto the next leg before it, as on a route of his own", async () => {
  const corner = { x: 0, z: 5 }, turn = .3;
  const built = await loneWorld(CONTEXT).build({ kind: "lone", engine: DEFAULT_ENGINE, lone: {
    floorSize: 400, model: "man", skills: characterSkills("man", []),
    mind: CONTEXT.catalog.minds["option-tuned"].config,
    script: [{ at: .5, orders: { move: { kind: "place", near: .25,
      points: [corner, { x: corner.x + 5 * Math.sin(turn), z: corner.z + 5 * Math.cos(turn) }] } } }],
  } });
  assert.equal(built.refused, undefined);
  try {
    const { world, body: { body, minded } } = built;
    let left = null;
    for (let step = 0; step < 12 * world.hz && left === null; step++) {
      world.step(1);
      const { walk } = minded.state.mind.layers.motor.standing ?? {};
      const { x, z } = body.commanded.view.legs.centre;
      const straight = Math.atan2(corner.x - x, corner.z - z);
      if (walk && z > 2 && Math.atan2(...walk) - straight > turn / 2) left = Math.hypot(corner.x - x, corner.z - z);
    }
    assert.ok(!body.down && left !== null, "the case: he goes round the corner on his feet");
    assert.ok(left > .5, `he turned ${left.toFixed(2)} m before the corner`);
  } finally { built.dispose(); }
});
