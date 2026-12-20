import test from "node:test";
import assert from "node:assert/strict";
import { modelSpec } from "../src/core/bodies/models.ts";
import { bodyIntersections } from "../src/core/bodies/spec/clearance.ts";
import { jointKinematics } from "../src/core/bodies/build/joint-kinematics.ts";
import { buildBody } from "../src/core/bodies/build/build-body.ts";
import { createWorld } from "../src/core/world/world.ts";
import { createSenses } from "../src/core/world/senses.ts";
import { saveState, loadState } from "../src/core/state.ts";
import { Vector3, Quaternion } from "../src/core/math/vector.ts";
import { freshEngine, coreStand } from "./harness/core-stand.mjs";
import { embody } from "../src/minds/seat/embodiment.ts";
import { createScriptedMind } from "../src/minds/scripted-mind.ts";
import { Pace } from "../src/minds/option/assembly/pace.ts";
import { stockMotor } from "../src/app/registration/stock-motor.ts";
import { SERVO_SECONDS } from "../src/control/body.ts";
import { fitsPaws } from "../src/control/quadruped/fit.ts";
import { VISIBILITY_NAVIGATION } from "../src/skills/locomotion/visibility-navigation/index.ts";
import { bodyClearance } from "../src/skills/locomotion/shared/navigation/sensed-bounds.ts";
import { clearStep } from "../src/skills/locomotion/shared/navigation/clear-step.ts";
import { fallenSolids } from "../src/skills/locomotion/shared/navigation/crowd.ts";
import { walkTerms } from "../src/minds/option/options/places.ts";
import { CLINCHED } from "../src/minds/option/predictions/by-hand.ts";
import { walker } from "../src/minds/option/options/walk.ts";
import { locomotion } from "../src/skills/locomotion/shared/locomotion.ts";
import { orderedIntent } from "../src/minds/ordered.ts";
import { facesTravel } from "../src/skills/framework/intent.ts";
import { releaseCombatApproach } from "../src/minds/command/delivery.ts";
import { CLEARER } from "../src/minds/command/clearer.ts";
import { referenceChamber } from "../src/game/dungeon/reference.ts";
import { dungeonSolids } from "../src/game/dungeon/solids.ts";
import { exitGoal } from "../src/game/dungeon/door-approach.ts";
import { atExit, clearSegment, findPath } from "../src/game/dungeon/map.ts";

/**
 * Same-topology worlds accepted incompatible snapshots, contradicting their public gravity and
 * configured rate; compare the complete destination snapshot after refusal. Every drill's worlds
 * share one configuration, so none loads a save into a world built otherwise.
 */
test("physics refuses different gravity and rate before changing the destination", async () => {
  const engine = await freshEngine();
  const make = (hz, gravity) => {
    const world = engine.createPhysics({ hz, gravity });
    world.addBody({ name: "box", position: new Vector3(0, 2, 0), rotation: Quaternion.Identity() },
      [{ kind: "box", centre: [0, 0, 0], size: [1, 1, 1] }],
      { mass: 1, centre: [0, 0, 0], moments: [1, 1, 1], orientation: Quaternion.Identity() });
    return world;
  };
  const source = make(120, true), destinations = [make(120, false), make(60, true)];
  try {
    const saved = source.save();
    for (const destination of destinations) {
      const before = destination.save();
      assert.throws(() => destination.load(saved));
      assert.deepEqual(destination.save(), before);
    }
  } finally { source.dispose(); for (const world of destinations) world.dispose(); }
});

const q = value => ({ value });
const hull = (centre, turn = Quaternion.Identity()) => ({ kind: "hull", points: [-1, 1].flatMap(x => [-1, 1].flatMap(y => [-1, 1].map(z => {
  const point = new Vector3(x, .3 * y, .4 * z).applyRotationQuaternionToRef(turn, new Vector3()).addInPlace(new Vector3(...centre));
  return q([point.x, point.y, point.z]);
}))) });

