import "../harness/preload-data.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { CONTEXT } from "../../src/app/node/context.ts";
import { rulebook } from "../../src/combat/rulebook.ts";
import { modelSpec } from "../../src/core/bodies/models.ts";
import { createSenses } from "../../src/core/world/senses.ts";
import { createWorld } from "../../src/core/world/world.ts";
import { enlist } from "../../src/game/combatant.ts";
import { referenceChamber } from "../../src/game/dungeon/reference.ts";
import { dungeonSolids } from "../../src/game/dungeon/solids.ts";
import { placeMovement } from "../../src/skills/framework/movement.ts";
import { freshEngine } from "../harness/core-stand.mjs";

/**
 * On Rootbound seeds 1112 and 1147 the Warrior killed all three and stood .23 m off a wall until the clock ran out: his next
 * step was the far foot's, and the wall held his hips short of the foot by it, over which the lift waited for his weight.
 * No drill stands a body against a wall.
 */
test("a body turned aside against a wall walks away from it, whichever foot is by the wall", async () => {
  const engine = await freshEngine(), wall = { name: "wall", kind: "box", centre: [0, 1.25, -.5], size: [8, 2.5, 1] };
  for (const heading of [1.2, -1.2]) {
    const world = createWorld(engine);
    world.physics.addFixedBox([0, -.5, 0], [20, 1, 20]);
    world.physics.addFixedBox(wall.centre, wall.size);
    const man = enlist(world, {
      id: "man", side: "man", name: "man", spec: modelSpec("man"), at: [0, 0, .26], heading, out: () => false, solids: [wall],
      rules: rulebook("arena"), senses: createSenses(world), catalog: CONTEXT.catalog,
      mind: CONTEXT.defaultMind("man", { left: "empty", right: "empty" }),
      orders: () => ({ face: null, move: placeMovement({ x: 0, z: 4 }) }),
    });
    try {
      world.step(5 * 120);
      const { legs } = man.body.commanded.view;
      assert.ok(legs.centre.z > 1, `facing ${heading} he is still ${legs.centre.z.toFixed(2)} m off the wall after 5 s`);
    } finally {
      man.body.dispose();
      world.dispose();
    }
  }
});

/**
 * The Crypt's side walls were a box a cell: a hand pressed in at a joint was pushed aside by both boxes and out by neither, and
 * the Warrior, held by it, stepped on the spot for good. No drill has a wall in pieces.
 */
test("no straight stretch of the Crypt's wall has a joint in it", () => {
  const map = referenceChamber(), walls = dungeonSolids(map).solids.filter(solid => solid.part === "wall");
  const covers = ({ centre, size }, x, z) => Math.abs(x - centre[0]) < size[0] / 2 && Math.abs(z - centre[2]) < size[2] / 2;
  const stands = (x, z) => walls.some(wall => covers(wall, x, z));
  let joints = 0;
  for (let z = 0; z < map.size; z++) for (let x = 0; x < map.size; x++) for (const [dx, dz] of [[1, 0], [0, 1]]) {
    if (!stands(x, z) || !stands(x + dx, z + dz)) continue;
    joints++;
    assert.ok(walls.some(wall => covers(wall, x, z) && covers(wall, x + dx, z + dz)), `a joint between ${x},${z} and ${x + dx},${z + dz}`);
  }
  assert.ok(joints > 30, "the chamber must have walls to read");
});
