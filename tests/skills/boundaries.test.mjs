import { segmentResource, ASSIST_RESOURCE } from "../../src/skills/framework/action.ts";
/** Reproduced applicability, command ownership and observation failures at skill boundaries. */
import test from "node:test";
import assert from "node:assert/strict";
import { modelSpec } from "../../src/core/bodies/models.ts";
import { Vector3, Quaternion } from "../../src/core/math/vector.ts";
import { frameOf } from "../../src/core/bodies/spec/body.ts";
import { derive } from "../../src/core/quantity.ts";
import { validRunCycle, RUN_CYCLE } from "../../src/skills/locomotion/run/run/cycle-run.ts";
import { RUN_PART } from "../../src/skills/locomotion/run/index.ts";
import { validStepUp } from "../../src/skills/recovery/shared/staged/records.ts";
import { validStraightDrivePart } from "../../src/skills/strikes/shared/straight-drive.ts";
import { surfaceContains } from "../../src/skills/perception/openings.ts";
import { actionResources } from "../../src/skills/framework/action-resources.ts";
import { readProfile } from "../../src/skills/framework/profile/reading.ts";
import { skillDigest } from "../../research/skills/profile-origin.mjs";
import { loadData, dataIdentity } from "../../src/core/data/store.ts";
import { bodyRecords } from "../../src/skills/framework/records.ts";
import { carriedClearance } from "../../src/skills/locomotion/shared/navigation/carried-clearance.ts";
import { withLoadout } from "../../src/core/bodies/items/carried.ts";
import { createSenses } from "../../src/core/world/senses.ts";
import { coreStand } from "../harness/core-stand.mjs";

const stock = modelSpec("man");

/**
 * Reproduce equal-size run settings with a missing key, malformed staged roll tuning and renamed
 * run channels admitted before construction. Drills construct admitted settings and do not
 * establish authored applicability.
 */
test("invalid authored settings return refusals before the implementation consumes them", () => {
  const renamed = { ...RUN_CYCLE };
  const [key] = Object.keys(renamed);
  renamed.invented = renamed[key]; delete renamed[key];
  assert.equal(validRunCycle(renamed), false, "a same-size object must contain the actual settings");
  assert.equal(validStraightDrivePart(null), false);
  assert.equal(validStepUp({ settle: { speed: .1, seconds: .2 }, climb: 1, stages: { stage: { scale: 1, progress: { near: .1 } } } }), true);
  assert.equal(validStepUp({ settle: { speed: .1, seconds: .2 }, climb: 1, stages: {}, roll: {} }), false);
  const runner = { ...stock, skills: [...stock.skills, "run/run"] };
  const joints = stock.joints.map(joint => joint.name === "hip.left" ? { ...joint, name: "hip.port" } : joint);
  const ends = stock.ends.map(end => end.from === "hip.left" ? { ...end, from: "hip.port" } : end);
  assert.match(RUN_PART.fits({ ...runner, joints, ends }, RUN_PART.defaults), /bilateral/);
  assert.equal(RUN_PART.fits(runner, RUN_PART.defaults), null);
});

/**
 * Reproduce sensed collision configurations ignored. Drills do not establish sampled geometry.
 */
test("configuration observations select the sensed collision surface", () => {
  const original = stock.segments.find(segment => segment.name === stock.marks.high);
  const frame = frameOf(original);
  const centre = derive("m", "the observed shape is centred in its segment frame", [], () => frame.origin);
  const shape = radius => ({ kind: "sphere", centre, radius: derive("m", "the configured probe radius", [], () => radius) });
  const segment = { ...original, contacts: [], shape: shape(.1), configurations: { initial: "small", shapes: { small: shape(.1), expanded: shape(.9) } } };
  const spec = { ...stock, segments: stock.segments.map(one => one === original ? segment : one) };
  const sensed = { position: new Vector3(), rotation: new Quaternion(), configuration: "small" };
  const foe = { spec, segments: new Map([[segment.name, sensed]]) };
  assert.equal(surfaceContains(foe, segment.name, [.4, 0, 0]), false);
  sensed.configuration = "expanded";
  assert.equal(surfaceContains(foe, segment.name, [.4, 0, 0]), true);
});

/**
 * Reproduce undeclared assist writes. Drills do not establish command ownership.
 */
test("assist writes require ownership and conflict across otherwise independent limbs", () => {
  const resources = actionResources([], [{ segment: "arm.a", channels: [] }, { segment: "arm.b", channels: [] }], [], []);
  const assist = { force: new Vector3(), moment: new Vector3() };
  assert.throws(() => resources.validatePatch([segmentResource("arm.a")], { assist }), /undeclared.*assist/);
  assert.doesNotThrow(() => resources.validatePatch([segmentResource("arm.a"), ASSIST_RESOURCE], { assist }));
  assert.equal(resources.overlap([segmentResource("arm.a"), ASSIST_RESOURCE], [segmentResource("arm.b"), ASSIST_RESOURCE]), true);
});

/**
 * Reproduce dropped profile exit percepts and untracked global data changes. Drills do not
 * establish data identity.
 */
