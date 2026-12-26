import "../harness/preload-data.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { CONTEXT } from "../../src/app/node/context.ts";
import { rulebook } from "../../src/combat/rulebook.ts";
import { modelSpec } from "../../src/core/bodies/models.ts";
import { Quaternion, Vector3 } from "../../src/core/math/vector.ts";
import { createSenses } from "../../src/core/world/senses.ts";
import { createWorld } from "../../src/core/world/world.ts";
import { OPTION_PRESETS } from "../../src/entrants/option/mind.ts";
import { enlist } from "../../src/game/combatant.ts";
import { isWayUp } from "../../src/skills/recovery/shared/technique.ts";
import { TECHNIQUES } from "../../src/app/registration/techniques.ts";
import { freshEngine } from "../harness/core-stand.mjs";

/**
 * On Rootbound seeds 1126 and 1124 the Warrior, fallen across dead bodies with a foot on the floor, lay there to the end: his
 * way up took him as on his feet and his Mind did not, so once a try had failed no other began. `across-bodies` holds the reading
 * that was wrong; this holds what came of it. No drill lays a body on another. A loose box as high as bodies fallen on each
 * other stands in for them. Whether a try succeeds is the motion's, so what is read is whether one is under way again.
 *
 * Where his limbs land turns on the last bit, so throws are counted, not one of them held: six of these twenty lay there on the
 * code that failed and none does now. A few may, since held up by a limb alone, his foot on the floor, he still reads as on his feet.
 */
test("a body thrown down across a heap seldom lies there with no way up begun", async () => {
  const engine = await freshEngine(), size = [1.6, .4, .9], mass = 60, limit = 3, few = 2, lain = [];
  const about = (a, b) => mass * (size[a] ** 2 + size[b] ** 2) / 12;
  for (let n = 0; n < 20; n++) {
    const world = createWorld(engine);
    world.physics.addFixedBox([0, -.5, 0], [30, 1, 30]);
    const turn = .12 * Math.sin(2.3 * n);
    world.physics.addBody({ name: "heap", position: new Vector3(0, size[1] / 2, .75 + .08 * Math.sin(1.7 * n)),
      rotation: new Quaternion(0, Math.sin(turn), 0, Math.cos(turn)) },
    [{ kind: "box", centre: [0, 0, 0], size }],
    { mass, centre: [0, 0, 0], moments: [about(1, 2), about(0, 2), about(0, 1)], orientation: Quaternion.Identity() });
    const man = enlist(world, { id: "man", side: "man", name: "man", spec: modelSpec("man"), at: [0, 0, 0], out: () => false,
      rules: rulebook("arena"), senses: createSenses(world), catalog: CONTEXT.catalog, orders: () => null, mind: OPTION_PRESETS.still.config });
    try {
      const { segments } = man.built, head = segments.get("head").pose.position;
      world.step(20);
      for (const { body, rigid, pose } of segments.values()) {
        body.applyImpulse(new Vector3(0, 0, (1.6 + .2 * (n % 5)) * rigid.mass), pose.position.clone());
      }
      // By his head's height, since whether he reads as down is what was wrong.
      let thrown = false, spell = 0, longest = 0;
      // Over 5 s, no longer than he may still come to lie the limit in.
      for (let t = 0; longest < limit && spell + 5 - t / 8 >= limit && !(thrown && head.y > 1.3); t++) {
        world.step(15);
        thrown ||= head.y < .6;
        const rising = man.minded.report.actions.some(({ action }) => TECHNIQUES[action] && isWayUp(TECHNIQUES[action]));
        spell = thrown && head.y < .8 && !rising ? spell + 1 / 8 : 0;
        longest = Math.max(longest, spell);
      }
      assert.ok(thrown, `the case: throw ${n} brings him down`);
      lain.push(longest);
    } finally {
      man.body.dispose();
      world.dispose();
    }
  }
  const left = lain.filter((seconds) => seconds >= limit).length;
  assert.ok(left <= few, `he lay ${limit} s with no way up under way in ${left} of ${lain.length} throws; the longest in each, s: ${lain.join(", ")}`);
});