/**
 * Face distances rejected a clear capsule at a hull corner, and face normals missed separated
 * rotated hull edges; retain intersecting controls beside the observed fixtures. Drills build the
 * stock bodies, whose shapes never meet corner to capsule or edge to rotated edge like these.
 */
test("convex clearance separates rounded corners and edge-cross-edge hulls", () => {
  const cube = { kind: "hull", points: [-1, 1].flatMap(x => [-1, 1].flatMap(y => [-1, 1].map(z => q([x, y, z])))) };
  const spec = (a, b) => ({ joints: [], segments: [{ name: "a", shape: a }, { name: "b", shape: b }] });
  assert.deepEqual(bodyIntersections(spec(cube, { kind: "sphere", centre: q([1.8, 1.8, 0]), radius: q(1) })), []);
  assert.deepEqual(bodyIntersections(spec(cube, { kind: "sphere", centre: q([1.6, 1.6, 0]), radius: q(1) })), ["a intersects b"]);
  const capsule = radius => ({ kind: "capsule", from: q([1.8, 1.8, -2]), to: q([1.8, 1.8, 2]), radius: q(radius) });
  assert.deepEqual(bodyIntersections(spec(cube, capsule(1))), []);
  assert.deepEqual(bodyIntersections(spec(cube, capsule(1.2))), ["a intersects b"]);
  const centre = [-.021448899991810322, -.9001908836886287, -.4753047737292945];
  const turn = new Quaternion(.5892599642047703, -.2511914421872364, .6865959021783768, -.34389187409584154);
  assert.deepEqual(bodyIntersections(spec(hull([0, 0, 0]), hull(centre, turn))), []);
  assert.deepEqual(bodyIntersections(spec(hull([0, 0, 0]), hull([0, 0, 0], turn))), ["a intersects b"]);
});

/**
 * A two-axis frame accepted diagonal second axes because each axis was checked only against its
 * own copy. Every stock joint's axes are square, so no drill builds one that is not.
 */
test("two-freedom joints refuse nonorthogonal axes", () => {
  const original = modelSpec("man").joints.find(joint => joint.dofs.length === 2);
  assert.ok(original, "the fixture needs a joint with exactly two freedoms");
  const changed = { ...original, dofs: original.dofs.map((dof, i) => ({ ...dof, axis: { ...dof.axis, value: i === 0 ? [1, 0, 0] : [1, 1, 0] } })) };
  assert.throws(() => jointKinematics(changed));
  assert.equal(jointKinematics(original).dofs.length, 2);
});

/**
 * A second allocation failure left the first rigid body without a returned owner. No drill's
 * allocation fails partway through a body.
 */
test("failed body construction removes every completed segment", async () => {
  const world = createWorld(await freshEngine());
  const add = world.physics.addBody.bind(world.physics), remove = world.physics.removeBody.bind(world.physics);
  let made = 0, removed = 0;
  const failure = new Error("second segment failed");
  world.physics.addBody = (...args) => { if (made === 1) throw failure; const body = add(...args); made++; return body; };
  world.physics.removeBody = body => { removed++; remove(body); };
  try {
    assert.throws(() => buildBody(modelSpec("man"), world, { position: [0, 0, 0] }), error => error === failure);
    assert.deepEqual({ made, removed }, { made: 1, removed: 1 });
  } finally { world.dispose(); }
});

/**
 * Inherited object keys prevented valid body identifiers from entering the senses; restore and
 * compare their complete saved frames. Every drill's bodies are named by plain ids.
 */
test("senses admit opaque prototype names and restore their complete frames", async () => {
  const stand = await coreStand(modelSpec("man")), hub = createSenses(stand.world);
  try {
    const readers = ["constructor", "__proto__"].map(id => hub.add({ id, side: id, built: stand.built, out: () => false }));
    assert.deepEqual(readers.map(read => read().others.map(other => other.id)), [["__proto__"], ["constructor"]]);
    const saved = saveState(hub.state);
    stand.step();
    loadState(hub.state, saved); hub.show();
    assert.deepEqual(saveState(hub.state), saved);
    hub.remove("constructor");
    assert.deepEqual(readers[1]().others, []);
  } finally { hub.dispose(); stand.dispose(); }
});