test("profiles retain every observed exit percept and hash global data", async () => {
  const profile = { measured: { body: stock.model, stature: stock.stature.value, skill: "s", hz: 120, reaction: null }, trials: [{ start: { range: 1, phase: "clear" }, done: true, dealt: 0, taken: 0, seconds: 1, recovers: null, down: false, exit: { own: .4 } }] };
  assert.deepEqual(readProfile(profile, stock).expect({ range: 1, phase: "clear" }, null).exit, { own: .4 });
  await loadData(["boundary-global-a", "boundary-global-b", "boundary-row"], {
    "boundary-global-a": async () => ({ gain: 1 }), "boundary-global-b": async () => ({ gain: 2 }),
    "boundary-row": bodyRecords(async () => ({ [stock.model]: { gain: 3 } })),
  });
  assert.deepEqual(dataIdentity("boundary-row", stock.model), { gain: 3 });
  assert.equal(dataIdentity("boundary-row", "unrecorded-body"), null);
  const action = { name: "act", executor: "driver", effectors: [] }, executor = { name: "driver", kind: "test" };
  const digest = key => skillDigest({ of: () => ({ reads: () => [key] }) }, stock, [executor], action);
  assert.notEqual(digest("boundary-global-a"), digest("boundary-global-b"));
});

/**
 * Reproduce a valid carrier of an item without an effector being refused. Drills use bodies whose
 * carriers have effectors.
 */
test("a rigid carrier of an item can be observed without an effector actuator", async () => {
  const armed = withLoadout(stock, { left: "empty", right: "club" });
  const spec = { ...armed, effectors: armed.effectors.filter(one => one.segment !== "hand.right") };
  const stand = await coreStand(spec, { gravity: false });
  try {
    const segments = Object.fromEntries([...stand.built.segments].map(([name, segment]) => [name, segment.pose]));
    const radius = carriedClearance(spec)({ segments, legs: { centre: { x: 0, z: 0 } } });
    assert.ok(Number.isFinite(radius) && radius > 0);
  } finally { stand.dispose(); }
});
import { stockBody } from "../../src/app/stock-body.ts";
import { guardSkill } from "../../src/skills/guard/shared/guard.ts";
import { riseLimbs } from "../../src/skills/recovery/shared/staged/limbs.ts";
import { RISE } from "../../src/skills/recovery/shared/staged/stages.ts";
import { drivenBody, drivenCommand } from "../../src/skills/recovery/shared/driven-body.ts";
import { saveState, loadState } from "../../src/core/state.ts";

/**
 * Reproduce paced guard memory surviving takeover, and rolled toe support missing from a fresh
 * controller fork. Drills do not establish exact controller restoration.
 */
test("takeover clears a paced ward and staged toe support restores into a fresh player", async () => {
  const loadout = { left: "buckler", right: "empty" };
  const stand = await coreStand(withLoadout(stock, loadout), { gravity: false });
  const host = stockBody(stand.built, stand.world, { servoSeconds: .1 });
  try {
    const guard = guardSkill(stand.built.spec, undefined, { wardSpeeds: { "hand.left": 1 } });
    guard.command(host.commanded.view, { "hand.left": { guarded: [0, 1, 0], threat: [0, 1, 2] } });
    assert.ok(guard.state.wards["hand.left"], "the actual guard command began a paced ward");
    guard.resume(host.commanded.view);
    assert.equal(guard.state.wards["hand.left"], null);
    const own = drivenBody(host.commanded, drivenCommand(host.commanded.muscles.channels.length)).own;
    const first = riseLimbs(own, RISE), fresh = riseLimbs(own, RISE);
    const toes = own.spec.ends.map(end => end.kind === "foot");
    first.read({ ground: 1, overProp: false, toes, centre: { x: 0, z: 100 } });
    loadState(fresh.state, saveState(first.state));
    for (const made of [first, fresh]) {
      made.read({ ground: 1, overProp: false, toes, centre: { x: 0, z: -100 } });
      for (let i = 0; i < made.limbs.length; i++) if (toes[i]) made.bear(i, 1, { goal: new Float64Array(own.muscles.channels.length), rate: 1, ground: 1, transfer: false, dt: 1 / 120 });
    }
    const rows = made => made.limbs.filter((_, i) => toes[i]).map(limb => limb.work.rows);
    assert.ok(rows(first).some(row => row !== null), "the controller actually latched a rolled toe support");
    assert.deepEqual(rows(fresh), rows(first));
  } finally { host.dispose(); stand.dispose(); }
});
import { soleRefusal } from "../../src/control/support.ts";
import { fitsPaws } from "../../src/control/quadruped/fit.ts";

/**
 * Reproduce cached support geometry kept after shape-changing configurations. Drills do not
 * establish sampled geometry.
 */
test("cached support controllers refuse changing colliders and admit identical numeric configurations", async () => {
  for (const [base, fits, supportName] of [[stock, soleRefusal, "foot.left"], [modelSpec("reptile"), fitsPaws, "paw.front.left"]]) {
    const support = base.segments.find(segment => segment.name === supportName);
    const same = { ...support.shape, centre: derive("m", "the same support centre with independent provenance", [support.shape.centre], value => value) };
    const sphere = { kind: "sphere", centre: support.shape.centre, radius: derive("m", "a rounded support configuration", [], () => .05) };
    const configured = (initial, shapes) => ({ ...base, segments: base.segments.map(segment => segment === support ? { ...segment, configurations: { initial, shapes } } : segment) });
    assert.equal(fits(configured("same", { same })), null);
    const changed = configured("round", { round: sphere });
    const stand = await coreStand(changed, { gravity: false });
    try {
      assert.equal(stand.built.segments.get(supportName).rigid.shapes[0].kind, "sphere", "the valid body's actual initial collider differs from its cached box");
      assert.match(fits(changed), /fixed support shapes/);
      assert.match(fits(configured("same", { same, round: sphere })), /fixed support shapes/, "a later reachable shape also matters");
    } finally { stand.dispose(); }
  }
});
import { pendingControl } from "../../research/minds/pending-control.mjs";
import { plainHandle } from "../../src/minds/mind.ts";

