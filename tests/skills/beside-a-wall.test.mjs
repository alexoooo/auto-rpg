import "../harness/preload-data.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { CONTEXT } from "../../src/app/node/context.ts";
import { rulebook } from "../../src/combat/rulebook.ts";
import { modelSpec } from "../../src/core/bodies/models.ts";
import { Quaternion, Vector3 } from "../../src/core/math/vector.ts";
import { createSenses } from "../../src/core/world/senses.ts";
import { createWorld } from "../../src/core/world/world.ts";
import { addArenaSolids } from "../../src/game/arena/solids.ts";
import { enlist } from "../../src/game/combatant.ts";
import { referenceChamber } from "../../src/game/dungeon/reference.ts";
import { dungeonSolids } from "../../src/game/dungeon/solids.ts";
import { placeMovement } from "../../src/skills/framework/movement.ts";
import { turnRoom } from "../../src/skills/recovery/shared/turn-room.ts";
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

/**
 * On Rootbound seed 1121 the Warrior began 75 low kicks in a row at a fallen skeleton and swung none: the foot he stood on was
 * .10 m off a wall, which held his weight off it, and the kick, given up, was offered him again from the same spot. No drill
 * lays a foe by a wall.
 */
test("a kick is begun where a wall leaves room for the body over its standing foot", async () => {
  const world = createWorld(await freshEngine()), wall = { name: "wall", kind: "box", centre: [0, 1.25, -.5], size: [12, 2.5, 1] };
  world.physics.addFixedBox([0, -.5, 0], [30, 1, 30]);
  world.physics.addFixedBox(wall.centre, wall.size);
  const given = { rules: rulebook("arena"), senses: createSenses(world), catalog: CONTEXT.catalog, solids: [wall], out: () => false };
  const foe = enlist(world, {
    ...given, id: "foe", side: "foes", name: "foe", spec: modelSpec("skeleton"), at: [0, 0, .9], heading: 34,
    mind: { kind: "noop:mind" }, orders: () => null,
  });
  const man = enlist(world, {
    ...given, id: "man", side: "man", name: "man", spec: modelSpec("man"), at: [2.2 * Math.sin(-.25), 0, .55 + 2.2 * Math.cos(-.25)],
    heading: Math.PI - .25, mind: CONTEXT.defaultMind("man", { left: "empty", right: "empty" }), orders: () => ({ foes: ["foe"], face: null }),
  });
  try {
    for (const { body, rigid, pose } of foe.built.segments.values()) {
      body.applyImpulse(new Vector3(.8 * Math.sin(42), 0, -.6).scale(3 * rigid.mass), pose.position.clone());
    }
    let kick = null, swung = 0, unswung = 0, most = 0;
    while (world.time < 45) {
      world.step(1);
      const live = man.minded.report.actions.find(({ action }) => action === "low-kick");
      if (live) kick = { swung: kick?.swung || live.stage === "extend" };
      else if (kick) {
        if (kick.swung) swung++;
        unswung = kick.swung ? 0 : unswung + 1;
        most = Math.max(most, unswung);
        kick = null;
      }
    }
    assert.ok(swung > 0, "the case: he kicks the fallen foe");
    assert.ok(most < 5, `he began ${most} kicks in a row and swung none`);
  } finally {
    for (const { body } of [man, foe]) body.dispose();
    world.dispose();
  }
});

/**
 * Off his back he turned to the side he leaned to, or to the other after a stall, wall or no wall. With a wall nearer than his leg
 * is long on that side he never got over: 0 of 18 tries, for 23 of 23 turned away from it. Here he lay 16.5 s.
 */