/**
 * A mind's senses of another body carried that body's character's skills (`BodySpec.skills` in
 * `BodySense.spec`), so a mind could read which variation a foe held; no drill shows a mind not
 * reading it. Compare the whole sensed spec with the built one less its skills.
 */
test("a sensed body shows its spec but never the skills its character holds", async () => {
  const stand = await coreStand(modelSpec("man")), hub = createSenses(stand.world);
  try {
    const { skills, ...seen } = stand.built.spec;
    assert.ok(skills?.length > 0, "the fixture's body holds no skills, so the senses could show none");
    const [one, other] = ["one", "other"].map(id => hub.add({ id, side: id, built: stand.built, out: () => false }));
    for (const read of [one, other]) assert.deepEqual({ ...read().others[0].spec }, seen);
    assert.equal(one().others[0].spec, other().others[0].spec);
  } finally { hub.dispose(); stand.dispose(); }
});

/**
 * Fit accepted an absent declared endpoint and refused a valid renamed one. Every stock body's
 * paws name their endpoints as declared, so no drill builds either.
 */
test("paw admission consumes its declared support point and patch", () => {
  const stock = modelSpec("reptile");
  const spec = structuredClone(stock), paw = spec.ends.find(end => end.kind === "paw");
  assert.ok(paw, "the fixture needs a declared paw");
  paw.point = "missing";
  assert.notEqual(fitsPaws(spec), null);
  const segment = spec.segments.find(segment => segment.name === paw.segment);
  segment.points.contact = segment.points.sole; delete segment.points.sole; paw.point = "contact";
  assert.equal(fitsPaws(spec), null);
});

/**
 * Command equality dropped consumed response, firm, unbend, origin and drift fields before the
 * real motor received them. A drill's goals change many fields at once, so one field dropped
 * moves little there; this changes each alone.
 */
test("command layers deliver changed tracking, bracing and moving-frame goals", async () => {
  const stand = await coreStand(modelSpec("man")), received = [], stock = stockMotor();
  // The motor the layers make, kept so that the test can read which goal its effector's path follows.
  let made = null;
  const motor = { ...stock, make(...args) { made = stock.make(...args); return made; } };
  const embodied = embody(stand.built, stand.world, own => createScriptedMind(own, { servoSeconds: SERVO_SECONDS, motor }, stand.world));
  try {
    const body = embodied.made.mind.body, segment = "hand.right", [point, at] = Object.entries(body.view.effectors[segment].points)[0];
    let goal = { kind: "point", places: [{ point, position: [at.x, at.y, at.z] }], seconds: .2, path: 0 };
    const changes = [{}, { response: .1 }, { firm: true }, { unbend: true }, { origin: [.01, 0, 0] }, { drift: [.1, 0, 0] }];
    let index = 0;
    const goals = changes.map(change => Object.assign(goal = { ...goal }, change));
    embodied.made.mind.drive(() => ({ posture: {}, pushes: [], balance: null, effectors: { [segment]: goals[Math.min(index++, goals.length - 1)] } }));
    for (let step = 0; step < goals.length + body.delay; step++) {
      stand.step(1);
      const followed = made.state.effectors[segment].goal;
      if (followed && followed !== received.at(-1)) received.push(followed);
    }
    assert.deepEqual(received, goals);
  } finally { embodied.dispose(); stand.dispose(); }
});

/**
 * Aliased remembered orders hid a provider's pace change and delayed the next decision. A
 * drill's orders are made anew each time, so none reuses its object.
 */
test("pacing detects changed orders from a provider reusing its object", () => {
  const view = { time: 0, resumed: false, senses: {} }, orders = { face: null, pace: 1 };
  const pace = new Pace(10, 0, () => orders);
  assert.notEqual(pace.since(view, 1 / 120, 0, Infinity), null, "its first decision is due at once");
  view.time = 1 / 120; orders.pace = 0;
  assert.notEqual(pace.since(view, 1 / 120, 0, Infinity), null, "changed orders make a decision due off its phase");
});