import { regaining } from "../../src/skills/recovery/regain/regain/regain.ts";
import { motorAndGuardOf } from "../../src/skills/assembly/filled.ts";
/**
 * Reproduce a recovery that starts before the host has driven. Drills begin a recovery only after
 * the body has been driven.
 */
test("the regain mode initializes its own balance when it is the first holder", async () => {
  const stand = await coreStand(stock);
  let regain, ticks = 0;
  const body = stockBody(stand.built, stand.world, { servoSeconds: .1 }, [(own, view) => {
    regain = regaining(own, view, motorAndGuardOf(partLookup, own.spec));
    const pending = pendingControl(own.muscles.channels.length);
    return plainHandle("first recovery", {
      state: { regain: regain.state, pending: pending.state }, wants: () => true, begin() { regain.begin?.(); }, end() {},
      act: pending.act, interrupt: pending.interrupt,
      think() {
        pending.think(); regain.step(pending.control, own.dt); ticks++;
        assert.ok([...pending.control.muscles.velocity].every(value => !Number.isNaN(value)), "torque-source speeds may be unbounded, but never NaN");
        assert.ok([...pending.control.muscles.activation].every(Number.isFinite));
      },
    });
  }]);
  try {
    stand.step(3);
    assert.equal(ticks, 3, "the first-holder control steps actually ran");
    assert.ok(regain.state.legs.reference !== null && Number.isFinite(regain.state.legs.reference), "the private locomotion initializes while the host has never driven");
  } finally { body.dispose(); stand.dispose(); }
});

import { PAW_LEGS_PART } from "../../src/skills/locomotion/paw-legs/index.ts";
import { PAW_MOTOR } from "../../src/control/quadruped/paw-motor.ts";

/**
 * Reproduce replacement gait normalization applied on one axis only. Drills run the stock gaits.
 */
test("replacement paw gaits normalize both travel axes and supply their own braking", async () => {
  const stand = await coreStand(modelSpec("reptile"));
  const body = stockBody(stand.built, stand.world, { servoSeconds: .1, motor: PAW_MOTOR.make() });
  const seen = {};
  const gait = (name, speed, stopping) => ({
    state: { phase: "settle", steps: 0, placed: 0, sequence: 0, standing: true },
    settings: { lift: .02, plantSpeed: .1, plant: .1, swing: .1 }, grounded: null, holding: true,
    reach: { forward: speed, aside: 1, turn: 1 }, travel: { speed, stopping }, resume() {},
    command(view, orders) {
      seen[name] = orders;
      return { centre: [view.centre.x, view.centre.y, view.centre.z], velocity: [0, 0, 0], rotation: [0, 0, 0, 1], posture: {},
        endpoints: view.feet.map(foot => ({ target: [foot.at.x, foot.at.y, foot.at.z], bearing: true })) };
    },
  });
  try {
    const gaits = { customTrot: gait("trot", 2, .7), customCrawl: gait("crawl", 4, 1.1) };
    const legs = PAW_LEGS_PART.make(body.commanded, { kind: "paw-legs", trot: { kind: "customTrot" }, crawl: { kind: "customCrawl" } },
      { of: (_role, config) => ({ fits: () => null, make: () => gaits[config.kind] }) });
    legs.goal(body.commanded.view, { walk: [1, .5], face: 0, gait: "trot" }, body.commanded.dt);
    assert.deepEqual(seen.trot, { move: { x: .25, z: .5 }, face: { x: 0, z: 1 }, height: null });
    assert.equal(legs.stops[0].rates[0].stopping, .7);
    legs.goal(body.commanded.view, { walk: [1, .5], face: 0, gait: "crawl" }, body.commanded.dt);
    assert.deepEqual(seen.crawl, { move: { x: .125, z: .25 }, face: { x: 0, z: 1 }, height: null });
    assert.equal(legs.stops[0].rates[0].stopping, 1.1);
  } finally { body.dispose(); stand.dispose(); }
});
import { feetOf, standingFooting } from "../../src/control/support.ts";
import { locomotion } from "../../src/skills/locomotion/shared/locomotion.ts";

/**
 * Reproduce the idle balance missing physical foot yaw on feet without an effector actuator. Drills
 * use feet with actuators and matching end names.
 */
test("idle balance reads physical foot yaw without an effector actuator or matching end name", async () => {
  const spec = { ...stock, ends: stock.ends.map(end => end.kind === "foot" ? { ...end, name: end.name === "foot.left" ? "anchor.port" : "anchor.starboard" } : end),
    effectors: stock.effectors.filter(effector => !effector.segment.startsWith("foot.")) };
  const stand = await coreStand(spec, { posture: { "hip.left internal rotation": .4 } });
  const body = stockBody(stand.built, stand.world, { servoSeconds: .1 });
  try {
    const legs = locomotion(feetOf(spec), null, { builtFooting: standingFooting(stand.built) });
    const ends = Object.fromEntries(Object.entries(body.commanded.view.balance.ends).map(([name, end]) => [name, { ...end, touching: true }]));
    const view = { ...body.commanded.view, time: 1, born: 0, balance: { ...body.commanded.view.balance, velocity: new Vector3(), ends, own: null } };
    const result = legs.goal(view, { walk: null, face: 0 }, 1.05);
    assert.equal(result.goal.swing?.foot, "anchor.port", "the yawed physical support is reset by its declared end identifier");
  } finally { body.dispose(); stand.dispose(); }
});

