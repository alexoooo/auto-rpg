import "../../harness/preload-data.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { CONTEXT } from "../../../src/app/node/context.ts";
import { rulebook } from "../../../src/combat/rulebook.ts";
import { characterSkills, modelSpec } from "../../../src/core/bodies/models.ts";
import { Vector3 } from "../../../src/core/math/vector.ts";
import { createSenses } from "../../../src/core/world/senses.ts";
import { createWorld } from "../../../src/core/world/world.ts";
import { enlist } from "../../../src/game/combatant.ts";
import { freshEngine } from "../../harness/core-stand.mjs";

/**
 * On Rootbound seeds 10306, 10373, 10438, 10539 and 20045 the Warrior killed all three and stood until the clock ran out, up to 115 s:
 * a dead skeleton lay across the way to the door, no way led round it, and a walk to a place took it for a wall. No drill has a
 * passage a body can lie across.
 */
test("a body lying across the only way does not shut a walk in", async () => {
  const world = createWorld(await freshEngine()), solids = [];
  const wall = (name, centre, size) => {
    world.physics.addFixedBox(centre, size);
    solids.push({ name, kind: "box", centre, size, turn: 0 });
  };
  world.physics.addFixedBox([0, -.5, 0], [30, 1, 30]);
  for (const side of [-1, 1]) {
    wall(`side ${side}`, [side * 6.9, 1.5, 0], [12, 3, 12]);
    wall(`end ${side}`, [0, 1.5, side * 6.5], [30, 3, 1]);
  }
  const given = { rules: rulebook("arena"), senses: createSenses(world), catalog: CONTEXT.catalog, solids };
  const fallen = enlist(world, { ...given, id: "fallen", side: "foes", name: "fallen", spec: modelSpec("skeleton"), at: [-.4, 0, 0],
    heading: Math.PI / 2, mind: { kind: "noop:mind" }, orders: () => null, out: () => true });
  world.step(20);
  const parts = [...fallen.built.segments.values()];
  for (const { body, rigid, pose } of parts) body.applyImpulse(new Vector3(2.4 * rigid.mass, 0, 0), pose.position.clone());
  world.step(240);
  const spec = { ...modelSpec("man"), skills: characterSkills("man", ["visibility-navigation/over"]) };
  const man = enlist(world, { ...given, id: "man", side: "man", name: "man", spec, at: [0, 0, -2], heading: 0, out: () => false,
    mind: CONTEXT.defaultMind("man", { left: "empty", right: "empty" }),
    orders: () => ({ move: { kind: "place", points: [{ x: 0, z: 3.5 }], near: .4 } }) });
  try {
    const xs = parts.map(({ pose }) => pose.position.x), room = Math.max(.9 + Math.min(...xs), .9 - Math.max(...xs));
    assert.ok(room < .7, `the case: it lies across the passage, ${room.toFixed(2)} m left beside it`);
    for (let t = 0; t < 15 && man.body.commanded.view.legs.centre.z < 1; t++) world.step(120);
    assert.ok(man.body.commanded.view.legs.centre.z >= 1, `he is past it, not ${man.minded.report.navigation.status} before it`);
  } finally {
    for (const { body } of [man, fallen]) body.dispose();
    world.dispose();
  }
});
