import "../harness/preload-data.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { CONTEXT } from "../../src/app/node/context.ts";
import { rulebook } from "../../src/combat/rulebook.ts";
import { modelSpec } from "../../src/core/bodies/models.ts";
import { Vector3 } from "../../src/core/math/vector.ts";
import { createSenses } from "../../src/core/world/senses.ts";
import { createWorld } from "../../src/core/world/world.ts";
import { enlist } from "../../src/game/combatant.ts";
import { placeMovement } from "../../src/skills/framework/movement.ts";
import { freshEngine } from "../harness/core-stand.mjs";

/**
 * On Rootbound seed 1126 the Warrior killed all three, fell across two of them with a foot on the floor, and lay there the 90 s
 * left: only the floor was read as bearing him, so his way up took him as on his feet, and his Mind, his trunk being level, did
 * not. No drill lays a body on another.
 */
test("a body thrown down across fallen ones, a foot on the floor, gets up", async () => {
  const world = createWorld(await freshEngine());
  world.physics.addFixedBox([0, -.5, 0], [30, 1, 30]);
  const senses = createSenses(world), heading = 19 * Math.PI / 6, ahead = [Math.sin(heading), Math.cos(heading)];
  const given = { rules: rulebook("arena"), senses, catalog: CONTEXT.catalog };
  const fallen = [0, 1, 2].map((i) => enlist(world, {
    ...given, id: `fallen ${i}`, side: "foes", name: `fallen ${i}`, spec: modelSpec("skeleton"), heading: 20.9 + 2.1 * i,
    at: [ahead[0] * (1.11 + .28 * i) + .1 * Math.sin(32.3 + 2 * i), 0, ahead[1] * (1.11 + .28 * i) + .1 * Math.cos(43.7 + 2 * i)],
    mind: { kind: "noop:mind" }, out: () => true, orders: () => null,
  }));
  const man = enlist(world, {
    ...given, id: "man", side: "man", name: "man", spec: modelSpec("man"), at: [0, 0, 0], heading, out: () => false,
    mind: CONTEXT.defaultMind("man", { left: "empty", right: "empty" }),
    orders: () => ({ face: null, move: placeMovement({ x: -6 * ahead[0], z: -6 * ahead[1] }) }),
  });
  try {
    const { segments } = man.built, head = segments.get("head").pose.position;
    world.step(3 * 120);
    for (const { body, rigid, pose } of segments.values()) {
      body.applyImpulse(new Vector3(ahead[0], 0, ahead[1]).scale(3 * rigid.mass), pose.position.clone());
    }
    world.step(120);
    assert.ok(head.y < .6, "the case: he is thrown down");
    for (let second = 0; second < 11 && head.y < 1.3; second++) world.step(120);
    assert.ok(head.y >= 1.3, "he still lies there after 12 s");
  } finally {
    for (const { body } of [man, ...fallen]) body.dispose();
    world.dispose();
  }
});