import { partLookup, MINDS, GAME } from "../../src/app/catalog.ts";
import { filledRefusal } from "../../src/skills/assembly/filled.ts";

/**
 * Reproduce explicitly selected parts bypassing their body fit. Drills do not establish authored
 * applicability.
 */
test("explicit filled parts obey the same body applicability as automatic selection", () => {
  // A rat that holds the guards: what refuses them is its body.
  const rat = { ...modelSpec("rat"), skills: [...modelSpec("rat").skills, "cover-guard/cover-guard"] };
  assert.match(filledRefusal(partLookup, modelSpec("rat"), { guard: { kind: "cover-guard" } }), /guard: the character has no guard and cover/);
  {
    const config = { ...MINDS["option-standard"].config, tuning: { parts: { guard: { kind: "cover-guard" } } } };
    assert.deepEqual(GAME.treeFaults(config), []);
    assert.match(filledRefusal(partLookup, rat, config.tuning.parts), /guard: .*hand/);
    assert.match(GAME.stageRefusal(rat, config, []), /guard: .*hand/);
  }
  const humanMotor = partLookup.fitting("motor", stock);
  assert.equal(typeof humanMotor, "object");
  assert.match(filledRefusal(partLookup, rat, { motor: humanMotor }), /motor:/);
});

import { labActor } from "../../src/app/node/game.ts";
import { shoveBody } from "../../src/game/lab/balance-mode.ts";
import { standIntent } from "../../src/skills/framework/intent.ts";
import { rulebook } from "../../src/combat/rulebook.ts";
import { saveStand, loadStand } from "../harness/core-stand.mjs";

/**
 * A Lab script with a real decision counter and a queued physical shove reproduces both memories
 * missing from their state roots; a short save and load replay compares its orders, decision
 * memory and delivered impulse.
 */
test("Lab script memory, its order cache and a pending shove restore with their state roots", async () => {
  const stand = await coreStand(stock);
  const actor = labActor(stand.built, stand.world, { mind: MINDS["option-standard"].config, rules: rulebook("arena") });
  assert.ok(!actor.refused, actor.refused);
  const memory = { decisions: 0, elapsed: 0 };
  const driven = actor.drive({ name: "remember", state: memory, decide(_sight, dt) { memory.decisions++; memory.elapsed += dt; return standIntent(0); } });
  assert.ok(!driven.refused, driven.refused);
  const impulses = [];
  const shoving = shoveBody(actor.body, stand.world, () => 0, (_segment, impulse) => impulses.push([impulse.x, impulse.y, impulse.z]));
  assert.ok(!shoving.refused, shoving.refused);
  try {
    stand.step(3);
    assert.ok(memory.decisions > 0, "the memoryful script actually decided");
    shoving.shove(1, 0);
    const roots = { actor: actor.state, shoving: shoving.state }, before = structuredClone(memory);
    const saved = saveStand(stand.world, roots);
    stand.step(3);
    const first = { memory: structuredClone(memory), cache: structuredClone(actor.state.script), impulses: structuredClone(impulses) };
    assert.ok(first.memory.decisions > before.decisions);
    assert.deepEqual(first.impulses, [[0, 0, 1]]);
    loadStand(stand.world, roots, saved);
    assert.deepEqual(memory, before, "the script closure still holds the restored state object");
    impulses.length = 0;
    stand.step(3);
    assert.deepEqual({ memory: structuredClone(memory), cache: structuredClone(actor.state.script), impulses }, first);
  } finally { shoving.dispose(); actor.dispose(); stand.dispose(); }
});

import { stockClearance } from "../../src/skills/locomotion/shared/navigation/clear-step.ts";
import { bodyClearance } from "../../src/skills/locomotion/shared/navigation/sensed-bounds.ts";
import { arenaSolids } from "../../src/game/arena/solids.ts";

/**
 * A real low quadruped reproduces its horizontal clearance being mistaken for vertical floor
 * penetration; the same case retains avoidance of the arena parapet.
 */
test("a low quadruped clears its supporting arena floor while retaining real parapet avoidance", async () => {
  const spec = modelSpec("reptile"), stand = await coreStand(spec);
  const body = stockBody(stand.built, stand.world, { servoSeconds: .1, motor: PAW_MOTOR.make() });
  try {
    const solids = arenaSolids(), ground = solids.find(one => one.name === "ground"), wall = solids.find(one => one.name === "room.wall.0.collider");
    assert.ok(ground && wall && wall.kind === "box", "the existing arena floor and vertical parapet fixture are present");
    const centre = body.commanded.view.balance.centre, y = centre.y;
    assert.ok(bodyClearance(spec) > y - body.commanded.view.balance.support.y, "the real low body reaches the former floor-overlap error");
    const clear = stockClearance(spec), view = { ...body.commanded.view, senses: { ...body.commanded.view.senses, solids: [ground] } };
    assert.equal(clear.exit(view, null), null);
    assert.deepEqual(clear.keepClear(view, 0, [1, 0]), [1, 0]);
    view.senses.solids = [ground, wall];
    view.legs = { ...view.legs, centre: new Vector3(wall.centre[0], y, wall.centre[2]) };
    assert.notEqual(clear.exit(view, null), null, "a real vertical obstacle still requires an exit");
    view.legs = { ...view.legs, centre: new Vector3(wall.centre[0], y, wall.centre[2] - wall.size[2] / 2 - bodyClearance(spec) - .1) };
    assert.notDeepEqual(clear.keepClear(view, 0, [1, 0]), [1, 0], "the walk into the parapet is still blocked or steered");
  } finally { body.dispose(); stand.dispose(); }
});