/**
 * Valid zero pace hung the pressure loop; tiny positive pace made its work unbounded. No drill
 * orders a pace of none or near none.
 */
test("walk pricing refuses zero pace and bounds tiny-pace pressure sampling", () => {
  let samples = 0;
  const spec = modelSpec("man"), gait = { name: "walk" };
  const pressure = { peak: 0, latency: 0, priced: "none", dealt: () => 0, edge: () => 0, atCarriage() { return this; }, cached() { return this; } };
  const at = { where: { x: 0, z: 0, face: 0 }, apart: 1, range: 1, grace: 0,
    focus: { centre: new Vector3(1, 0, 0), velocity: new Vector3(), segments: new Map(), spec },
    orders: { pace: 0, face: null }, predictions: { pressure, danger: { life: 0 }, turns: 0, steps: () => ({ x: 0, z: 0 }) }, sight: { legs: { envelope: null, limitsOf: () => null }, report: { legs: { heading: 0 } }, view: { legs: { centre: new Vector3() } } } };
  const spot = { x: 0, z: 1, face: 0 }, walk = walker(spec, "speed", null);
  assert.equal(walkTerms(at, spot, gait, walk, CLINCHED), null);
  at.orders.pace = 1e-12;
  Object.defineProperty(at.focus, "centre", { get() { samples++; return new Vector3(1, 0, 0); } });
  const terms = walkTerms(at, spot, gait, walk, CLINCHED);
  assert.ok(terms && Number.isFinite(terms.duration));
  assert.ok(samples < 100, `a walk at a tiny pace sampled the focus ${samples} times`);
});

/**
 * A fixed world height made an elevated fallen body disappear from navigation at its supporting
 * level. Drills fall on one floor level.
 */
test("fallen footprints retain observed elevation through navigation memory", () => {
  const spec = modelSpec("man"), segment = spec.segments[0];
  const other = { id: "fallen", down: true, out: false, spec, centre: new Vector3(0, 2.2, 0),
    segments: new Map([[segment.name, { centre: new Vector3(0, 2.2, 0), position: new Vector3(0, 2.2, 0), rotation: Quaternion.Identity() }]]) };
  const solids = fallenSolids({ others: [other] }, null, new Map());
  assert.equal(solids.length, 1);
  assert.ok(solids[0].centre[1] - solids[0].size[1] / 2 > 1, "the observed elevated body must stay above the lower floor");
});


/** The gait every navigation fixture below walks by: no envelope, a metre to stop, no lag. */
const NAVIGATING = Object.freeze({ envelope: null, stops: [{ below: Infinity, lag: 0, rates: [{ stopping: 1, past: 0 }] }] });

/** Asserts each leg of `route` from `from` clears `solids` for `spec`'s body (`clearStep`). */
function assertClearRoute(route, from, spec, solids) {
  let previous = [from.x, 1, from.z];
  for (const point of route) {
    const next = [point.x, 1, point.z];
    assert.ok(clearStep(previous, next, bodyClearance(spec), solids), `the route's leg to (${point.x}, ${point.z}) must clear the solids`);
    previous = next;
  }
}

/**
 * Reproduce a dragged destination clearing the navigation report during an unavailable movement
 * step. Check the updated route around a wall and suppressed movement together; skill drills do
 * not check paths reported between movement steps. On seed 10 in the Crypt, retargeting
 * a route around a corner also overwrote the end of the previously published route.
 */
