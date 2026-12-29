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
import { bodyClearance, stepObstacle } from "../src/skills/locomotion/shared/navigation/sensed-bounds.ts";
import { navigationPath } from "../src/skills/locomotion/shared/navigation/route-search.ts";
import { clearStep, footprints, keepOut } from "../src/skills/locomotion/shared/navigation/clear-step.ts";
import { groundRoute } from "../src/skills/perception/downed/route.ts";
import { fallenSolids } from "../src/skills/locomotion/shared/navigation/crowd.ts";
import { approachSpot, heldBeside, windowSpot } from "../src/skills/intent/action-window.ts";
import { legSwing } from "../src/skills/strikes/low-kick/leg-swing.ts";
import { LOW_KICK_PATH } from "../src/skills/strikes/low-kick/kick.ts";
import { strike } from "../src/minds/option/options/strike.ts";
import { walkTerms } from "../src/minds/option/options/places.ts";
import { CLINCHED } from "../src/minds/option/predictions/by-hand.ts";
import { walker } from "../src/minds/option/options/walk.ts";
import { locomotion } from "../src/skills/locomotion/shared/locomotion.ts";
import { orderedIntent } from "../src/minds/ordered.ts";
import { facesTravel } from "../src/skills/framework/intent.ts";
import { MOB } from "../src/minds/command/mob.ts";
import { INDEPENDENT } from "../src/minds/command/independent.ts";
import { stoppingWithin } from "../src/skills/locomotion/shared/travel.ts";
import { createTeam } from "../src/minds/command/team.ts";
import { CLEARER } from "../src/minds/command/clearer.ts";
import { referenceChamber } from "../src/game/dungeon/reference.ts";
import { dungeonSolids } from "../src/game/dungeon/solids.ts";
import { atExit, clearSegment, knownExit } from "../src/game/dungeon/map.ts";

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
    orders: { pace: 0, face: null }, predictions: { pressure, danger: { life: 0 }, turned: () => 0, steps: () => ({ x: 0, z: 0 }) }, sight: { legs: { envelope: null, limitsOf: () => null }, report: { legs: { heading: 0 } }, view: { legs: { centre: new Vector3() } } } };
  const spot = { x: 0, z: 1, face: 0 }, walk = walker(spec, "speed", null, "body");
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


/** A walk into a window asked for facing 0, on `side`, by the clearance `navigation` gives. */
const placed = (navigation, side, kept = null) => ({ heading: 0, side, clearance: navigation, round: "body", kept, going: null });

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
    exit: () => knownExit(map, new Set()) };
  const team = createTeam(level, CLEARER.create(level, CLEARER.defaults));
  const hero = { id: "hero", at: map.start, fighting: true, fixed: false, vitality: 1, radius: .35, navigation: null };
  const others = map.spawns.map((at, i) => ({ id: String(i), at, fighting: true, down: false, life: 1 }));
  const view = { time: 0, look: true, members: [hero], others, lead: null };
  const decide = () => team.step(view).orders.get(hero.id);
  const fighting = decide();
  assert.ok(others.some(foe => fighting.foes.includes(foe.id)), "must engage a skeleton despite the odds");
  view.look = false;
  team.hear({ kind: "hold" }, view);
  assert.deepEqual(decide().move.points, [map.start]);
  team.hear({ kind: "stop" }, view);
  assert.deepEqual(decide(), fighting);
  const destination = { x: 9, z: 7 };
  team.hear({ kind: "go", destination }, view);
  const moving = decide();
  assert.deepEqual(moving.move.points, [destination]);
  assert.equal(moving.foes, undefined);
  hero.at = destination;
  const resumed = decide();
  assert.ok(others.some(foe => resumed.foes.includes(foe.id)));
  const target = others.find(foe => !resumed.foes.includes(foe.id));
  team.hear({ kind: "attack", foe: target.id }, view);
  assert.deepEqual(decide(), { foes: [target.id], face: null });
  const choice = { skill: "straight-punch", limb: "hand.right", region: { kind: "mark", mark: "high" } };
  team.hear({ kind: "attack", foe: target.id, ...choice }, view);
  assert.deepEqual(decide(), { foes: [target.id], face: null, ...choice });
  target.fighting = false;
  assert.deepEqual(decide(), resumed, "hand back on defeat even between looks");
  view.look = true;
  for (const foe of others) {
    foe.fighting = resumed.foes.includes(foe.id);
  }
  const fallen = others.find(foe => foe.fighting);
  fallen.at = { x: hero.at.x + 1, z: hero.at.z };
  const high = { kind: "mark", mark: "high" };
  hero.kit = [{ regions: [high] }];
  hero.menu = [{ foe: fallen.id, region: high, readiness: { kind: "position" }, spot: { ...hero.at, face: 0, near: .1 } }];
  const engage = decide();
  assert.deepEqual(engage, { foes: [fallen.id], face: null });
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
 * In the two-Warrior party on 858824858, ordering just the leader to hold made the
 * companion abandon its assigned foe between looks. A duel has no second member.
 */
test("a selected member's hold leaves the companion's assignment alone", () => {
  const level = { objective: "battle", look() {}, sees: () => true, exit: () => null };
  const team = createTeam(level, CLEARER.create(level, CLEARER.defaults));
  const members = ["hero", "ally"].map((id, i) => ({
    id, at: { x: -i, z: 0 }, fighting: true, fixed: false, vitality: 1, radius: .35, navigation: null,
  }));
  const others = [1, 3].map(x => ({ id: String(x), at: { x, z: 0 }, fighting: true, down: false, life: 1 }));
  const view = { members, others, time: 0, look: true, lead: null };
  const first = team.step(view).orders;
  assert.deepEqual(first, new Map([["hero", { foes: ["1"], face: null }], ["ally", { foes: ["3"], face: null }]]));
  view.look = false;
  team.hear({ kind: "select", members: ["hero"] }, view);
  team.hear({ kind: "hold" }, view);
  const holding = team.step(view).orders;
  assert.deepEqual(holding.get("hero").move.points, [members[0].at]);
  assert.deepEqual(holding.get("ally"), first.get("ally"));
  team.hear({ kind: "stop" }, view);
  assert.deepEqual(team.step(view).orders, first);
});