import { COVER_GUARD } from "../../src/skills/guard/cover-guard/index.ts";
import { LOW_KICK_PART } from "../../src/skills/strikes/low-kick/index.ts";
import { supportReadiness } from "../../src/skills/strikes/shared/support-readiness.ts";
import { STAGED_DOWN } from "../../src/skills/recovery/staged-down/index.ts";
import { stepUpTuning } from "../../src/skills/recovery/shared/staged/records.ts";
import { TROT_PART } from "../../src/skills/locomotion/paw-trot/index.ts";
import { CRAWL_PART } from "../../src/skills/locomotion/paw-crawl/index.ts";
import { BITE_PART } from "../../src/skills/strikes/bite/index.ts";
import { ROLL_POSES } from "../../src/skills/recovery/shared/staged/stages.ts";
import { configuredAims } from "../../src/skills/assembly/action-config.ts";
import { makeSkills } from "../../src/skills/assembly/assembly.ts";
import { LEG_RESOURCE, TRUNK_RESOURCE, poseResource, hasResource } from "../../src/skills/framework/action.ts";
import { MOVE_PART } from "../../src/skills/locomotion/move/index.ts";

/**
 * Valid segment names collided with logical services, and a bearing end without an effector lost
 * its support channels.
 */
test("resource compilation separates segment names from services and uses physical bearing chains", () => {
  const resources = actionResources(["hip flexion", "arm flexion"], [{ segment: "assist", channels: ["arm flexion"] }],
    [{ name: "support", segment: "bare-foot", channels: ["hip flexion"] }], ["assist"]);
  assert.deepEqual(resources.controls([LEG_RESOURCE]), ["balance", "effector:bare-foot", "channel:hip flexion"]);
  assert.deepEqual(resources.controls([TRUNK_RESOURCE]), []);
  assert.equal(resources.overlap([segmentResource("assist")], [ASSIST_RESOURCE]), false);
  assert.equal(resources.overlap([segmentResource("assist")], [poseResource("assist")]), true);
  assert.doesNotThrow(() => resources.validate([LEG_RESOURCE, segmentResource("bare-foot")], { legs: null, pushes: [{ channel: "hip flexion", speed: 0, level: 1 }] }));
  assert.equal(hasResource(structuredClone([segmentResource("assist")]), segmentResource("assist")), true);
});

/**
 * Stock physical feet without optional actuators and an opaque renamed hand failed before their
 * skill assembly could stand.
 */
test("Option skills assemble with physical feet alone and an effector named assist", async () => {
  const rename = value => Array.isArray(value) ? value.map(rename) : value && typeof value === "object" ? Object.fromEntries(Object.entries(value).map(([key, one]) => [key, rename(one)]))
    : value === "hand.left" ? "assist" : value;
  const variants = [
    { ...stock, effectors: stock.effectors.filter(effector => !effector.segment.startsWith("foot.")) },
    rename(stock),
  ];
  for (const spec of variants) {
    const stand = await coreStand(spec), actor = stockBody(stand.built, stand.world, { servoSeconds: .1 });
    let skills;
    try {
      skills = makeSkills(actor.commanded, stand.world.clock, partLookup, { legs: partLookup.fitting("locomotion", spec), guards: partLookup.selected("guard", spec), navigation: partLookup.candidates("navigation")[0],
        actions: [], executors: [] }, configuredAims(partLookup, spec, [], rulebook("arena")));
      actor.mind.drive((view, dt) => skills.command(view, standIntent(0), dt));
      stand.step(120);
      assert.equal(actor.commanded.view.down, false, "the assembled services hold the altered body standing");
      for (const segment of stand.built.segments.values()) assert.ok([segment.pose.position.x, segment.pose.position.y, segment.pose.position.z].every(Number.isFinite));
    } finally { skills?.release(actor.commanded.view, "replaced"); actor.dispose(); stand.dispose(); }
  }
});

/**
 * Admitted null guard tuning, absent staged channels and zero divisors threw during construction;
 * a neutral-only hand received an undeclared open command.
 */
test("admission resolves guard, staged channels and timed strike and gait settings before construction", () => {
  const hand = stock.segments.find(segment => segment.name === "hand.left"), neutral = { ...hand, configurations: { initial: "neutral", shapes: { neutral: hand.shape } } };
  const spec = { ...stock, segments: stock.segments.map(segment => segment === hand ? neutral : segment) };
  assert.match(COVER_GUARD.fits(spec, COVER_GUARD.defaults, partLookup), /hand.left.*open.*configuration/);
  assert.deepEqual(COVER_GUARD.faults({ kind: "cover-guard", tuning: { covering: null } }), ["invalid guard tuning"]);
  assert.match(COVER_GUARD.fits(stock, { kind: "cover-guard", tuning: { covering: null } }, partLookup), /invalid guard tuning/);
  const staged = { ...stock, skills: [...stock.skills, "staged-down/staged-down"] };
  const tuning = structuredClone(stepUpTuning(staged));
  tuning.stages.fold = { ...tuning.stages.fold, scale: 1, posture: { "unknown channel": 0 } };
  assert.deepEqual(STAGED_DOWN.faults({ kind: "staged-down", tuning }), []);
  assert.match(STAGED_DOWN.fits(staged, { kind: "staged-down", tuning }, partLookup), /unknown channel/);
  assert.match(LOW_KICK_PART.fits(stock, { kind: "low-kick", tuning: { chamberSeconds: 0 } }, partLookup), /invalid low kick/);
  const reptile = modelSpec("reptile");
  for (const [part, tuning] of [[TROT_PART, { speed: 0 }], [CRAWL_PART, { settle: 0, shift: 0, swing: 0, plant: 0 }], [BITE_PART, { prepare: 0 }], [BITE_PART, { snap: 0 }]]) {
    const config = { ...part.defaults, tuning };
    assert.match(part.fits(reptile, config, partLookup), /invalid .*settings/);
    assert.notDeepEqual(part.faults(config, partLookup), []);
  }
  assert.equal(TROT_PART.fits(reptile, { ...TROT_PART.defaults, tuning: { settle: 0 } }, partLookup), null);
  assert.ok(Object.isFrozen(ROLL_POSES.wind) && Object.isFrozen(ROLL_POSES.swing));
});