test("a changed destination retains a planned route while locomotion is unavailable", () => {
  const navigation = VISIBILITY_NAVIGATION.make(modelSpec("man"), VISIBILITY_NAVIGATION.defaults),
    solids = [{ name: "wall", kind: "box", centre: [0, 1, 3], size: [2, 2, 2] }],
    sight = { view: { time: 0, legs: { centre: { x: 0, y: 1, z: 0 }, velocity: { x: 0, y: 0, z: 0 } },
      senses: { side: "party", others: [], solids } }, report: { legs: { heading: 0 } } },
    request = x => ({ kind: "place", points: [{ x, z: 6 }], near: .1 });
  navigation.step({ sight, request: request(0), gait: NAVIGATING, ceiling: 1, dt: 1 / 120, available: true });
  const published = navigation.report, before = structuredClone(published);
  assert.ok(published.route.length > 1, "fixture must route around the wall");
  sight.view.time += 1 / 120;
  navigation.step({ sight, request: request(.1), gait: NAVIGATING, ceiling: 1, dt: 1 / 120, available: true });
  assert.deepEqual(navigation.report.route.at(-1), { x: .1, z: 6 });
  assert.deepEqual(published, before, "the earlier report must still describe the original route");
  sight.view.time += 1 / 120;
  assert.deepEqual(navigation.step({ sight, request: request(1), gait: NAVIGATING, ceiling: 1, dt: 1 / 120, available: false }), { move: null, face: null });
  assert.equal(navigation.report.status, "unavailable");
  const route = navigation.report.route;
  assert.ok(route.length > 1, "unavailability must not erase the new geometric plan");
  assert.deepEqual(route.at(-1), { x: 1, z: 6 });
  assertClearRoute(route, { x: 0, z: 0 }, modelSpec("man"), solids);
});


/**
 * The Level-clearer ignored commands, ran a solo fighter past every enemy to the exit and
 * stopped targeting a living foe after a long fall. It also held a strike position where
 * clicking the fallen skeleton would let the Warrior move in and finish it. Against a
 * standing foe it forced high strikes and replaced the Mind's choice of footing.
 * A skill drill has neither a level objective nor a player interrupting a Commander's plan.
 */
test("a solo Level-clearer fights between orders and hands back on arrival or cancellation", () => {
  const map = referenceChamber();
  const level = { objective: "battle", look() {}, sees: () => true, fits: () => true, passes: () => true, frontier: () => null,
    exit: (at, radius) => exitGoal(map, new Set(), at, radius) };
  const team = CLEARER.create({ level }, CLEARER.defaults);
  const hero = { id: "hero", at: map.start, fighting: true, fixed: false, vitality: 1, reach: 1.8, radius: .35, navigation: null };
  const others = map.spawns.map((at, i) => ({ id: String(i), at, fighting: true, down: false, life: 1 }));
  const view = { time: 0, look: true, members: [hero], others, lead: null };
  const decide = () => team.decide(view).orders.get(hero.id);
  const fighting = decide();
  assert.ok(others.some(foe => foe.id === fighting.foe), "must engage a skeleton despite the odds");
  view.look = false;
  team.hear({ kind: "hold" }, view);
  assert.deepEqual(decide().move.points, [map.start]);
  team.hear({ kind: "stop" }, view);
  assert.deepEqual(decide(), fighting);
  const destination = { x: 9, z: 7 };
  team.hear({ kind: "go", destination }, view);
  const moving = decide();
  assert.deepEqual(moving.move.points, [destination]);
  assert.equal(moving.foe, undefined);
  hero.at = destination;
  const resumed = decide();
  assert.ok(others.some(foe => foe.id === resumed.foe));
  const target = others.find(foe => foe.id !== resumed.foe);
  team.hear({ kind: "attack", foe: target.id }, view);
  assert.equal(decide().foe, target.id);
  target.fighting = false;
  view.look = true;
  assert.deepEqual(decide(), resumed);
  for (const foe of others) {
    foe.fighting = foe.id === resumed.foe;
  }
  const fallen = others.find(foe => foe.fighting);
  fallen.at = { x: hero.at.x + 1, z: hero.at.z };
  const high = { kind: "mark", mark: "high" };
  hero.kit = [{ regions: [high] }];
  hero.menu = [{ foe: fallen.id, region: high, readiness: { kind: "position" }, spot: { ...hero.at, face: 0, near: .1 } }];
  const engage = decide();
  assert.deepEqual(releaseCombatApproach(engage, hero.at, fallen, level), { foe: fallen.id, face: { x: 1, z: 0 } });
  fallen.down = true;
  const finish = decide();
  assert.deepEqual(finish, engage);
  team.hear({ kind: "attack", foe: fallen.id }, view);
  assert.deepEqual(decide(), finish, "leave the same footwork as an explicit attack");
  team.hear({ kind: "stop" }, view);
  decide();
  view.time += 60;
  assert.deepEqual(decide(), finish, "the last skeleton is still alive");
  fallen.fighting = false;
  dungeonSolids(map).updateDoors({ actors: [hero.at], enemiesAlive: false });
  assert.deepEqual(decide().move.points, [map.exit]);
});

