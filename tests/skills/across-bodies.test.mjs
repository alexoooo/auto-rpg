import "../harness/preload-data.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { CONTEXT } from "../../src/app/node/context.ts";
import { rulebook } from "../../src/combat/rulebook.ts";
import { characterSkills, modelSpec } from "../../src/core/bodies/models.ts";
import { massOf } from "../../src/core/bodies/read-motion.ts";
import { Vector3 } from "../../src/core/math/vector.ts";
import { createSenses } from "../../src/core/world/senses.ts";
import { createWorld } from "../../src/core/world/world.ts";
import { enlist } from "../../src/game/combatant.ts";
import { isTrunk } from "../../src/skills/recovery/shared/technique.ts";
import { freshEngine } from "../harness/core-stand.mjs";

/**
 * On Rootbound seed 1126 the Warrior killed all three, fell across two of them with a foot on the floor, and lay there the 90 s
 * left: only the floor was read as bearing him, so his way up took him as on his feet, and his Mind, his trunk being level, did
 * not. No drill lays a body on another. How long he takes to get up turns on the last bit of how he is thrown, so what is held is
 * the reading, at every step.
 */
test("a body lying across fallen ones, a foot on the floor, is not read as on its feet", async () => {
  const world = createWorld(await freshEngine());
  world.physics.addFixedBox([0, -.5, 0], [30, 1, 30]);
  const senses = createSenses(world), heading = 19 * Math.PI / 6, ahead = [Math.sin(heading), Math.cos(heading)];
  const given = { rules: rulebook("arena"), senses, catalog: CONTEXT.catalog, orders: () => null };
  const fallen = [0, 1, 2].map((i) => enlist(world, {
    ...given, id: `fallen ${i}`, side: "foes", name: `fallen ${i}`, spec: modelSpec("skeleton"), heading: 27.56 + 2.1 * i,
    at: [ahead[0] * (1.11 + .28 * i) + .1 * Math.sin(50.3 + 2 * i), 0, ahead[1] * (1.11 + .28 * i) + .1 * Math.cos(61.7 + 2 * i)],
    mind: { kind: "noop:mind" }, out: () => true,
  }));
  const man = enlist(world, {
    ...given, id: "man", side: "man", name: "man", spec: { ...modelSpec("man"), skills: characterSkills("man", ["walk/staggered", "balance/stepwise"]) }, at: [0, 0, 0], heading, out: () => false,
    mind: CONTEXT.defaultMind("man", { left: "empty", right: "empty" }),
  });
  try {
    const { segments } = man.built, own = new Set([...segments.values()].map((one) => one.body));
    const trunk = [...segments].filter(([name]) => isTrunk(name)).map(([, one]) => one.body);
    const weight = massOf([...segments.values()]) * -world.physics.gravity[1];
    /** The share of his weight that another body bears under his trunk. */
    const borne = () => trunk.flatMap((body) => world.physics.contactsOf(body, (other) => other !== null && !own.has(other)))
      .flatMap(({ pairs }) => pairs).reduce((sum, { normal, impulse }) => normal[1] < -.7 ? sum - impulse * normal[1] * 120 / weight : sum, 0);
    world.step(120);
    for (const { body, rigid, pose } of segments.values()) {
      body.applyImpulse(new Vector3(ahead[0], 0, ahead[1]).scale(3.2 * rigid.mass), pose.position.clone());
    }
    let lying = 0, misread = 0;
    for (let step = 0, across = 0; step < 3 * 120; step++) {
      world.step(1);
      // The reading is of the contacts the step began with.
      const { ground } = man.body.commanded.view;
      if (ground && across > .1 && ground.footLoad.some((load) => load > .03)) {
        lying++;
        if (ground.onFeet) misread++;
      }
      across = borne();
    }
    assert.ok(lying > 0, "the case: he lies across them with a foot on the floor");
    assert.equal(misread, 0, `read as on his feet in ${misread} of the ${lying} steps he lay so`);
  } finally {
    for (const { body } of [man, ...fallen]) body.dispose();
    world.dispose();
  }
});