/**
 * Saving the default assembly omitted its hidden aim's memory and retained later calls after
 * restoration.
 */
test("default skill assembly roots the one configured memoryful aim", async () => {
  const stand = await coreStand(stock), body = stockBody(stand.built, stand.world, { servoSeconds: .1 });
  let made = 0, aim;
  const memory = { calls: 0 };
  const custom = {
    ...partLookup,
    of(role, config) {
      if (role === "aim" && config.kind === "remember-aim") return { make() { made++; return Object.assign(() => { memory.calls++; return null; }, { state: memory }); } };
      if (role === "executor" && config.kind === "read-aim") return { make(given) {
        aim = given.aim;
        return { state: {}, needs: () => [], readiness: () => ({ kind: "blocked", reason: "probe" }), update: () => [], start() {}, command: () => ({}), resume() {} };
      } };
      return partLookup.of(role, config);
    },
  };
  const navigation = partLookup.candidates("navigation")[0];
  const actions = [{ name: "remember", executor: "reader", effectors: [], aim: { kind: "remember-aim" } }];
  let skills;
  try {
    skills = makeSkills(body.commanded, stand.world.clock, custom, { legs: partLookup.fitting("locomotion", stock), guards: partLookup.selected("guard", stock), navigation,
      executors: [{ kind: "read-aim", name: "reader" }], actions }, configuredAims(custom, stock, actions, rulebook("arena")));
    assert.equal(made, 1);
    const target = { kind: "point", at: [0, 0, 0] };
    aim(body.commanded.view, target, "remember", "hand.left");
    const saved = saveState(skills.state);
    aim(body.commanded.view, target, "remember", "hand.left"); aim(body.commanded.view, target, "remember", "hand.left");
    assert.deepEqual(memory, { calls: 3 });
    loadState(skills.state, saved);
    assert.deepEqual(memory, { calls: 1 });
  } finally { skills?.release(body.commanded.view, "replaced"); body.dispose(); stand.dispose(); }
});

/**
 * In fights a kick begun while the balance still swung its standing foot never came to its blow 39% of the time, against
 * 11%; with a punch turning its trunk, 33% (71% with both). Set to, a kick waits for that foot and holds the trunk. Waiting it
 * named no place to kick from, so beside a body lying only the foot in the air had one and the walk's goal changed feet with
 * nine steps in ten: it names its place through the step.
 */
test("a kick set so waits for its standing foot to land and keeps a punch off its trunk", async () => {
  const stand = await coreStand(stock), body = stockBody(stand.built, stand.world, { servoSeconds: .1 }), hub = createSenses(stand.world);
  try {
    hub.add({ id: "foe", side: "foe", built: stand.built, out: () => false });
    const senses = hub.add({ id: "kicker", side: "kicker", built: stand.built, out: () => false })();
    const kick = (held) => LOW_KICK_PART.make({ body: body.commanded, aim: () => ({ at: [0, 0, 1] }) }, { kind: "low-kick", ...held }, [{ name: "low-kick" }]);
    const view = { ...body.commanded.view, senses, legs: { ...body.commanded.view.legs, own: { foot: "foot.left" } } };
    const target = { kind: "body", body: "foe", region: { kind: "segment", segment: "upperTrunk" } };
    const asked = (one, foot) => one.readiness(view, "low-kick", foot, target, { lower: 0 });
    const set = kick({ landed: 1, trunk: 1 }), free = kick({});
    const waits = asked(set, "foot.right");
    assert.deepEqual([waits.kind, waits.reason], ["position", "its standing foot is in a step"]);
    assert.deepEqual(waits.window, asked(free, "foot.right").window, "it names the place it kicks from");
    assert.deepEqual(asked(set, "foot.left"), asked(free, "foot.left"), "the foot in the air is the one that kicks");
    assert.notEqual(asked(free, "foot.right").reason, waits.reason, "unset, it begins as it did");
    assert.deepEqual([set, free].map((one) => hasResource(one.needs("low-kick", "foot.right"), TRUNK_RESOURCE)), [true, false]);
  } finally { hub.dispose(); body.dispose(); stand.dispose(); }
});

/**
 * In the Crypt the step a kick takes first ran out its second with that foot in the air 71 times in 262, and the kick asked for his
 * weight on it: 24% of the steps cut short came to a swing, 84% of those let finish. No drill starts a kick from so wide a stance.
 */