/**
 * On seed 858824858 the Warrior tried to line up a kick through the sarcophagus. The
 * navigator alone could find a path, but a strike could replace that walk before the turn.
 */
test("the Level-clearer walks around solid cover before resuming a ground attack", () => {
  const map = referenceChamber(858824858);
  const level = { objective: "battle", look() {}, sees: () => true, exit: () => null,
    passes: (a, b, radius) => clearSegment(map, a, b, radius, true),
    route: (a, b, radius) => findPath(map, a, b, radius) };
  const team = CLEARER.create({ level }, CLEARER.defaults);
  const hero = { id: "hero", at: { x: 12.63, z: 4.87 }, fighting: true, vitality: 1, reach: 1.8, radius: .35, navigation: null };
  const foe = { id: "enemy-0", at: { x: 10.93, z: 7.08 }, fighting: true, down: true };
  const view = { time: 0, look: true, members: [hero], others: [foe], lead: null };
  const decide = () => team.decide(view).orders.get(hero.id);
  assert.equal(level.passes(hero.at, foe.at, 0), false, "the sarcophagus must block the direct approach");
  const walk = decide();
  assert.equal(walk.foe, undefined);
  assert.equal(walk.firm, true);
  assert.equal(walk.move.kind, "place");
  const corner = walk.move.points[0];
  assert.ok(level.passes(hero.at, corner, hero.radius));
  assert.ok(level.passes(corner, foe.at, hero.radius));
  hero.at = corner;
  assert.equal(decide().foe, foe.id);
  hero.at = { x: 11.44, z: 5.93 };
  foe.at = { x: 11.194, z: 7.19 };
  assert.ok(level.passes(hero.at, foe.at, 0) && !level.passes(hero.at, foe.at, hero.radius));
  assert.equal(decide().foe, foe.id, "the fighter can strike past the edge without walking into its target");
});

/**
 * On 271828 the finisher stood between two defeated foes and kept retrying the same
 * blocked exit. A duel has no next opponent or exit to reach past the first body.
 */
test("the Level-clearer tries the other fallen body's clearance if the first walk fails", () => {
  const map = referenceChamber();
  const level = { objective: "battle", look() {}, sees: () => true, exit: () => map.exit };
  const team = CLEARER.create({ level }, CLEARER.defaults);
  const hero = { id: "hero", at: { x: 12.4, z: 8.12 }, fighting: true, vitality: .88, reach: 1.8, radius: .35,
    navigation: { status: "stopped", request: null } };
  const others = [{ id: "left", at: { x: 11.26, z: 7.62 } }, { id: "right", at: { x: 13.28, z: 7.41 } }]
    .map(body => ({ ...body, fighting: false, down: true, life: 0 }));
  const view = { time: 0, look: true, members: [hero], others, lead: null };
  const decide = () => team.decide(view).orders.get(hero.id);
  const first = decide();
  assert.equal(first.move.by, "right");
  hero.navigation = { status: "unreachable", request: first.move };
  const retry = decide();
  assert.deepEqual(retry, { move: { ...first.move, points: [map.exit], by: "left" }, face: null, firm: true });
  hero.navigation = { status: "moving", request: retry.move };
  assert.deepEqual(decide(), retry);
});

