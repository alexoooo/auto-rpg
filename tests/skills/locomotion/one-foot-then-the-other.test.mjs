import "../../harness/preload-data.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { CONTEXT } from "../../../src/app/node/context.ts";
import { characterSkills } from "../../../src/core/bodies/models.ts";
import { DEFAULT_ENGINE } from "../../../src/core/physics/engines.ts";
import { loneWorld } from "../../../src/evaluation/lone.ts";

/** A walk asked from `at`, s, on, the way (`x`, `z`), facing on ahead. */
const walk = (at, x, z) => ({ at, orders: { move: { kind: "direct", direction: { x, z } }, pace: .7, face: 0 } });

/**
 * The empty-handed Warrior on `balance/lifted` walked by `script` for `seconds`: the `feet` he lifts, in order, `at` when, and his
 * speed ahead at the end.
 */
async function walked(script, seconds) {
  const built = await loneWorld(CONTEXT).build({ kind: "lone", engine: DEFAULT_ENGINE, lone: {
    floorSize: 400, model: "man", skills: characterSkills("man", ["balance/lifted"]), mind: CONTEXT.catalog.minds["option-tuned"].config,
    script,
  } });
  assert.equal(built.refused, undefined);
  try {
    const { view } = built.body.body.commanded, feet = [], at = [];
    let up = null;
    for (let step = 0; step < seconds * built.world.hz; step++) {
      built.world.step(1);
      const { own, phase } = view.balance, now = phase === "swing" ? own?.foot ?? null : null;
      if (now && !up) {
        feet.push(now);
        at.push(step / built.world.hz);
      }
      up = now;
    }
    return { feet, at, ahead: view.legs.velocity.z };
  } finally { built.dispose(); }
}

/**
 * A walk asked round as a foot landed put the next step off, and it was planned again for the other foot, the one just landed: over
 * 144 starts of the Crypt the Warrior stepped so from a stride .35 m wide or wider 161 times and fell within 2 s 56 times. The
 * walk's drill turns no walk round under way.
 */
test("a walk asked back the other way goes on from one foot to the other", async () => {
  for (const back of [2.1, 2.4, 2.6]) {
    const { feet, ahead } = await walked([walk(.5, 0, 1), walk(back, 0, -1)], 5), twice = feet.findIndex((foot, k) => foot === feet[k - 1]);
    assert.ok(feet.length > 8, `asked back at ${back} s he took ${feet.length} steps`);
    assert.ok(ahead < -.2, `asked back at ${back} s he goes ${ahead.toFixed(2)} m/s`);
    assert.equal(twice, -1, `asked back at ${back} s his ${feet[twice]} stepped twice running, steps ${twice} and ${twice + 1}`);
  }
});

/**
 * A walk asked one way and the other put the first step from a stand off each time, and it was planned again for the other foot, his
 * weight just shifted onto it: in 71 of 628 moments of the Crypt he stood .75 s to 3.1 s so, 508 steps put off between them.
 */
test("a first step put off as the walk asked turns goes on with the foot it had begun with", async () => {
  for (const every of [.1, .2, .3]) {
    const turns = Array.from({ length: Math.round(2 / every) }, (_, k) => walk(4 + k * every, k % 2 ? -1 : 1, 0));
    const { feet, at } = await walked([walk(.5, 0, 1), { at: 1.8, orders: {} }, ...turns], 6), first = at.find((time) => time >= 4);
    assert.ok(first < 5, `stopped, then asked left and right every ${every} s from 4 s on, he next lifts a foot at ${first} s, ${feet.length} in all`);
  }
});