test("a kick whose standing foot is in the air as its step in runs out of time lets the foot land first", async () => {
  const stand = await coreStand(stock, { posture: { "hip.left abduction": .35, "hip.right abduction": .35 } });
  const body = stockBody(stand.built, stand.world, { servoSeconds: .1 }), hub = createSenses(stand.world);
  try {
    hub.add({ id: "foe", side: "foe", built: stand.built, out: () => false });
    const senses = hub.add({ id: "kicker", side: "kicker", built: stand.built, out: () => false })();
    const stage = (phase) => {
      const kick = LOW_KICK_PART.make({ body: body.commanded, aim: () => ({ at: [0, 0, 1] }) }, { kind: "low-kick" }, [{ name: "low-kick" }]);
      const still = body.commanded.view, view = { ...still, down: false, senses, legs: { ...still.legs, phase, own: null } };
      const request = { id: 1, action: "low-kick", effector: "foot.right", target: { kind: "body", body: "foe", region: { kind: "segment", segment: "upperTrunk" } } };
      kick.start(view, request, { lower: 0 });
      assert.equal(kick.state.live.stage, "gather", "so wide a stance is stepped in first");
      for (let k = 0; k < 126; k++) kick.update(view, [request], { lower: 0 }, 1 / 120);
      return kick.state.live.stage;
    };
    assert.deepEqual(["shift", "swing"].map(stage), ["transfer", "gather"]);
  } finally { hub.dispose(); body.dispose(); stand.dispose(); }
});

/**
 * In 48 starts of the Crypt 78 kicks ran out of time bringing his weight onto the standing foot, which had moved 6 cm (the median)
 * since the kick began: he stood quiet over where it had been. Of 505 whose foot moved over 4 cm, most of them just stepped in and
 * bearing nothing yet, 430 were given up. No drill moves a foot he is about to stand on.
 */
test("a kick set so brings the weight over its standing foot where that foot is now", async () => {
  const stand = await coreStand(stock), body = stockBody(stand.built, stand.world, { servoSeconds: .1 }), hub = createSenses(stand.world);
  try {
    hub.add({ id: "foe", side: "foe", built: stand.built, out: () => false });
    const senses = hub.add({ id: "kicker", side: "kicker", built: stand.built, out: () => false })();
    const still = { ...body.commanded.view, down: false, senses }, left = still.legs.ends["foot.left"];
    const moved = { ...still, legs: { ...still.legs, ends: { ...still.legs.ends, "foot.left": { ...left, middle: left.middle.add(new Vector3(.1, 0, 0)) } } } };
    const goes = (set) => {
      const kick = LOW_KICK_PART.make({ body: body.commanded, aim: () => ({ at: [0, 0, 1] }) }, { kind: "low-kick", ...set }, [{ name: "low-kick" }]);
      const request = { id: 1, action: "low-kick", effector: "foot.right", target: { kind: "body", body: "foe", region: { kind: "segment", segment: "upperTrunk" } } };
      kick.start(still, request, { lower: 0 });
      kick.update(moved, [request], { lower: 0 }, 1 / 120);
      assert.equal(kick.state.live.stage, "transfer", "his weight is on its way");
      return kick.command(moved, 1, { lower: 0 }).legs.centre[0] - left.middle.x;
    };
    assert.deepEqual([{}, { follows: 1 }, { lands: 1 }].map((set) => +goes(set).toFixed(6)), [0, .1, .1]);
  } finally { hub.dispose(); body.dispose(); stand.dispose(); }
});

/**
 * At a fallen skeleton he went down 1.5 times in 90 s, eight falls in ten as his kicking foot came down: held over the middle of his
 * standing foot, his weight went past its outer edge, where no step of the kicking foot catches it but one across. No other test
 * reads to which side of that foot his weight is asked.
 */
test("a kick set so holds the weight on the kicking foot's side of its standing foot's middle", async () => {
  const stand = await coreStand(stock), body = stockBody(stand.built, stand.world, { servoSeconds: .1 }), hub = createSenses(stand.world);
  try {
    hub.add({ id: "foe", side: "foe", built: stand.built, out: () => false });
    const senses = hub.add({ id: "kicker", side: "kicker", built: stand.built, out: () => false })();
    const view = { ...body.commanded.view, down: false, senses }, { ends } = view.legs;
    const inward = (set, foot, standing) => {
      const kick = LOW_KICK_PART.make({ body: body.commanded, aim: () => ({ at: [0, 0, 1] }) }, { kind: "low-kick", ...set }, [{ name: "low-kick" }]);
      const request = { id: 1, action: "low-kick", effector: foot, target: { kind: "body", body: "foe", region: { kind: "segment", segment: "upperTrunk" } } };
      kick.start(view, request, { lower: 0 });
      kick.update(view, [request], { lower: 0 }, 1 / 120);
      assert.equal(kick.state.live.stage, "transfer", "his weight is on its way");
      const [x] = kick.command(view, 1, { lower: 0 }).legs.centre, from = ends[standing].middle.x;
      return +((x - from) * Math.sign(ends[foot].middle.x - from)).toFixed(4);
    };
    const both = (set) => [inward(set, "foot.right", "foot.left"), inward(set, "foot.left", "foot.right")];
    assert.deepEqual([{}, { inside: .02 }].map(both), [[0, 0], [.02, .02]]);
  } finally { hub.dispose(); body.dispose(); stand.dispose(); }
});

/**
 * At a fallen skeleton a kick swung on by the clock, its leg still short of the fold it was asked, and took .4 HP less of him in 90 s
 * than one that waits for its leg. The kick drill scores the blow, not when a stage ends.
 */
