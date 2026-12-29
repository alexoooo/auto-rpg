import "../../harness/preload-data.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { CONTEXT } from "../../../src/app/node/context.ts";
import { characterSkills } from "../../../src/core/bodies/models.ts";
import { DEFAULT_ENGINE } from "../../../src/core/physics/engines.ts";
import { loneWorld } from "../../../src/evaluation/lone.ts";

/** How fast the Warrior goes, m/s, .3 m before a corner of 45 degrees between two legs of 7 m, jogging, set off after `wait` s. */
async function cornered(wait) {
  const orders = { move: null, face: { x: 0, z: 1 } };
  const built = await loneWorld(CONTEXT).build({ kind: "lone", engine: DEFAULT_ENGINE, lone: {
    floorSize: 400,
    model: "man",
    skills: characterSkills("man", ["walk/turning", "run/jogging"]),
    mind: CONTEXT.catalog.minds["option-tuned"].config,
    script: [{ at: 0, orders }],
  } });
  assert.equal(built.refused, undefined);
  const { world, body: { body } } = built;
  try {
    const legs = () => body.commanded.view.legs;
    world.step(Math.round(wait * world.hz));
    const { x, z } = legs().centre;
    const corner = { x, z: z + 7 };
    const aside = 7 * Math.SQRT1_2;
    orders.move = { kind: "place", points: [corner, { x: x + aside, z: corner.z + aside }], near: .25 };
    orders.face = null;
    orders.gait = "run";
    for (let step = 0; step < 12 * world.hz; step++) {
      world.step(1);
      assert.ok(!body.down);
      if (corner.z - legs().centre.z < .3) return Math.hypot(legs().velocity.x, legs().velocity.z);
    }
    return assert.fail("he did not come to the corner");
  } finally { built.dispose(); }
}

/**
 * Jogging, he was asked 1 m/s at a corner of 45 degrees, braked for it late and came to it at 1.6 to 2 m/s, still running: he went straight on
 * past the corner, his body sinking, and fell on 21 of 96.
 */
test("jogging to a corner, he has slowed by it", async () => {
  const speeds = await Promise.all([1.5, 1.58, 1.66].map(cornered));
  const mean = speeds.reduce((sum, one) => sum + one, 0) / speeds.length;
  assert.ok(mean < 1.5, `he comes to it at ${speeds.map((one) => one.toFixed(2))} m/s`);
});

/** Whether the Warrior falls, jogging at 2 m/s for 2.5 s and then told to go `turn` rad aside for 3 s, set off after `wait` s. */
async function turnedAside(wait, turn) {
  const ahead = { x: 0, z: 1 };
  const aside = { x: Math.sin(turn), z: Math.cos(turn) };
  const on = (direction) => ({ move: { kind: "direct", direction }, face: direction, pace: 2, gait: "run" });
  const built = await loneWorld(CONTEXT).build({ kind: "lone", engine: DEFAULT_ENGINE, lone: {
    floorSize: 400,
    model: "man",
    skills: characterSkills("man", ["walk/turning", "run/jogging"]),
    mind: CONTEXT.catalog.minds["option-tuned"].config,
    script: [{ at: 0, orders: { move: null, face: ahead } }, { at: wait, orders: on(ahead) }, { at: wait + 2.5, orders: on(aside) }],
  } });
  assert.equal(built.refused, undefined);
  const { world, body: { body } } = built;
  try {
    for (let step = 0; step < (wait + 5.5) * world.hz; step++) {
      world.step(1);
      if (body.down) return true;
    }
    return false;
  } finally { built.dispose(); }
}

/**
 * Told another way as he jogged, he was asked it at once: his flying steps took him on the way he went, faster, and he sank and fell.
 */
test("jogging, told a way aside, he keeps his feet", async () => {
  const falls = [];
  for (const wait of [1.5, 1.56, 1.62]) for (const turn of [-2, 2]) falls.push(await turnedAside(wait, turn));
  assert.ok(falls.filter(Boolean).length <= 1, `he falls on ${falls.filter(Boolean).length} of ${falls.length}`);
});