/**
 * The Commander ordered combat footwork across the sarcophagus on 858824858. The
 * enemy Mob also prescribed a ring of attack positions. A duel cannot expose both
 * the obstruction and several attackers, or distinguish their orders from the Mind's.
 */
test("autonomous engagement assigns only foes even across cover and in a group", () => {
  const map = referenceChamber(858824858);
  const level = { objective: "battle", look() {}, sees: () => true, exit: () => null };
  const foe = { id: "foe", at: { x: 10.93, z: 7.08 }, fighting: true, down: true };
  const members = [12.63, 13.5].map(x => ({ id: String(x), at: { x, z: 4.87 }, fighting: true, vitality: 1,
    navigation: null, get menu() { assert.fail("an autonomous policy read the strike menu"); } }));
  assert.equal(clearSegment(map, members[0].at, foe.at, 0, true), false, "the sarcophagus must block the direct approach");
  const view = { time: 0, look: true, members, others: [foe], lead: null };
  for (const entry of [CLEARER, MOB, INDEPENDENT]) {
    const team = createTeam(level, entry.create(level, entry.defaults));
    for (const down of [false, true]) {
      foe.down = down;
      assert.deepEqual(team.step(view).orders, new Map(members.map(m => [m.id, { foes: [foe.id], face: null }])));
    }
  }
});

/**
 * A member given one foe at a time cannot turn from a fallen one to another beside it. A duel has no second foe to share out.
 */
test("a Commander set to more foes shares them out until each is someone's", () => {
  const level = { objective: "battle", look() {}, sees: () => true, exit: () => null };
  const others = [1, 2, 3].map(x => ({ id: String(x), at: { x, z: 0 }, fighting: true, down: false }));
  const given = (entry, foes, count) => {
    const members = ["hero", "ally"].slice(0, count).map((id, i) => ({ id, at: { x: -i, z: 0 }, fighting: true, vitality: 1, navigation: null }));
    const team = createTeam(level, entry.create(level, { ...entry.defaults, foes }));
    return [...team.step({ time: 0, look: true, members, others, lead: null }).orders.values()].map(orders => orders.foes);
  };
  for (const entry of [CLEARER, MOB]) {
    assert.deepEqual(given(entry, 1, 1), [["1"]]);
    assert.deepEqual(given(entry, 2, 1), [["1", "2"]]);
    assert.deepEqual(given(entry, 9, 1), [["1", "2", "3"]]);
    assert.deepEqual(given(entry, 9, 2), [["1", "3"], ["2"]]);
    assert.equal(entry.faults({ ...entry.defaults, foes: 0 }).length, 1);
  }
});

/**
 * A nearby combatant opened Rootbound's door during the fight and the final blow ended the
 * level inside the room. Combat drills have neither door colliders nor a crossing to check.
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
});

/**
 * The Rootbound Crypt cleared, the Warrior beside its wall did not get out: once he stopped there, and on seed 1245 he was sent to
 * a place before the gate that a dead skeleton lay on, and stood until the clock ran out. No drill has a level to leave.
 */
test("the way out of a cleared level is one the walk reaches, past the wall and a skeleton before the gate", async () => {
  await import("./harness/preload-data.mjs");
  const [{ createDungeonRun }, { CONTEXT }] = await Promise.all([import("../src/game/dungeon/run.ts"), import("../src/app/node/context.ts")]);
  const man = modelSpec("man"), spec = modelSpec("skeleton"), radius = bodyClearance(man) + .08;
  const segments = new Map(Object.entries({ "hand.left": [8.46, .03, 11.52], "foot.left": [9.01, .1, 11.92], "hand.right": [8.21, .04, 12.1],
    "forearm.right": [8.37, .03, 12.26] }).map(([part, at]) => {
    const centre = new Vector3(...at);
    return [part, { centre, position: centre, rotation: Quaternion.Identity() }];
  }));
  const fallen = fallenSolids({ others: [{ id: "lying", down: true, out: true, spec, centre: new Vector3(8.64, .19, 11.94), segments }] }, null, new Map());
  const engine = await freshEngine();
  for (const [start, lying] of [[{ x: 7.2, z: 12.98 }, fallen], [{ x: 12.42, z: 12.69 }, []]]) {
    const layout = { ...referenceChamber(), start, spawns: [] };
    layout.doors[0].open = true;
    assert.equal(clearSegment(layout, start, layout.exit, radius, true), false, "the wall must cut off a direct walk");
    const run = createDungeonRun({ engine, seed: 1, layout }, CONTEXT);
    try {
      const asked = () => run.hero.fighter.minded.report.navigation?.request;
      while (!asked() && run.clock < 2) run.step();
      assert.equal(asked()?.kind, "place", "the Warrior must have set out");
      const { points } = asked();
      const solids = footprints([...run.hero.fighter.body.commanded.view.senses.solids, ...lying], 1);
      const route = navigationPath(start, points.at(-1), solids, radius);
      assert.ok(route.length, `no way from (${start.x}, ${start.z}) to (${points.at(-1).x}, ${points.at(-1).z})`);
      assertClearRoute(route, start, man, solids);
      assert.deepEqual(route.at(-1), layout.exit);
    } finally { run.dispose(); }
  }
});