test("a kick set so drives once its leg is folded, not as the fold's time is over", async () => {
  const stand = await coreStand(stock), body = stockBody(stand.built, stand.world, { servoSeconds: .1 }), hub = createSenses(stand.world);
  try {
    hub.add({ id: "foe", side: "foe", built: stand.built, out: () => false });
    const senses = hub.add({ id: "kicker", side: "kicker", built: stand.built, out: () => false })(), dt = 1 / 120;
    stand.step(stand.seconds(.2));
    const { legs, angles } = body.commanded.view, sole = legs.ends["foot.left"].middle;
    const over = { ...legs, centre: new Vector3(sole.x, legs.centre.y, sole.z), velocity: new Vector3(), own: null, phase: "stand" };
    const view = { ...body.commanded.view, down: false, senses, legs: over };
    const drives = (set, folds) => {
      const kick = LOW_KICK_PART.make({ body: body.commanded, aim: () => ({ at: [0, 0, 1] }) }, { kind: "low-kick", ...set }, [{ name: "low-kick" }]);
      const request = { id: 1, action: "low-kick", effector: "foot.right", target: { kind: "body", body: "foe", region: { kind: "segment", segment: "upperTrunk" } } };
      const { state } = kick;
      kick.start(view, request, { lower: 0 });
      for (let k = 0; k < 240 && state.live.stage !== "chamber"; k++) kick.update(view, [request], { lower: 0 }, dt);
      assert.equal(state.live.stage, "chamber", "his weight is over the standing foot");
      const seen = folds ? { ...view, angles: { ...angles, ...state.live.goals } } : view;
      let ticks = 0;
      while (state.live.stage === "chamber" && ticks < 20) ticks++, kick.update(seen, [request], { lower: 0 }, dt);
      return [state.live.stage, ticks];
    };
    const [clock, waits, folded] = [drives({}, false), drives({ posed: 1 }, false), drives({ posed: 1 }, true)];
    assert.equal(clock[0], "extend", "by the clock it drives with its leg not folded");
    assert.deepEqual(waits, ["chamber", 20], "it waits for its leg");
    assert.deepEqual(folded, ["extend", 1], "its leg folded, it drives at once");
  } finally { hub.dispose(); body.dispose(); stand.dispose(); }
});

/**
 * In the Crypt he stood over a fallen foe with an arm on a tomb, shifted his weight for the kick 35 times and never swung, each settle
 * running out its time too: the arm counted as a hand or a knee on the floor. An empty Arena has nothing of that height to lean on.
 */
test("an arm that leans on something beside him is no support of a kick's, one on the floor is", async () => {
  const stand = await coreStand(stock);
  try {
    stand.step(stand.seconds(.2));
    const { built } = stand, arm = built.segments.get("upperArm.left").body;
    const beside = stand.world.physics.addFixedBox([5, .5, 5], [1, 1, 1]);
    const leaning = (on) => {
      const contact = { fixed: on.id, other: null, impulse: 1, normal: [0, -1, 0] };
      const { contactsOf } = built.physics;
      const support = supportReadiness({ ...built, segments: built.segments,
        physics: { contactsOf: (body) => body === arm ? [contact] : contactsOf.call(built.physics, body) } });
      support.read(new Vector3(0, 1, 0), new Vector3(), 1 / 120);
      assert.ok(support.state.loads.left > 0 && support.state.loads.right > 0, "he stands on both feet");
      return support.state.otherSupport;
    };
    assert.deepEqual([leaning(beside), leaning(stand.floor)], [false, true]);
  } finally { stand.dispose(); }
});

/**
 * A wide placed Warrior cancels its own weight shift when tracking lags, repeating planted-foot
 * attempts. Preserve the lift request through that observed lag and release it for a real catch; a
 * recovery drill does not isolate cancellation ownership.
 */
test("idle foot placement survives its own weight-shift tracking error and yields to a catch", async () => {
  const stand = await coreStand(stock, {posture:{"hip.left abduction":.35,"hip.right abduction":.35}});
  const body = stockBody(stand.built, stand.world, {servoSeconds:.1});
  try {
    const legs = locomotion(feetOf(stock), null, {builtFooting:standingFooting(stand.built)});
    const ends = Object.fromEntries(Object.entries(body.commanded.view.balance.ends).map(([name,end]) => [name,{...end,touching:true}]));
    const view = {...body.commanded.view, time:1, born:0, down:false, balance:{...body.commanded.view.balance, phase:"stand", velocity:new Vector3(), planVelocity:new Vector3(), own:null, ends}};
    const first = legs.goal(view, {walk:null,face:0}, 1.05).goal;
    assert.ok(first?.swing, "the wide placed pose must request a neutral-footing step");
    const shifting = {...view, time:1.1, balance:{...view.balance, phase:"shift", planVelocity:new Vector3(.11,0,0)}};
    const next = legs.goal(shifting, {walk:null,face:0}, .01).goal;
    assert.deepEqual(next.swing, first.swing, "tracking lag must retain the pending lift and its target");
    const catchView = {...shifting, balance:{...shifting.balance, own:{...first.swing,shift:false}}};
    legs.goal(catchView, {walk:null,face:0}, .01);
    assert.deepEqual({idle:legs.state.idle, placing:legs.state.placing}, {idle:{seconds:0,target:null,centre:null,turn:false},placing:null}, "balance-owned catch releases idle placement and its centering target");
  } finally {body.dispose();stand.dispose();}
});