/**
 * A nearby combatant opened Rootbound's door during the fight and the final blow ended the
 * level inside the room. From beside the wall the Warrior then failed to find the way out.
 * Combat drills have neither door colliders nor a crossing to check.
 */
test("the last kill opens the battle gate and only crossing it finishes the level", () => {
  const map = referenceChamber();
  const level = dungeonSolids(map);
  const gate = map.doors[map.battle.exitDoor];
  const before = { x: gate.point.x, z: gate.point.z - .5 };
  const after = { x: gate.point.x, z: gate.point.z + .5 };
  const closed = level.sensedSolids.length;
  level.updateDoors({ actors: [before], enemiesAlive: true });
  assert.equal(gate.open, false);
  assert.equal(atExit(map, after), false);
  level.updateDoors({ actors: [map.start], enemiesAlive: false });
  assert.equal(gate.open, true);
  assert.equal(level.sensedSolids.length, closed - 1);
  assert.equal(atExit(map, before), false);
  assert.equal(atExit(map, after), true);
  const beside = { x: 12.42, z: 12.69 };
  const step = exitGoal(map, new Set(), beside, .35);
  assert.equal(clearSegment(map, beside, map.exit, .35, true), false, "the wall must cut off a direct walk");
  assert.ok(clearSegment(map, beside, step, .35, true));
  assert.deepEqual(exitGoal(map, new Set(), step, .35), map.exit);
});

/**
 * Rootbound's sarcophagus separated bodies already within melee range, but delivery dropped the
 * approach and navigation reported arrival. Check that the order remains active and its route
 * reaches an unobstructed attack spot; open-ground skill drills do not exercise this handoff.
 */
test("a combat approach stays routed until the target is unobstructed", () => {
  const map = referenceChamber(), solids = dungeonSolids(map).sensedSolids;
  const from = { x: 12.8, z: 5.65 }, target = { id: "hero", at: { x: 12.8, z: 7.44 } };
  const move = { kind: "range", focus: target.id, near: 1.44, far: 1.8 }, orders = { foe: target.id, move, face: null };
  const ground = { passes: (from, to, radius) => clearSegment(map, from, to, radius, true) };
  assert.equal(ground.passes(from, target.at, 0), false, "the sarcophagus must separate the bodies within melee range");
  assert.equal(releaseCombatApproach(orders, from, target, ground), orders, "an obstructed approach must stay ordered");
  const navigation = VISIBILITY_NAVIGATION.make(modelSpec("skeleton"), VISIBILITY_NAVIGATION.defaults);
  const sight = { view: { time: 0, legs: { centre: new Vector3(from.x, 1, from.z), velocity: new Vector3(), support: new Vector3() },
    senses: { side: "enemy", solids, others: [{ id: target.id, side: "party", spec: modelSpec("man"),
      centre: new Vector3(target.at.x, 1, target.at.z), velocity: new Vector3(), out: false, down: false, segments: new Map() }] } },
    report: { legs: { heading: 0 } } };
  navigation.step({ sight, request: move, gait: NAVIGATING, ceiling: 1, dt: 1 / 120, available: true });
  assert.equal(navigation.report.status, "moving");
  const route = navigation.report.route;
  assert.ok(route.length > 1, "the approach must go around the sarcophagus");
  assert.ok(ground.passes(route.at(-1), target.at, 0), "the chosen spot must expose the target");
  assertClearRoute(route, from, modelSpec("skeleton"), solids);
  assert.deepEqual(releaseCombatApproach(orders, route.at(-1), target, ground), { foe: target.id, face: null });
});

/**
 * A punch-position trace retained an unreachable route after its requested spot changed. Reproduce
 * a spot moving from a wall's clearance into open ground without moving the walker; a
 * successful-route tracking check cannot expose a cached failure.
 */
