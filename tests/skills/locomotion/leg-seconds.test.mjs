import "../../harness/preload-data.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { defaultMind } from "../../../src/app/catalog.ts";
import { CONTEXT } from "../../../src/app/node/context.ts";
import { rulebook } from "../../../src/combat/rulebook.ts";
import { BODY_MODELS, modelSpec } from "../../../src/core/bodies/models.ts";
import { createSenses } from "../../../src/core/world/senses.ts";
import { createWorld } from "../../../src/core/world/world.ts";
import { enlist } from "../../../src/game/combatant.ts";
import { placeSeconds } from "../../../src/skills/locomotion/shared/travel.ts";
import { freshEngine } from "../../harness/core-stand.mjs";

/**
 * A way .26 m long was priced .27 s quicker than one of .24 m from a stand, and one of .51 m .30 s slower than one of .49 m: each
 * piece's speed was passed to the next, which took the lag's way off at it, and the number of pieces turned with the length. So a
 * place he walked to unmoved was priced nearer or farther from one decision to the next. Held here for every gait of the game's
 * bodies: the same way begun farther back is never quicker, nor does a centimetre add more than a centimetre's walk may.
 */
test("a walk begun farther back is never priced quicker, and its price does not jump", async () => {
  const world = createWorld(await freshEngine()), senses = createSenses(world), empty = { left: "empty", right: "empty" };
  world.physics.addFixedBox([0, -.5, 0], [60, 1, 60]);
  const bodies = BODY_MODELS.map((model, i) => enlist(world, { id: model, side: model, name: model, spec: modelSpec(model), at: [4 * i - 8, 0, 0],
    heading: 0, out: () => false, rules: rulebook("arena"), senses, catalog: CONTEXT.catalog, orders: () => null, mind: defaultMind(model, empty) }));
  let read = 0, stretches = 0;
  try {
    world.step(1);
    for (const [i, { minded }] of bodies.entries()) for (const [g, said] of minded.report.gaits.entries()) for (const turnsOnto of [false, true]) {
      const gait = { ...said, turnsOnto };
      stretches = Math.max(stretches, gait.stops.length);
      // Its end straight on, round a corner, and round two, the second turned nearly back, with a leg shorter than a piece.
      for (const after of [[], [[.6, .5]], [[.1, .1], [-.7, .3]]]) for (const near of [.05, .145]) for (const ceiling of [Infinity, .4])
        for (const face of [0, 2.5]) for (const on of [0, .02, .3, 1.4, -.8]) {
          const seconds = (back) => placeSeconds(gait, { from: { x: 0, z: -back }, way: [[0, 0], ...after].map(([x, z]) => ({ x, z })),
            frame: (x, z) => [x * Math.sin(face) + z * Math.cos(face), x * Math.cos(face) - z * Math.sin(face)], on, ceiling, near })
            .reduce((sum, one) => sum + one, 0);
          const one = `${BODY_MODELS[i]}'s gait ${g}, ${after.length} corners, near ${near}, ceiling ${ceiling}, facing ${face}, from ${on} m/s`;
          // What a whole piece takes at the way's end, its slowest: twice a centimetre's share is the most a centimetre adds.
          const most = after.length ? Infinity : 2.001 * .01 / .25 * (seconds(.25 + 1e-6) - seconds(1e-6)) + 1e-9;
          let last = seconds(.01);
          assert.ok(last > 0, one);
          for (let back = .02; back < 1.3; back += .01) {
            const time = seconds(back);
            read++;
            assert.ok(time >= last - 1e-9, `${one}: ${back.toFixed(2)} m is ${time} s, a centimetre less ${last} s`);
            assert.ok(time - last <= most, `${one}: ${back.toFixed(2)} m is ${time} s, a centimetre less ${last} s`);
            last = time;
          }
        }
    }
    assert.ok(read > 5e4 && stretches > 1, "the case: every gait, one with two stretches among them");
  } finally {
    for (const { body } of bodies) body.dispose();
    world.dispose();
  }
});