test("a man on his back beside a wall turns away from it to get up", async () => {
  const world = createWorld(await freshEngine()), wall = { name: "wall", kind: "box", centre: [0, 1.25, -.95], size: [24, 2.5, 1] };
  world.physics.addFixedBox([0, -.5, 0], [30, 1, 30]);
  world.physics.addFixedBox(wall.centre, wall.size);
  const man = enlist(world, {
    id: "man", side: "man", name: "man", spec: modelSpec("man"), at: [0, 0, 0], heading: 40.8, rules: rulebook("arena"),
    senses: createSenses(world), solids: [wall], catalog: CONTEXT.catalog,
    mind: CONTEXT.defaultMind("man", { left: "empty", right: "empty" }), out: () => false,
    orders: () => ({ face: null, move: placeMovement({ x: 0, z: 3 }) }),
  });
  try {
    world.step(60);
    const way = -Math.PI / 2 - .24, head = man.built.segments.get("head").pose.position;
    for (const { body, rigid, pose } of man.built.segments.values()) {
      body.applyImpulse(new Vector3(Math.sin(way), 0, Math.cos(way)).scale(3 * rigid.mass), pose.position.clone());
    }
    let fell = null;
    while (world.time < 25 && !(fell !== null && head.y > 1.3)) {
      world.step(1);
      if (head.y < .6) fell ??= world.time;
    }
    assert.ok(fell !== null, "the case: he goes down");
    assert.ok(world.time - fell < 10, `he lay ${(world.time - fell).toFixed(1)} s beside the wall`);
  } finally {
    man.body.dispose();
    world.dispose();
  }
});

/**
 * Every wall, post, tomb and door ended at the floor's face: a foot driven under its edge was pushed down by it and up by the
 * floor, and held. The Warrior, his foot so caught, tried one turn over and over to get up, a minute and more at a time. A
 * drill's floor is bare.
 */
test("a foot driven under the edge of what stands on the floor comes out", async () => {
  const engine = await freshEngine();
  const floor = { name: "ground", kind: "box", centre: [0, -.5, 0], size: [20, 1, 20] };
  const corners = [0, 1.25].flatMap(y => [[-1, -1], [-1, 1], [1, 1], [1, -1]].map(([x, z]) => [x, y, z]));
  for (const solid of [
    { name: "wall", kind: "box", centre: [0, .625, 0], size: [2, 1.25, 2] },
    { name: "post", kind: "hull", centre: [0, .625, 0], points: corners },
  ]) {
    const { physics } = createWorld(engine);
    addArenaSolids(physics, [floor, solid]);
    const foot = physics.addBody({ position: new Vector3(0, -.04, 1), rotation: Quaternion.Identity() },
      [{ kind: "box", centre: [0, 0, 0], size: [.1, .06, .25] }],
      { mass: 1, centre: [0, 0, 0], moments: [.01, .01, .01], orientation: Quaternion.Identity() });
    for (let step = 0; step < 240; step++) physics.step(1 / 120);
    const { y } = foot.pose.position;
    assert.ok(y > .02, `after 2 s by the ${solid.name} the foot's middle is still at ${y.toFixed(3)} m`);
  }
});

/**
 * The ground a man on his back would turn over was measured about his feet, where his body's frame stands, a leg's length from
 * his hips: a tomb beside his shoulders was not seen, and he turned into it. A drill lays him on an open floor.
 */
test("the ground beside a man on his back is measured about his hips, not his feet", () => {
  const roomTo = turnRoom(modelSpec("man")), rotation = new Quaternion(-Math.SQRT1_2, 0, 0, Math.SQRT1_2);
  const at = (x, y, z) => new Vector3(x, y, z).applyRotationQuaternionToRef(rotation, new Vector3());
  const shoulders = at(0, 1.6, 0), left = at(-1, 0, 0);
  const tomb = { name: "tomb", kind: "box", centre: [left.x * .7, .4, shoulders.z], size: [.6, .8, .3] };
  const view = { root: { position: new Vector3(0, .12, 0), rotation }, senses: { others: [], solids: [tomb] }, legs: { support: { y: 0 } } };
  assert.ok(at(0, 0, 1).y > .9, "the case: he lies face up");
  assert.ok(roomTo(view, "left") < roomTo(view, "right"), "the tomb beside his shoulders leaves less room on that side");
});