test("a moved destination retries an unreachable route within the tracking distance", () => {
  const navigation = VISIBILITY_NAVIGATION.make(modelSpec("man"), VISIBILITY_NAVIGATION.defaults);
  const solids = [{ name: "wall", kind: "box", centre: [0, 1, 3], size: [2, 2, 2] }];
  const sight = { view: { time: 0, legs: { centre: new Vector3(0, 1, 0), velocity: new Vector3() },
    senses: { side: "party", others: [], solids } }, report: { legs: { heading: 0 } } };
  const request = z => ({ kind: "place", points: [{ x: 0, z }], near: .04 });
  navigation.step({ sight, request: request(1.8), gait: NAVIGATING, ceiling: 1, dt: 1 / 120, available: true });
  assert.equal(navigation.report.status, "unreachable", "the first spot must not fit in front of the wall");
  sight.view.time += 1 / 120;
  const step = navigation.step({ sight, request: request(1.55), gait: NAVIGATING, ceiling: 1, dt: 1 / 120, available: true });
  assert.equal(navigation.report.status, "moving");
  assert.deepEqual(navigation.report.route, [{ x: 0, z: 1.55 }]);
  assert.ok(step.move, "the changed reachable destination must receive a walk");
});

/**
 * Updating the facing before converting the moving-frame velocity rotated a fixed world order.
 * Compare the complete balance command during the observed simultaneous walk and turn; movement
 * drills hide the small per-step rotation.
 */
test("walking preserves requested world velocity while facing turns", () => {
  // An envelope that walks anywhere up to 10 m/s and turns 1 rad/s, so the heading turns over steps.
  const quantity = (value) => ({ value });
  const envelope = { ways: { forward: quantity(10), right: quantity(10), back: quantity(10), left: quantity(10) },
    turns: [{ speed: quantity(10), turn: quantity(1) }], tried: null };
  const feet = [{ end: { name: "foot.left", segment: "foot.left" }, side: "left" },
    { end: { name: "foot.right", segment: "foot.right" }, side: "right" }];
  const legs = locomotion(feet, envelope, {});
  const dt = 1 / 120;
  const view = { time: 1, born: 0, standing: 1, root: { rotation: Quaternion.Identity() },
    balance: { phase: "stand", centre: new Vector3(0, 1, 0), support: new Vector3(),
      place: new Vector3(), plan: new Vector3(0, 1, 0), velocity: new Vector3() } };
  legs.resume(view);
  const result = legs.goal(view, { walk: [1, 0], face: Math.PI / 2, height: 1 }, dt);
  assert.ok(legs.heading > 0, "fixture must turn its facing during a moving step");
  assert.deepEqual(result, { kind: "balance", goal: { feet: ["foot.left", "foot.right"], centre: null,
    height: 1, heading: dt, walk: [0, 1] } });
});

/**
 * A short backing correction faced its route and stopped facing away; preserving explicit facing
 * for an entire trip also prevented the forward-only run from running to a distant place. Punch
 * drills cover the short correction but never the long trip's route-facing policy.
 */
test("ordered facing keeps route facing on a long trip and takes over before stopping", () => {
  const sight = { report: { legs: { heading: 0 } } }, face = { x: 0, z: 1 };
  for (const move of [{ kind: "place", points: [{ x: 0, z: -10 }], near: .04 },
    { kind: "range", focus: "foe", near: 1, far: 2 }]) {
    const intent = orderedIntent(sight, { move, face }, {});
    assert.equal(intent.face, 0);
    assert.equal(facesTravel(intent.travelFacing, 10), true, "a long trip must still face forward so the run can run");
    assert.equal(facesTravel(intent.travelFacing, .354), false, "the observed short backing correction must keep facing its target");
    assert.equal(facesTravel(intent.travelFacing, 0), false, "arrival must retain the ordered facing");
    const unasked = orderedIntent(sight, { move, face: null }, {});
    assert.equal(facesTravel(unasked.travelFacing, .354), true, "with no facing ordered, short travel still faces its route");
  }
  const direct = orderedIntent(sight, { move: { kind: "direct", direction: { x: 0, z: -1 } }, face }, {});
  assert.equal(facesTravel(direct.travelFacing), false, "an explicit facing on a direction walk remains explicit");
});