/**
 * The navigator reported arrival across Rootbound's sarcophagus while the target was
 * still obstructed. Open-ground drills never have to route a range request around cover.
 */
test("a range request stays routed until the target is unobstructed", () => {
  const map = referenceChamber(), solids = dungeonSolids(map).sensedSolids;
  const from = { x: 12.8, z: 5.65 }, target = { id: "hero", at: { x: 12.8, z: 7.44 } };
  const move = { kind: "range", focus: target.id, near: 1.44, far: 1.8 };
  const ground = { passes: (from, to, radius) => clearSegment(map, from, to, radius, true) };
  assert.equal(ground.passes(from, target.at, 0), false, "the sarcophagus must separate the bodies within melee range");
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

/**
 * A place to strike from was picked by the foe alone, inside a sarcophagus or another fallen body, so
 * the Warrior stood in the Crypt before a walk refused for 250 of 540 s. The Arena has nothing
 * beside its one foe. A solid stands where he would without it, the foe down, then up.
 */
for (const down of [true, false]) test(`the place to strike a foe ${down ? "down" : "up"} from is one the navigator goes to`, () => {
  const spec = modelSpec("man"), torso = spec.segments[0], at = new Vector3(0, .2, 3);
  const foe = { id: "foe", down, out: false, spec, centre: at, velocity: new Vector3(),
    segments: new Map([[torso.name, { centre: at, position: at, rotation: Quaternion.Identity() }]]) };
  const window = { at: [0, .2, 3], along: [.5, .7], across: [-.1, .1], facing: .2, speed: 1, on: "foe" };
  const feet = Object.fromEntries([-1, 1].map(side => [side, { middle: new Vector3(side * .1, 0, 0) }]));
  const viewAmong = solids => ({ time: 0, reading: { stamp: 0 }, senses: { side: "party", others: [foe], solids },
    legs: { centre: new Vector3(0, 1, 0), velocity: new Vector3(), facing: 0, support: { y: 0 }, ends: feet } });
  const navigation = VISIBILITY_NAVIGATION.make(spec, VISIBILITY_NAVIGATION.defaults);
  const spotIn = view => windowSpot(view, window, placed(navigation, 1));
  const open = spotIn(viewAmong([]));
  assert.ok(open, "the fixture must have a place with nothing beside the foe");
  const view = viewAmong([{ name: "block", kind: "box", centre: [open.x, .5, open.z], size: [.2, 1, .2] }]);
  const spot = spotIn(view);
  assert.ok(spot, "another place about the foe has room");
  const request = { kind: "place", points: spot.route ?? [spot], near: spot.near, ...(spot.by ? { by: spot.by } : {}) };
  const sight = { view, report: { legs: { heading: 0 } } };
  const step = navigation.step({ sight, request, gait: NAVIGATING, ceiling: 1, dt: 1 / 120, available: true });
  assert.equal(navigation.report.status, "moving");
  assert.ok(step.move);
});

/**
 * A place beside a fallen foe was cleared by where a stride had the feet, so it moved .35 m ten times a second as the Warrior
 * walked to it, and he turned from one to the next. No drill follows a walk's place from step to step.
 */
test("a place beside a fallen foe stays where it is through a stride", () => {
  const spec = modelSpec("man"), flat = new Quaternion(Math.SQRT1_2, 0, 0, Math.SQRT1_2);
  const lay = [["upperTrunk", 0, 3], ["forearm.left", -.45, 3], ["forearm.right", .45, 3]].map(([name, x, z]) => {
    const at = new Vector3(x, .1, z);
    return [name, { centre: at, position: at, rotation: flat }];
  });
  const foe = { id: "foe", down: true, out: false, spec, centre: new Vector3(0, .1, 3), velocity: new Vector3(), segments: new Map(lay) };
  const window = { at: [0, .2, 3], along: [.26, .54], across: [-.1, .1], facing: .45, speed: 1, on: "foe" };
  const navigation = VISIBILITY_NAVIGATION.make(spec, VISIBILITY_NAVIGATION.defaults);
  const places = [0, .2, .4].map(ahead => {
    const ends = { "foot.left": { middle: new Vector3(2.2, 0, 3 + ahead) }, "foot.right": { middle: new Vector3(2.4, 0, 3 - ahead) } };
    const view = { time: 0, reading: { stamp: 0 }, senses: { side: "party", others: [foe], solids: [] },
      legs: { centre: new Vector3(2.3, 1, 3), velocity: new Vector3(), facing: 0, support: { y: 0 }, ends } };
    const { x, z } = windowSpot(view, window, placed(navigation, null));
    return [x, z];
  });
  assert.deepEqual(places[1], places[0]);
  assert.deepEqual(places[2], places[0]);
});

/**
 * Going round a fallen foe the Warrior was held to .3 m/s, the pace of a step up to it, all the way: half of the time on
 * the way to a low kick in the Crypt. The slow pace up to that body is what keeps it off its limbs, and stays.
 */
test("a walk past a fallen foe is not slowed for it, and one up to it is", () => {
  const spec = modelSpec("man"), at = new Vector3(0, .1, .4), flat = new Quaternion(Math.SQRT1_2, 0, 0, Math.SQRT1_2);
  const foe = { id: "foe", down: true, out: false, spec, centre: at, velocity: new Vector3(),
    segments: new Map([["upperTrunk", { centre: at, position: at, rotation: flat }]]) };
  const view = { senses: { side: "party", others: [foe], solids: [] }, legs: { centre: new Vector3(0, 1, 0), velocity: new Vector3(), facing: 0 } };
  const pace = (x, z) => approachSpot(view, { x, z, face: 0, near: .1, route: [{ x, z }], by: "foe" }, .7, 0).pace;
  assert.equal(pace(1.5, 0), .7);
  assert.equal(pace(0, -1.5), .7);
  assert.ok(pace(0, 1.5) < .5, `goes up to it at ${pace(0, 1.5)}`);
});

/**
 * Asked to close the last metre in a second, a Warrior whose balance slows as it is told came up to a standing skeleton at a stand and
 * punched with no weight behind it: .85 of the foes' life in the Crypt's first 25 s, for 1.43 on one that went on past what it was asked.
 */
test("a walk to a strike asked to enter at its speed slows no further than the strike may start at, and no more than it is let go", () => {
  const view = { senses: { side: "party", others: [], solids: [] }, legs: { centre: new Vector3(0, 1, 0), velocity: new Vector3(), facing: 0 } };
  const pace = (z, ceiling, nearing) => approachSpot(view, { x: 0, z, face: 0, near: .1, speed: 1, velocity: { x: 0, z: -.5 } }, ceiling, 0, nearing).pace;
  assert.equal(pace(.6, 1.3, { arrive: "entering" }), 1);
  assert.equal(pace(.6, .4, { arrive: "entering" }), .4);
  assert.ok(pace(.6, 1.3, {}) < .2);
});

/**
 * Close to a fallen foe a low kick's window went from the part it walks to over to the part its toe would meet, and its place,
 * held till then, to the body's other side, 1.2 m off, as the Warrior came to it. Later a second passing lost it, or a limb that
 * twitched a little nearer than a place is chosen with, about once a second in 48 Crypt runs. No drill follows a walk's place.
 */
test("a place held beside a fallen foe stays as the kick's window goes to another part of him, time passes or a limb stirs", () => {
  const spec = modelSpec("man"), flat = new Quaternion(Math.SQRT1_2, 0, 0, Math.SQRT1_2);
  const lay = [["upperTrunk", 0, 3], ["middleTrunk", 0, 2.7], ["forearm.left", -.45, 3], ["forearm.right", .45, 3]].map(([name, x, z]) => {
    const at = new Vector3(x, .1, z);
    return [name, { centre: at, position: at, rotation: flat }];
  });
  const foe = { id: "foe", down: true, out: false, spec, centre: new Vector3(0, .1, 2.85), velocity: new Vector3(), segments: new Map(lay) };
  const navigation = VISIBILITY_NAVIGATION.make(spec, VISIBILITY_NAVIGATION.defaults), kept = heldBeside();
  const place = (at, k, time, from = [1.2 - k * .1, 2.6]) => {
    const view = { time, reading: { stamp: k }, senses: { side: "party", others: [foe], solids: [] },
      legs: { centre: new Vector3(from[0], 1, from[1]), velocity: new Vector3(), facing: 0, support: { y: 0 }, ends: {} } };
    const { x, z } = windowSpot(view, { at, along: [.26, .54], across: [-.1, .1], facing: .45, speed: 1, on: "foe" }, placed(navigation, null, kept));
    return [x, z].map(v => +v.toFixed(6));
  };
  const first = place([0, .2, 3], 0, 0);
  assert.deepEqual(place([0, .2, 2.7], 1, 1 / 60), first);
  assert.deepEqual(place([.1, .2, 3.3], 2, 2 / 60), first);
  // His forearms drawn away open a place at either side, nearer him, seconds later.
  const drawn = (z) => ["left", "right"].forEach((side) => { foe.segments.get(`forearm.${side}`).centre.z = z; });
  drawn(1);
  assert.deepEqual(place([0, .2, 3], 6, 5, [-1.2, 2.6]), first, "good, it is held however long he is on his way");
  drawn(3);
  // A forearm brought toward where a foot would stand, 1 cm at a time: how near its middle is as the place is let go.
  const [x, z, face] = kept.place, [dx, dz] = navigation.feet[0], was = structuredClone(kept);
  const foot = [x + dx * Math.cos(face) + dz * Math.sin(face), z - dx * Math.sin(face) + dz * Math.cos(face)];
  let near = 60;
  for (; near >= 0; near--) {
    foe.segments.get("forearm.left").centre.set(foot[0], .1, foot[1] + near / 100);
    Object.assign(kept, structuredClone(was));
    if (Math.hypot(...place([0, .2, 3], 100 - near, 5).map((v, k) => v - first[k])) > .01) break;
  }
  assert.ok(near > 0 && near < 13, `let go with a limb ${near} cm from his foot`);
});

/**
 * The walk to a low kick on a fallen foe was aimed at the toe's height over a sole the stride had lifted, so its target went from
 * the trunk to a thigh or the head and back, .4 m a time. No drill follows a walk's target from step to step. What it says is copied
 * between the game's threads: a function in its window stopped a Crypt run, and the browser's menus are copied the same way.
 */
test("the walk to a low kick on a fallen foe keeps its target as a stride lifts the sole", () => {
  const spec = modelSpec("man"), flat = new Quaternion(Math.SQRT1_2, 0, 0, Math.SQRT1_2);
  const lay = [["upperTrunk", 3, .12], ["head", 3.4, .2], ["thigh.left", 2.2, .15]].map(([name, z, y]) => {
    const at = new Vector3(0, y, z);
    return [name, { centre: at, position: at, velocity: new Vector3(), spin: new Vector3(), rotation: flat }];
  });
  const foe = { id: "foe", down: true, out: false, spec, centre: new Vector3(0, .1, 3), velocity: new Vector3(), segments: new Map(lay) };
  const swing = legSwing({ spec, side: "left", path: LOW_KICK_PATH, reach: .9 });
  const aimed = [0, .06, .12, .2].map(lifted => {
    const view = { time: 0, senses: { side: "party", others: [foe], solids: [] },
      legs: { centre: new Vector3(3, 1, 3), velocity: new Vector3(), facing: 0, support: new Vector3(3, 0, 3) } };
    const said = swing.readiness({ view, target: { kind: "body", body: "foe", region: { kind: "mark", mark: "any" } }, around: { lower: 0 }, approach: [0, .2, 3],
      bearing: new Vector3(3, lifted, 3) });
    return structuredClone(said).window.strike.segment;
  });
  assert.equal(new Set(aimed).size, 1, `aimed at ${aimed.join(", ")}`);
});

/**
 * No rate the Warrior's walk was measured to brake at stops it within the .1 m a kick's place allows, so it was braked at its slowest,
 * .1 m/s², though that overran by twice what .3 m/s² did: he was asked .45 m/s with 1.3 m to go. No drill reads the pace asked.
 */
test("a place nearer than any rate stops within is braked for at the rate that overruns least", () => {
  const stop = { below: Infinity, lag: .38, rates: [[.1, .296], [.2, .297], [.3, .145], [.4, .168], [.8, .71]].map(([stopping, past]) => ({ stopping, past })) };
  assert.equal(stoppingWithin(stop, .1), .3);
  assert.equal(stoppingWithin(stop, .3), .4, "the fastest within it, where they stop within it");
});

/**
 * A foe standing over a body killed earlier had no place about it with room, that body's footprint covering each, so every strike
 * was refused and the Warrior held 130 s in the Crypt with two foes up. The Arena has no third body.
 */
test("a foe standing over a fallen body has a place to strike it from, and the navigator goes there", () => {
  const spec = modelSpec("man"), flat = new Quaternion(Math.SQRT1_2, 0, 0, Math.SQRT1_2);
  const lay = [["lowerTrunk", 0, 2.6], ["middleTrunk", 0, 2.8], ["upperTrunk", 0, 3], ["head", 0, 3.4], ["thigh.left", -.4, 2.3], ["thigh.right", .4, 2.3],
    ["forearm.left", -.5, 3.3], ["forearm.right", .5, 3.3]].map(([name, x, z]) => {
    const at = new Vector3(x, .1, z);
    return [name, { centre: at, position: at, rotation: flat }];
  });
  const corpse = { id: "corpse", down: false, out: true, spec, centre: new Vector3(0, .1, 2.9), velocity: new Vector3(), segments: new Map(lay) };
  const at = new Vector3(.2, 1.2, 3);
  const foe = { id: "foe", down: false, out: false, spec, centre: at, velocity: new Vector3(),
    segments: new Map([["upperTrunk", { centre: at, position: at, rotation: Quaternion.Identity() }]]) };
  const window = { at: [.2, 1.2, 3], along: [.5, .7], across: [-.1, .1], facing: .2, speed: 1, on: "foe" };
  const feet = Object.fromEntries([-1, 1].map(side => [side, { middle: new Vector3(2.5 + side * .1, 0, 3) }]));
  const view = { time: 0, reading: { stamp: 0 }, senses: { side: "party", others: [foe, corpse], solids: [] },
    legs: { centre: new Vector3(2.5, 1, 3), velocity: new Vector3(), facing: 0, support: { y: 0 }, ends: feet } };
  const navigation = VISIBILITY_NAVIGATION.make(spec, VISIBILITY_NAVIGATION.defaults);
  const spot = windowSpot(view, window, placed(navigation, 1));
  assert.ok(spot, "there is a place about it");
  const request = { kind: "place", points: spot.route ?? [spot], near: spot.near, ...(spot.by ? { by: spot.by } : {}) };
  const step = navigation.step({ sight: { view, report: { legs: { heading: 0 } } }, request, gait: NAVIGATING, ceiling: 1, dt: 1 / 120, available: true });
  assert.equal(navigation.report.status, "moving");
  assert.ok(step.move);
});

/**
 * The place for a low kick on a fallen foe was picked by the window's rectangle, and from 47 of 182 such places read in the
 * Crypt its swing met nothing it may strike, so the Warrior stood there. No drill has a foe lie as a fight leaves it.
 */
test("a fallen foe is struck from where the strike says it lands, at another part of him where it would miss its target", () => {
  const spec = modelSpec("man"), flat = new Quaternion(Math.SQRT1_2, 0, 0, Math.SQRT1_2);
  const lay = [["upperTrunk", 0, 3], ["middleTrunk", 0, 2.8], ["thigh.left", -.1, 2.2]].map(([name, x, z]) => {
    const at = new Vector3(x, .1, z);
    return [name, { centre: at, position: at, velocity: new Vector3(), rotation: flat }];
  });
  const foe = { id: "foe", down: true, out: false, spec, centre: new Vector3(0, .1, 2.8), velocity: new Vector3(), segments: new Map(lay) };
  const navigation = VISIBILITY_NAVIGATION.make(spec, VISIBILITY_NAVIGATION.defaults);
  const view = { time: 0, reading: { stamp: 0 }, senses: { side: "party", others: [foe], solids: [] },
    legs: { centre: new Vector3(1, 1, 1), velocity: new Vector3(), facing: 0, support: { y: 0 }, ends: {} } };
  const path = [0, .1].map((time) => ({ time, points: [[0, 0, 5 * time]] }));
  const at = (strikes, kept) => windowSpot(view, { at: [0, .1, 3], along: [.26, .54], across: [-.1, .1], facing: .45, speed: 1, on: "foe",
    swing: { path, height: .1, after: 0, strikes } }, placed(navigation, 1, kept));
  const spot = at(["thigh.left"]);
  assert.ok(spot && Math.hypot(spot.x + .1, spot.z - 2.2) < .6, `goes to ${JSON.stringify(spot)}`);
  const kept = heldBeside();
  assert.equal(at([], kept), null);
  view.time = .5;
  assert.equal(at([], kept), null);
  assert.equal(kept.held.made, 0, "that there is none is held too");
  // A twitch gives his parts a speed for a moment. Read as if they went on at it, the held place was lost over a hundred times in 23 runs.
  for (const [, part] of lay) part.velocity = new Vector3(3, 0, 0);
  assert.deepEqual(at(["thigh.left"]), spot, "a place is where the strike lands on him as he lies");
});

/**
 * One box was drawn round all of a fallen body, so an arm thrown out over the straight way sent the Warrior round the leg beyond
 * it: 41% of his ways to a low kick in the Crypt were over .5 m too long. No drill has a foe lie as a fight leaves it.
 */
test("a way past a fallen foe's arm goes round the arm alone where ways go round each limb", () => {
  const spec = modelSpec("man"), flat = new Quaternion(Math.SQRT1_2, 0, 0, Math.SQRT1_2);
  const parts = [["head", 0, 4.6], ["upperTrunk", 0, 4.2], ["middleTrunk", 0, 4], ["lowerTrunk", 0, 3.8], ["thigh.left", -.1, 3.4], ["shank.left", -.1, 3], ["thigh.right", .6, 2.9], ["shank.right", 1.2, 2.8],
    ["upperArm.right", .3, 4.2], ["forearm.right", .6, 4.2], ["hand.right", .85, 4.2]];
  const foe = { id: "foe", down: true, out: false, spec, centre: new Vector3(0, .1, 4), velocity: new Vector3(),
    segments: new Map(parts.map(([name, x, z]) => {
      const at = new Vector3(x, .1, z);
      return [name, { centre: at, position: at, velocity: new Vector3(), rotation: flat }];
    })) };
  const from = [.7, 0, 5.2], to = [.6, 0, 3.6], straight = Math.hypot(.1, 1.6);
  const way = (round) => groundRoute([stepObstacle({}, foe)], from, to, -Math.PI / 2, false, { radius: .18, column: .5, spread: 0, room: () => true, round }).cost;
  assert.ok(way("limbs") < straight + .5, `${way("limbs")} m for ${straight} straight`);
  assert.ok(way("body") > way("limbs") + .5, `${way("body")} m round all of him`);
});

/**
 * With another body lying 1.15 m from a fallen foe, that body counted as one block over its whole length, so the Warrior was sent
 * where the low kick falls short, or nowhere, and stood by two foes in the Crypt until the clock ran out. The Arena has no third body.
 */
test("a fallen foe with another body lying near it is struck from a place in reach, clear of both, and walked to", () => {
  const spec = modelSpec("man"), flat = new Quaternion(Math.SQRT1_2, 0, 0, Math.SQRT1_2);
  const lie = (id, across) => {
    const parts = [["lowerTrunk", 0, 2.6], ["middleTrunk", 0, 2.8], ["upperTrunk", 0, 3], ["head", 0, 3.4], ["thigh.left", -.1, 2.2],
      ["thigh.right", .1, 2.2], ["forearm.left", -.25, 2.7], ["forearm.right", .25, 2.7]];
    return { id, down: true, out: false, spec, centre: new Vector3(across, .1, 2.9), velocity: new Vector3(),
      segments: new Map(parts.map(([name, x, z]) => {
        const at = new Vector3(across + x, .1, z);
        return [name, { centre: at, position: at, rotation: flat }];
      })) };
  };
  const window = { at: [0, .1, 3], along: [.26, .54], across: [-.1, .1], facing: .45, speed: 1, on: "foe" };
  const navigation = VISIBILITY_NAVIGATION.make(spec, VISIBILITY_NAVIGATION.defaults);
  const view = { time: 0, reading: { stamp: 0 }, senses: { side: "party", others: [lie("foe", 0), lie("other", 1.15)], solids: [] },
    legs: { centre: new Vector3(.5, 1, 1), velocity: new Vector3(), facing: 0, support: { y: 0 }, ends: {} } };
  const spot = windowSpot(view, window, placed(navigation, 1));
  assert.ok(spot, "there is a place between them");
  const alone = windowSpot({ ...view, reading: { stamp: 1 }, senses: { ...view.senses, others: [lie("foe", 0)] } }, window, placed(navigation, 1));
  const off = ({ x, z }) => +Math.hypot(x - window.at[0], z - window.at[2]).toFixed(3);
  assert.ok(off(spot) <= off(alone) + .1, `${off(spot)} m off the target, ${off(alone)} with no other body there`);
  const request = { kind: "place", points: spot.route, near: spot.near, by: spot.by };
  navigation.step({ sight: { view, report: { legs: { heading: 0 } } }, request, gait: NAVIGATING, ceiling: 1, dt: 1 / 120, available: true });
  assert.equal(navigation.report.status, "moving");
});

/**
 * A skeleton fallen in a corner of the Crypt, lying so, left nowhere to stand with .05 m to spare about the feet: every kick was
 * refused and the Warrior held 3 m off for 128 s, until the clock ran out. The Arena has no foe lying in a corner.
 */
test("a foe fallen in a corner is struck from where the feet clear him by their soles alone, where nowhere leaves more", () => {
  const lay = [
    ["head", [-0.255, 0.112, 0.361], [-0.157, 0.096, 0.185], [-0.287, 0.675, 0.678, 0.03]],
    ["upperTrunk", [-0.083, 0.088, 0.046], [-0.157, 0.096, 0.185], [0.034, 0.67, -0.685, 0.283]],
    ["middleTrunk", [-0.001, 0.064, -0.118], [-0.073, 0.107, 0.012], [0.034, 0.628, -0.734, 0.258]],
    ["lowerTrunk", [0.034, 0.07, -0.205], [-0.001, 0.094, -0.143], [0.045, 0.659, -0.71, 0.245]],
    ["upperArm.left", [0.137, 0.246, 0.196], [0.037, 0.166, 0.194], [0.371, 0.817, -0.187, 0.4]],
    ["forearm.left", [0.342, 0.464, 0.222], [0.264, 0.362, 0.191], [0.313, 0.835, -0.074, 0.447]],
    ["hand.left", [0.454, 0.653, 0.246], [0.44, 0.6, 0.238], [-0.12, -0.273, 0.203, -0.933]],
    ["thigh.left", [0.207, 0.132, -0.418], [0.125, 0.118, -0.214], [0.023, 0.677, -0.702, 0.222]],
    ["shank.left", [0.324, 0.106, -0.717], [0.261, 0.124, -0.59], [0.042, 0.613, -0.758, 0.219]],
    ["foot.left", [0.419, 0.094, -0.965], [0.446, 0.02, -0.935], [-0.119, 0.977, -0.114, 0.136]],
    ["upperArm.right", [-0.358, 0.029, -0.07], [-0.281, 0.035, 0.032], [-0.452, 0.701, -0.55, 0.041]],
    ["forearm.right", [-0.557, 0.048, -0.297], [-0.458, 0.031, -0.211], [-0.454, 0.758, -0.469, -0.009]],
    ["hand.right", [-0.707, 0.091, -0.457], [-0.666, 0.076, -0.421], [0.002, 0.526, -0.675, -0.517]],
    ["thigh.right", [0.038, 0.091, -0.491], [-0.033, 0.067, -0.284], [0.031, 0.696, -0.674, 0.245]],
    ["shank.right", [0.169, 0.089, -0.786], [0.117, 0.102, -0.653], [0.053, 0.633, -0.734, 0.242]],
    ["foot.right", [0.275, 0.096, -1.03], [0.28, 0.013, -1.016], [-0.141, 0.938, -0.054, 0.312]],
  ];
  const segments = new Map(lay.map(([name, centre, position, turn]) => [name, { centre: new Vector3(...centre),
    position: new Vector3(...position), velocity: new Vector3(), rotation: new Quaternion(...turn) }]));
  const foe = { id: "foe", down: true, out: false, spec: modelSpec("skeleton"), centre: segments.get("lowerTrunk").centre, velocity: new Vector3(), segments };
  const solids = [{ name: "east", kind: "box", centre: [1, 1, 0], size: [1, 3, 9] }, { name: "south", kind: "box", centre: [0, 1, 1], size: [9, 3, 1] }];
  const navigation = VISIBILITY_NAVIGATION.make(modelSpec("man"), VISIBILITY_NAVIGATION.defaults);
  const view = { time: 0, reading: { stamp: 0 }, senses: { side: "party", others: [foe], solids },
    legs: { centre: new Vector3(-2.8, .9, -3.4), velocity: new Vector3(), facing: 0, support: { y: 0 }, ends: {} } };
  // The toe of his low kick: the time, and how far left and right, up and ahead of him it reaches.
  const path = [[.36, -.04, .1, .31, .05], [.378, -.04, .1, .3, .06], [.395, -.05, .09, .25, .15], [.412, -.05, .09, .22, .33], [.43, -.05, .09, .27, .58],
    [.448, -.04, .11, .42, .79], [.465, -.02, .12, .59, .9], [.482, -.01, .13, .69, .93], [.5, -.01, .13, .71, .93]]
    .map(([time, left, right, up, ahead]) => ({ time, points: [left, (left + right) / 2, right].map((x) => [x, up, ahead]) }));
  const window = { at: [-.144, .166, -.037], along: [.27, .56], across: [-.164, .164], facing: .45, speed: .6, on: "foe",
    swing: { path, height: -.103, after: .15, strikes: [...segments.keys()].filter((name) => /Trunk|thigh/.test(name)) } };
  const spot = windowSpot(view, window, placed(navigation, null));
  assert.ok(spot, "there is a place to kick him from");
});

/**
 * Standing in the lane between two dead skeletons, a foot's width too narrow for both feet's lines, the Warrior had no way to the
 * third 2 m off: every kick was refused and he held 89 s in the Crypt until the clock ran out. The Arena has no third body.
 */
test("a body shut in between two fallen ones has a way out to a third", () => {
  const spec = modelSpec("man"), along = new Quaternion(Math.SQRT1_2, 0, 0, Math.SQRT1_2);
  const lie = (id, x, z, out) => ({ id, down: true, out, spec, centre: new Vector3(x, .1, z), velocity: new Vector3(),
    segments: new Map([["lowerTrunk", -.2], ["middleTrunk", 0], ["upperTrunk", .2], ["head", .5], ["thigh.left", -.5], ["shank.left", -.9]]
      .map(([name, dz]) => {
        const at = new Vector3(x, .1, z + dz);
        return [name, { centre: at, position: at, velocity: new Vector3(), rotation: along }];
      })) });
  const others = [lie("foe", 2.5, 0, false), lie("left", -.42, 0, true), lie("right", .42, 0, true)];
  const view = { time: 0, reading: { stamp: 0 }, senses: { side: "party", others, solids: [] },
    legs: { centre: new Vector3(0, 1, 0), velocity: new Vector3(), facing: 0, support: { y: 0 }, ends: {} } };
  const window = { at: [2.5, .1, 0], along: [.26, .54], across: [-.1, .1], facing: .45, speed: 1, on: "foe" };
  const spot = windowSpot(view, window, placed(VISIBILITY_NAVIGATION.make(spec, VISIBILITY_NAVIGATION.defaults), null));
  assert.ok(spot, "there is a way");
  assert.ok(Math.abs(spot.route[0].x) < .3 && Math.abs(spot.route[0].z) > .5, `out along the lane, not over a body: ${JSON.stringify(spot.route)}`);
});

/**
 * A body was routed round a fallen one by the room it takes and pushed off it by another distance,
 * so at a place between the two it stood 146 s in the Crypt, sent there and sent away. The Arena has no third body.
 */
test("a body with room to stand beside a fallen one is not sent off it", () => {
  const spec = modelSpec("man"), torso = spec.segments[0], at = new Vector3(0, .2, 0);
  const lying = { id: "lying", down: true, out: false, spec, centre: at, velocity: new Vector3(),
    segments: new Map([[torso.name, { centre: at, position: at, rotation: Quaternion.Identity() }]]) };
  const navigation = VISIBILITY_NAVIGATION.make(spec, VISIBILITY_NAVIGATION.defaults);
  const kept = [];
  for (let x = .1; x < 1.2; x += .1) {
    const view = { time: 0, senses: { side: "party", others: [lying], solids: [] },
      legs: { centre: new Vector3(x, 1, 0), velocity: new Vector3(), support: { y: 0 } } };
    const asked = { move: null, face: 0 };
    kept.push(keepOut(view, navigation, asked, null) === asked);
    assert.equal(kept.at(-1), navigation.room(view, null)(x, 0), `${x.toFixed(1)} m off`);
  }
  assert.ok(kept.includes(true) && kept.includes(false), "the walk out begins somewhere between the nearest and the farthest");
});

/**
 * A route passes a corner within the room a body keeps, by design, and a second rule sent it straight back out: with every foe dead
 * the Warrior went to and fro beside a fallen skeleton for 10 s, and the Crypt's clock ran out 1.7 m from the exit. No drill has a
 * body lying on the way to a place.
 */
test("a walk to a place goes past a fallen body on the way", () => {
  const spec = modelSpec("man"), torso = spec.segments[0], place = { x: 0, z: 3 };
  const at = new Vector3(0, .2, 0), centre = new Vector3(.1, 1, -1.5), velocity = new Vector3(), dt = 1 / 30;
  const lying = { id: "lying", down: true, out: true, spec, centre: at, velocity: new Vector3(),
    segments: new Map([[torso.name, { centre: at, position: at, rotation: Quaternion.Identity() }]]) };
  const navigation = VISIBILITY_NAVIGATION.make(spec, VISIBILITY_NAVIGATION.defaults);
  let time = 0, inside = 0;
  for (; time < 20 && Math.hypot(place.x - centre.x, place.z - centre.z) > .4; time += dt) {
    const view = { time, senses: { side: "party", others: [lying], solids: [] }, legs: { centre, velocity, support: { y: 0 } } };
    if (navigation.exit(view, null)) inside += dt;
    const { movement } = keepOut(view, navigation, { face: 0, movement: { kind: "place", points: [place], near: .4 } }, null);
    const { move } = navigation.step({ sight: { view, report: { legs: { heading: 0 } } }, request: movement,
      gait: NAVIGATING, ceiling: .7, dt, available: true });
    // As a walk does, it comes to the velocity asked over a third of a second.
    velocity.x += ((move?.[1] ?? 0) - velocity.x) * 3 * dt;
    velocity.z += ((move?.[0] ?? 0) - velocity.z) * 3 * dt;
    centre.addInPlace(velocity.scale(dt));
  }
  assert.ok(inside > 0, "the way must graze the body's room");
  assert.ok(time < 12, `there in ${time.toFixed(1)} s, at ${centre.x.toFixed(2)}, ${centre.z.toFixed(2)}`);
});

/**
 * Down, a strike had a spot only at the foe the body last stood to, so once its target changed
 * getting up brought it nothing and the Warrior lay in the Crypt until the clock ran out with two
 * foes left. A drill has one foe, and an Arena duel too.
 */
test("a body down has a spot to strike a foe other than the one it last stood to", () => {
  const window = { at: [0, 1, 2], along: [.5, .7], across: [-.1, .1], facing: .2, speed: 1 };
  const option = strike({
    action: { name: "blow", effectors: ["hand"], regions: [{ kind: "segment", segment: "torso" }] }, skill: "blow", walk: { round: "body" }, throws: 1,
    measure: { spec: {}, measured: {}, act: null, fitted: null, falls: null }, guesses: { entries: {} }, name: "blow", foe: null, carried: false,
  });
  const at = (time, down, id, x, z) => ({
    time, orders: null, focus: { id, down: false, centre: { x, y: 1, z }, spec: { segments: [{ name: "torso" }] } },
    sight: {
      view: { down, reading: { stamp: time }, legs: { centre: { x: 0, y: 1, z: 0 } }, senses: { others: [] } },
      report: { actions: [], legs: { heading: 0 } }, navigation: { clearance: { room: () => () => true } },
      actions: { needs: () => ["legs"], around: {}, readiness: () => ({ kind: "position", window }) },
    },
  });
  const spot = situation => option.sites[0].spot(situation);
  const stood = spot(at(1, false, "first", 0, 2));
  assert.ok(stood, "the fixture must give a standing body a spot, or none is remembered");
  const { x, z, face } = spot(at(2, true, "second", 3, 5)) ?? {};
  assert.deepEqual([x, z, face], [stood.x + 3, stood.z + 3, stood.face]);
});
