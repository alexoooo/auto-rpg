import assert from "node:assert/strict";
import test from "node:test";
import { existsSync } from "node:fs";
import { deepFreeze, loadState, saveState } from "../src/core/state.ts";
import { Vector3 } from "../src/core/math/vector.ts";
import { encodeExact, decodeExact } from "../src/app/apart/codec.ts";
import { openWorld } from "../src/app/browser/worker/client.ts";
import { readView } from "../src/core/bodies/build/read-view.ts";
import { rulebook } from "../src/combat/rulebook.ts";
import { sourced } from "../src/core/quantity.ts";
import { Worker } from "node:worker_threads";
import { replyBox } from "../src/app/apart/box.ts";
import { waitPast } from "../src/app/apart/wire.ts";
import { unpackedTrees } from "../src/core/data/heap-trees.ts";
import { browserMindWorkers } from "../src/app/browser/worker/minds.ts";

/**
 * Reproduce Random Crypt startup blocking before nested workers initialize: the pool stays pending
 * until every worker acknowledges startup, and a failed startup stops the whole pool. Node skill
 * drills start threads through a different transport.
 */
test("browser mind pools wait for every worker to initialize before the world can block", async () => {
  const original = globalThis.Worker, workers = [];
  class WorkerStub {
    listeners = new Map();
    sent = [];
    stopped = 0;
    constructor() { workers.push(this); }
    addEventListener(type, listener) { this.listeners.set(type, listener); }
    removeEventListener(type, listener) { if (this.listeners.get(type) === listener) this.listeners.delete(type); }
    postMessage(message) { this.sent.push(message); }
    terminate() { this.stopped++; }
    emit(type, event) { this.listeners.get(type)?.(event); }
  }
  globalThis.Worker = WorkerStub;
  try {
    let ready = false;
    const opening = Promise.resolve(browserMindWorkers(2)).then(pool => { ready = true; return pool; });
    await Promise.resolve();
    assert.equal(ready, false, "world construction must yield while its nested workers start");
    workers[0].emit("message", { data: { kind: "ready" } });
    await Promise.resolve();
    assert.equal(ready, false, "the pool needs both workers");
    workers[1].emit("message", { data: { kind: "ready" } });
    const pool = await opening;
    assert.equal(ready, true);
    pool.dispose();
    assert.deepEqual(workers.map(worker => ({ start: worker.sent[0].kind, stopped: worker.stopped, listeners: worker.listeners.size })),
      [{ start: "start", stopped: 1, listeners: 0 }, { start: "start", stopped: 1, listeners: 0 }]);

    const failed = browserMindWorkers(2);
    workers[2].emit("error", { message: "mind module failed" });
    await assert.rejects(failed, /mind module failed/);
    assert.deepEqual(workers.slice(2).map(worker => worker.stopped), [1, 1]);
  } finally { globalThis.Worker = original; }
});

/**
 * Reproduce saved-record discriminator and prototype-key loss. A data failure, read from the
 * result directly; a skill drill cannot establish it.
 */
test("saved user discriminators and prototype keys retain whole records and sharing", () => {
  const item = JSON.parse('{"~":"vector","at":[1,2,3],"label":"keep","__proto__":{"keep":true}}');
  item.self = item;
  const live = { item, alias: item, vector: new Vector3(1, 2, 3) };
  const saved = structuredClone(saveState(live));
  const fork = { item: {}, alias: {}, vector: new Vector3() };
  loadState(fork, saved);
  assert.deepEqual(fork.item, item);
  assert.equal(fork.item, fork.alias);
  assert.equal(fork.item.self, fork.item);
  assert.deepEqual(fork.vector, live.vector);
});

/**
 * Reproduce mutable container constants: maps, sets and typed arrays that a freeze leaves
 * writable. A data failure a skill drill cannot establish.
 */
test("constants refuse containers whose mutation Object.freeze cannot prevent", () => {
  for (const value of [new Map([["a", { count: 1 }]]), new Set(["a"])]) {
    assert.throws(() => deepFreeze({ value }), /mutable containers/);
  }
});

/**
 * Reproduce sparse arrays compacted by saving. A data failure a skill drill cannot establish.
 */
test("saving sparse arrays preserves absent indices and clears stale live elements", () => {
  const source = { values: [1, , 3] }, target = { values: [0, 2, 0, 4] };
  loadState(target, structuredClone(saveState(source)));
  assert.deepEqual(target, source);
  assert.equal(Object.hasOwn(target.values, 1), false);
});

/**
 * Reproduce absent array indices becoming present `null` elements in worker text; compare the
 * complete sparse array alongside real `undefined` entries and escaped user tags.
 */
test("worker text preserves user tags and own prototype keys alongside exact numbers", () => {
  const value = JSON.parse('{"__proto__":{"keep":true},"tags":[{"$n":"NaN"},{"$u":1},{"$f":{"offset":0,"length":2}},{"$o":[]}]}');
  value.numbers = [NaN, Infinity, -Infinity, -0, undefined];
  value.sparse = [1, , undefined, , 3];
  value.tags.push({ $a: { length: 0, entries: [] } });
  value.tags.push({ $r: 1 });
  value.again = value.tags;
  const read = decodeExact(encodeExact(value));
  assert.deepEqual(read, value);
  assert.equal(read.tags, read.again);
});

/**
 * Reproduce a full reply ring deadlocking the wait for a worker's completion. A lifecycle failure
 * a skill drill cannot establish.
 */
test("waiting for worker completion drains a full reply ring", async () => {
  const box = replyBox(256), control = new Int32Array(new SharedArrayBuffer(4)), replies = [];
  const worker = new Worker(`const {workerData} = require('node:worker_threads');
    import(workerData.module).then(({replyBox}) => {
      const box = replyBox(workerData.box);
      box.put('a'.repeat(200)); box.put('b'.repeat(200));
      Atomics.store(workerData.control, 0, 2); Atomics.notify(workerData.control, 0);
    });`, { eval: true, workerData: { module: new URL("../src/app/apart/box.ts", import.meta.url).href, box: box.buffer, control } });
  try {
    const drain = () => { for (let text = box.take(); text !== null; text = box.take()) replies.push(text); };
    waitPast(control, 0, 1, { spin: 0, timeout: 2000, drain });
    drain();
    assert.deepEqual(replies, ["a".repeat(200), "b".repeat(200)]);
  } finally { await worker.terminate(); }
});

/**
 * Reproduce nested rulebook aliasing: a caller's later write changing a constructed rulebook. A
 * data failure a skill drill cannot establish.
 */
test("rulebook construction snapshots nested caller policy", () => {
  const life = { vital: sourced(2, "1", "life", "fixture"), trunk: sourced(1, "1", "life", "fixture"), limb: sourced(.5, "1", "life", "fixture") };
  const rules = rulebook("arena", { life });
  life.trunk = { ...life.trunk, value: 7 };
  assert.equal(rules.life.trunk.value, 1);
  assert.ok(Object.isFrozen(rules.life));
  assert.ok(Object.isFrozen(rules.life.trunk));
});

/**
 * Reproduce cached-contact identity mutation across repeated reads. A data failure a skill drill
 * cannot establish.
 */
test("read contacts preserve cached engine identities across repeated unfiltered reads", () => {
  const body = { id: 1, pose: { name: "fixture", position: new Vector3(), rotation: {} } };
  const contact = { other: body, impulse: 1, point: [0, 0, 0], normal: [0, 1, 0], pairs: [] };
  const built = {
    segments: new Map([["fixture", { body, pose: body.pose, spec: { name: "fixture" }, rigid: {}, rest: {}, frame: {} }]]),
    joints: new Map(), spec: {}, configurations: { model: {}, state: {} },
    physics: { contactsOf: () => [contact], contactManifoldsOf: () => [], gravity: [0, -9.8, 0] },
  };
  const view = readView(built), own = view.segments.get("fixture").body;
  assert.equal(view.physics.contactsOf(own)[0].other, own);
  assert.equal(view.physics.contactsOf(own)[0].other, own);
  assert.equal(contact.other, body);
});

/**
 * Reproduce detached limbs retaining articulated impact mass. Read from the contact mass directly;
 * a skill drill does not sever a limb and then strike with it.
 */
test("a released joint gives its detached component an independent floating contact mass", async () => {
  const { coreStand } = await import("./harness/core-stand.mjs");
  const { modelSpec } = await import("../src/core/bodies/models.ts");
  const { contactMass } = await import("../src/core/bodies/build/contact-mass.ts");
  const stand = await coreStand(modelSpec("man"), { ground: false });
  try {
    const { built } = stand, segment = built.segments.get("hand.right");
    const mass = contactMass(built), point = [segment.pose.position.x, segment.pose.position.y, segment.pose.position.z];
    mass.update();
    const joined = mass.mobility(segment, point);
    const wrist = [...built.joints.values()].find((joint) => joint.child === segment);
    wrist.joint.release();
    assert.equal(wrist.attached(), false, "the physical joint must reach the severed case");
    mass.update();
    const isolated = contactMass({ ...built, segments: new Map([[segment.spec.name, segment]]), joints: new Map() });
    isolated.update();
    assert.deepEqual(mass.mobility(segment, point), isolated.mobility(segment, point));
    assert.notDeepEqual(joined, isolated.mobility(segment, point));
  } finally { stand.dispose(); }
});

// The Arena winner's bar kept draining after the verdict. Match results stop at the verdict and miss the aftermath.
test("the life drain stops at the verdict while the Arena world keeps stepping", async () => {
  await import("./harness/preload-data.mjs");
  const { buildBout, buildTeamBout } = await import("../src/app/node/evaluation.ts");
  const ends = [{ kind: "drain", from: 0, over: 1 }];
  const side = { model: "man", count: 1, loadout: { left: "empty", right: "empty" } };
  for (const build of [() => buildBout({ left: "man", right: "man", ends }), () => buildTeamBout({ left: side, right: side, ends })]) {
    const built = await build();
    try {
      const bout = built.duel ?? built.bout, [left, right] = built.duel ? Object.values(bout.duelists) : bout.members;
      built.world.step();
      assert.equal(bout.life(left.id), 1 - bout.clock, "the configured drain must already be taking life");
      right.pool.slay();
      built.world.step();
      assert.deepEqual(bout.verdict, { winner: "left", ending: "drained", time: bout.clock });
      const life = bout.life(left.id);
      assert.equal(life, 1 - bout.verdict.time, "include the verdict step's drain");
      built.world.step(3);
      assert.ok(bout.clock > bout.verdict.time);
      assert.equal(bout.life(left.id), life);
    } finally { built.dispose(); }
  }
});

/**
 * Reproduce partial stage builds leaking their minds. A lifecycle failure a completed bout does
 * not exercise.
 */
test("a failed stage build releases the minds it creates before awaiting the engine", async () => {
  const { teamStage } = await import("../src/app/worker/stage.ts");
  const { CONTEXT } = await import("../src/app/node/context.ts");
  const side = { model: "man", count: 1, loadout: { left: "empty", right: "empty" } };
  let made = 0, disposed = 0;
  await assert.rejects(teamStage(CONTEXT, { recipe: { left: side, right: side }, aftermath: 0, engine: "missing-engine" }, {
    minds: () => { made++; return { dispose() { disposed++; } }; },
  }));
  assert.equal(made, 1, "the fixture must reach the owned minds before engine refusal");
  assert.equal(disposed, made);
});

/**
 * Reproduce shape configurability granting a non-extremity an injury exemption. Read from the
 * wound directly; a skill drill cannot establish it.
 */
test("configurable non-extremities take the same collision injury as their unchanged shape", async () => {
  const { modelSpec } = await import("../src/core/bodies/models.ts");
  const { freshEngine } = await import("./harness/core-stand.mjs");
  const { createWorld } = await import("../src/core/world/world.ts");
  const { buildBody } = await import("../src/core/bodies/build/build-body.ts");
  const { centreOfToRef } = await import("../src/core/bodies/read-motion.ts");
  const { createPool } = await import("../src/combat/pool.ts");
  const { watchBlows } = await import("../src/combat/blows.ts");
  const engine = await freshEngine(), base = modelSpec("man"), head = base.segments.find(segment => segment.name === "head");
  const rules = rulebook("arena");
  const collide = (configurable) => {
    const segment = { ...head, ...configurable ? { configurations: { initial: "normal", shapes: { normal: head.shape } } } : {} };
    const spec = { ...base, mass: head.mass, segments: [segment], joints: [], held: [], effectors: [], ends: [],
      wounds: { hp: base.wounds.hp, vital: ["head"], whole: [], limbs: [], bareExtremities: [] } };
    const world = createWorld(engine, { gravity: false }), fighters = [];
    let watch;
    try {
      for (const i of [0, 1]) {
        const built = buildBody(spec, world, { position: [0, 0, i * .4] });
        fighters.push({ id: String(i), side: String(i), built, pool: createPool(spec, rules) });
        const one = built.segments.get("head");
        one.body.applyImpulse(new Vector3(0, 0, (i ? -5 : 5) * one.rigid.mass), centreOfToRef(one, new Vector3()));
      }
      watch = watchBlows(world, fighters, rules);
      world.step(10);
      assert.ok(watch.blows.length, "the fixture must land a physical blow");
      return structuredClone(watch.blows);
    } finally { watch?.dispose(); for (const fighter of fighters) fighter.built.dispose(); world.dispose(); }
  };
  assert.deepEqual(collide(true), collide(false));
});

class WorkerStub {
  static latest;
  static postFailure = null;
  listeners = new Map();
  sent = [];
  terminated = false;
  constructor() { WorkerStub.latest = this; }
  postMessage(value) { if (WorkerStub.postFailure) throw WorkerStub.postFailure; this.sent.push(value); }
  addEventListener(kind, listener) {
    const list = this.listeners.get(kind) ?? [];
    list.push(listener); this.listeners.set(kind, list);
  }
  emit(kind, data) { for (const listener of this.listeners.get(kind) ?? []) listener(kind === "message" ? { data } : data); }
  terminate() { this.terminated = true; }
}

/**
 * Reproduce synchronous worker sends leaking startup or leaving earlier requests pending. A
 * lifecycle failure a completed bout does not exercise.
 */
test("a synchronous worker post failure closes startup and every pending request", async () => {
  const before = globalThis.Worker, failure = new Error("fixture post failure");
  globalThis.Worker = WorkerStub;
  try {
    WorkerStub.postFailure = failure;
    await assert.rejects(openWorld({ kind: "duel", start: {} }, new AbortController().signal), error => error === failure);
    assert.equal(WorkerStub.latest.terminated, true);
    WorkerStub.postFailure = null;
    const opening = openWorld({ kind: "duel", start: {} }, new AbortController().signal), worker = WorkerStub.latest;
    worker.emit("message", { kind: "ready", hz: 120, roster: [], frame: new Float64Array(4) });
    const link = await opening;
    const pending = assert.rejects(link.step(1), error => error === failure);
    WorkerStub.postFailure = failure;
    await assert.rejects(link.tape(), error => error === failure);
    await pending;
    assert.equal(worker.terminated, true);
  } finally { WorkerStub.postFailure = null; globalThis.Worker = before; }
});

/**
 * Reproduce worker requests completed by another request's reply or left pending at shutdown. A
 * lifecycle failure a completed bout does not exercise.
 */
test("world requests settle their own replies and reject on every terminal path", async (context) => {
  const before = globalThis.Worker;
  globalThis.Worker = WorkerStub;
  try {
    const controller = new AbortController();
    const opening = openWorld({ kind: "duel", start: {} }, controller.signal);
    const worker = WorkerStub.latest;
    worker.emit("message", { kind: "ready", hz: 120, roster: [], frame: new Float64Array(4) });
    const link = await opening;
    const first = link.step(1); let secondDone = false;
    const second = link.step(120).then(() => { secondDone = true; });
    const requests = worker.sent.filter((message) => message.kind === "step");
    worker.emit("message", { kind: "stepped", request: requests[0].request });
    await first;
    assert.equal(secondDone, false);
    worker.emit("message", { kind: "stepped", request: requests[1].request });
    await second;
    const one = link.tape(), two = link.tape();
    const tapes = worker.sent.filter((message) => message.kind === "tape");
    worker.emit("message", { kind: "tape", request: tapes[1].request, tape: [{ step: 120 }] });
    worker.emit("message", { kind: "tape", request: tapes[0].request, tape: [{ step: 1 }] });
    assert.deepEqual(await Promise.all([one, two]), [[{ step: 1 }], [{ step: 120 }]]);
    link.dispose();
    for (const path of ["dispose", "abort", "fault"]) await context.test(path, async () => {
      const signal = new AbortController(), opening = openWorld({ kind: "duel", start: {} }, signal.signal);
      const worker = WorkerStub.latest;
      worker.emit("message", { kind: "ready", hz: 120, roster: [], frame: new Float64Array(4) });
      const link = await opening;
      const step = assert.rejects(link.step(2)), tape = assert.rejects(link.tape());
      if (path === "dispose") link.dispose();
      else if (path === "abort") signal.abort(new Error("fixture abort"));
      else worker.emit("message", { kind: "fault", message: "fixture fault" });
      await Promise.all([step, tape]);
      await assert.rejects(link.step(1));
      await assert.rejects(link.tape());
    });
  } finally { globalThis.Worker = before; }
});


/**
 * Reproduce invalid character drafts throwing for overlapping or impossible geometry, finite
 * scaling factors overflowing or underflowing physical quantities, and mixed extremes collapsing a
 * hull. These admission failures happen before a world exists, so capability drills cannot
 * establish the returned refusal contract.
 */
test("external character settings return owner refusals for geometry and numeric limits", async () => {
  const { resolveCharacter, resolveCharacterChecked } = await import("../src/core/bodies/models.ts");
  const model = "man";
  assert.deepEqual(resolveCharacterChecked({ model, attributes: { size: -1 } }), { refused: "Size must be greater than zero." });
  assert.deepEqual(resolveCharacterChecked({ model, attributes: { weight: 1.5 } }), {
    refused: "Invalid man geometry: middleTrunk intersects upperArm.left; middleTrunk intersects upperArm.right",
  });
  const capsule = resolveCharacterChecked({ model, attributes: { weight: 100 } });
  assert.deepEqual(Object.keys(capsule), ["refused"]);
  assert.match(capsule.refused, /^no capsule .+ m long holds .+ m3$/);
  // One fixture for each scaling rule.
  for (const model of ["man", "rat"]) {
    const mass = model === "man" ? "the mass times the size cubed and the weight" : "mass times size cubed and weight";
    assert.deepEqual(resolveCharacterChecked({ model, attributes: { size: 1e308 } }), { refused: mass + " is outside finite numeric representation" });
    assert.deepEqual(resolveCharacterChecked({ model, attributes: { size: 1e-308 } }), { refused: mass + " underflows a positive physical quantity" });
  }
  assert.deepEqual(resolveCharacterChecked({ model, attributes: { size: 1e100, weight: 1e-300 } }), {
    refused: "Invalid man geometry: upperTrunk: the points lie in a plane and bound no volume",
  });
  const supported = { model, attributes: { size: 1.05, weight: 1.01, strength: 1.2, speed: .9, haste: 50 } };
  assert.deepEqual(resolveCharacterChecked(supported), resolveCharacter(supported));
});


/**
 * Reproduce explicit Option service tuning throwing for a wrong role and nested Move gait settings
 * bypassing validation. Check complete path-prefixed role, unknown-kind, value and malformed-shape
 * refusals, plus nested tuning removal; physical drills construct admitted settings and cannot
 * establish this configuration boundary.
 */
test("nested configured parts return whole role and value faults before graph traversal", async () => {
  const { GAME, MINDS } = await import("../src/app/catalog.ts");
  const tuned = legs => ({ ...MINDS["option-standard"].config, tuning: { parts: { legs } } });
  const move = legs => ({ kind: "move", gaits: [{ name: "square", label: "Square", legs }], otherwise: "square" });
  const cases = [
    ...[4, [], null].map(parts => [{ ...MINDS["option-standard"].config, tuning: { parts } }, ["tuning.parts: a record of service parts"]]),
    ...[4, [], null].map(tuning => [{ ...MINDS["option-standard"].config, tuning }, ["tuning: a record of research settings"]]),
    [tuned({ kind: "walk" }), ["tuning.parts.legs: a gait part cannot go where a locomotion part goes"]],
    [tuned({ kind: "missing" }), ['tuning.parts.legs: no part of kind "missing"']],
    [tuned(move({ kind: "run", tuning: { walk: { run: -1 } } })),
      ["tuning.parts.legs.gaits.0.legs: a walk and run's walk gives only the walk's settings, each finite, its run, turns and leg positive, timed to its haste to the power 0, 1/2 or 1"]],
    [tuned(move({ kind: "move" })), ["tuning.parts.legs.gaits.0.legs: a locomotion part cannot go where a gait part goes"]],
    [tuned(move({ kind: "missing" })), ['tuning.parts.legs.gaits.0.legs: no part of kind "missing"']],
    [tuned({ ...move({ kind: "walk" }), gaits: null }), ["tuning.parts.legs: gaits: a list of named gait parts"]],
    [tuned({ ...move({ kind: "walk" }), gaits: [null] }), ["tuning.parts.legs.gaits.0.legs: no part of kind undefined"]],
  ];
  for (const [config, faults] of cases) assert.deepEqual(GAME.treeFaults(config), faults);
  const configured = move({ kind: "run", tuning: { walk: { run: 1 } } });
  assert.deepEqual(GAME.treeFaults(tuned(configured)), [], "the valid nested configuration reaches the same admission path");
  assert.deepEqual(GAME.withoutTuning(configured), move({ kind: "run" }));
  assert.deepEqual(configured.gaits[0].legs.tuning, { walk: { run: 1 } }, "stripping owns its copy");
});

/**
 * The straight punch's Option holds the weights its aim picks a place on the trunk by, and they were
 * kept as research `tuning`, which a link drops: a Mind that named its Options punched elsewhere
 * once a link carried it, and the hub refused to play one.
 */
test("a part holds nothing by default that a link drops", async () => {
  const { GAME } = await import("../src/app/catalog.ts");
  const parts = Object.values(GAME.allParts()).filter((part) => part.defaults);
  assert.ok(parts.length > 50, `only ${parts.length} parts were read`);
  for (const { label, defaults } of parts) assert.deepEqual(GAME.withoutTuning(defaults), defaults, label);
});

/**
 * A fitted asset keeps one forest where it would keep one a horizon, reading the horizon as a
 * feature, and the game reads it as a forest a horizon, its readers unchanged. Verify each
 * horizon's forest reads what the keyed forest reads with the horizon set, to the bit, at features
 * on both sides of every split, with splits on the key above, below and between the others.
 */
test("a keyed forest fixed at each key reads what the forest reads at that key, to the bit", async () => {
  const { fixedAt, keyedForests, treesAt } = await import("../src/minds/option/predictions/value/boosted-trees.ts");
  const forest = { base: 0.125, trees: [
    [[2, 1.5, 1, 2], [0, 0.3, 3, 4], [1, -0.2, 5, 6], [0.1], [0.37], [-0.21], [2, 2.5, 7, 8], [0.05], [0.9]],
    [[0, 0.1, 1, 2], [2, 0.75, 3, 4], [0.011], [-0.3], [0.2]],
    [[1, 0.4, 1, 2], [0.7], [-0.07]],
  ] };
  const keys = [0.5, 1, 1.5, 2, 3];
  const fixed = keyedForests({ feature: 2, keys, forest });
  for (const [k, key] of keys.entries()) for (const a of [-1, 0.1, 0.2, 0.3, 1]) for (const b of [-1, -0.2, 0, 0.4, 2]) {
    assert.equal(treesAt(fixed[k], [a, b]), treesAt(forest, [a, b, key]), `key ${key} at ${a}, ${b}`);
    assert.ok(fixed[k].trees.flat().every((node) => node.length === 1 || node[0] !== 2), "a split on the key is left");
  }
  assert.deepEqual(fixedAt({ base: 1, trees: [[[0.5]]] }, 0, 3), { base: 1, trees: [[[0.5]]] });
});

/**
 * The search-order prior may read each Option beside the others on offer (`PRIOR_LINES`): in a
 * softmax over the Options, what each reads the same cancels, so the state's features act only
 * through splits with each Option's. An asset names the features it was fitted on, and the game
 * reads it by them. Verify two Options' numbers, less the most and less the mean on offer, their
 * place by price and how many are on offer; and that an asset naming either set is a prior, and
 * one naming neither is not.
 */
test("the search-order prior reads each Option beside the others on offer where its asset names those features", async () => {
  const { PRIOR_FEATURES, PRIOR_LINES, priorFeatures, validSearchOrderPrior } = await import("../src/minds/option/predictions/search-order-prior.ts");
  const { readFileSync } = await import("node:fs");
  const reading = { at: [0, 0], foeAt: [3, 0] };
  const lines = [{ open: false, seconds: 2, dealt: 0.2, taken: 0.1, price: 0.1, where: { x: 1, z: 0 } },
    { open: true, seconds: 1, dealt: 0, taken: 0.3, price: -0.3, where: null }];
  const [a, b] = priorFeatures(reading, lines, PRIOR_LINES).map((row) => Object.fromEntries(PRIOR_LINES.map((name, k) => [name, row[k]])));
  const near = (x, y) => assert.ok(Math.abs(x - y) < 1e-12, `${x} against ${y}`);
  near(a.price, 0.1); near(a.priceLessMost, 0); near(a.priceLessMean, 0.2); near(b.priceLessMost, -0.4);
  near(a.moved, 1); near(a.endApart, 2); near(b.moved, -1); near(b.movedLessMean, -1); near(a.dealtRate, 0.1);
  assert.deepEqual([a.priceRank, b.priceRank, a.offers], [0, 1, 2]);
  const asset = unpackedTrees(JSON.parse(readFileSync("assets/minds/search-order-prior.json", "utf8")));
  assert.ok(validSearchOrderPrior(asset) && validSearchOrderPrior({ ...asset, features: PRIOR_FEATURES }));
  assert.ok(validSearchOrderPrior({ ...asset, features: PRIOR_LINES }));
  assert.ok(!validSearchOrderPrior({ ...asset, features: ["price"] }));
});

/**
 * A Mind fitted on the man reads its foe the man's way: the foe's posture by the man's names, its
 * carriage by two feet, its blows by the man's limbs, and its grace by a reaction no one sees. A
 * body of any build is read instead by how the foe stands and moves as seen (`bodyShape`): its
 * centre's lift over its lowest segment, its tilt, its spread along and across the line to the
 * body, and the fastest a segment closes. Verify the shape of a sensed body of two segments, the
 * numbers a reading gives each set, and that an asset naming the body's set is read.
 */
test("a state is read by a body of any build's features where its asset names them", async () => {
  const sv = await import("../src/minds/option/predictions/value/state-value.ts");
  const { bodyShape } = await import("../src/skills/perception/body-shape.ts");
  const { validFoeMovement, goingFeaturesOf } = await import("../src/minds/option/predictions/foe-movement.ts");
  const { validSearchOrderPrior, PRIOR_BODY_FEATURES } = await import("../src/minds/option/predictions/search-order-prior.ts");
  const { readFileSync } = await import("node:fs");
  const v = (x, y, z) => ({ x, y, z });
  const segment = (centre, velocity) => ({ position: centre, rotation: { x: 0, y: 0, z: 0, w: 1 }, centre, velocity, spin: v(0, 0, 0) });
  const body = { centre: v(0, 1, 0), spec: { stature: { value: 2 }, marks: { base: "hips" } },
    segments: new Map([["hips", segment(v(0, 1, 0), v(0, 0, 0))], ["fist", segment(v(0.5, 0.2, 0.3), v(3, 0, 0))]]) };
  const shape = bodyShape(body, 4, 0);
  const near = (x, y) => assert.ok(Math.abs(x - y) < 1e-12, `${x} against ${y}`);
  near(shape.lift, 0.4); near(shape.tilt, 1); near(shape.along, 0.25); near(shape.across, 0.15); near(shape.closing, 3 * 3.5 / Math.hypot(3.5, 0.3));
  near(shape.reach, Math.hypot(3.5, 0.3));
  const reading = { range: 1, apart: 1, down: false, posture: "standing", foePosture: "standing", phase: "clear", incoming: true, ward: false,
    contact: 5, rising: false, tumbled: 0, regained: 0, around: 0, lead: 0, lateness: 0, life: 1, foeLife: 1, grace: 5,
    carriage: [0, 0, 0], foeCarriage: [0, 0, 0], foeShape: [0.4, 1, 0.25, 0.15, 3, 2], foeDown: true, focusIncoming: false,
    velocity: [0, 0], foeVelocity: [0, 0], at: [0, 0], foeAt: [1, 0], offered: [] };
  const named = (set) => Object.fromEntries(set.map((name, k) => [name, sv.featuresOf(reading, set)[k]]));
  const man = named(sv.FEATURES);
  const any = named(sv.BODY_FEATURES);
  assert.equal(sv.featuresOf(reading).length, sv.FEATURES.length);
  const { foeShape: _shape, ...before } = reading;
  assert.equal(sv.featuresOf(before, sv.STATE_FEATURES).length, sv.STATE_FEATURES.length, "a reading recorded before the shape reads the man's");
  assert.deepEqual([man.incoming, man.grace, "foeDown" in man], [1, 5, false]);
  assert.deepEqual([any.foeDown, any.foeLift, any.foeClosing, any.foeReach, any.focusIncoming, any.range], [1, 0.4, 3, 2, 0, 1]);
  assert.ok(!["foePosture", "phase", "striking", "incoming", "ward", "contact", "foeStagger", "grace"].some((name) => name in any));
  const asset = (name) => unpackedTrees(JSON.parse(readFileSync(`assets/minds/${name}.json`, "utf8")));
  const going = asset("foe-movement");
  assert.ok(validFoeMovement(going) && validFoeMovement({ ...going, features: goingFeaturesOf(sv.BODY_FEATURES) }));
  assert.ok(!validFoeMovement({ ...going, features: sv.BODY_FEATURES }));
  assert.ok(validSearchOrderPrior({ ...asset("search-order-prior"), features: PRIOR_BODY_FEATURES }));
});

/**
 * Measured tables and networks were kept as JSON, 1.6 MB of text for what 300 KB of packed files hold
 * (observed 2026-12-24). A table of numbers a program writes is a packed file (`scripts/data-file.mjs`);
 * left out here are the one written by hand and the Minds' fits, not packed yet.
 */
test("a table of numbers is a packed file, not JSON", async () => {
  const { execFileSync } = await import("node:child_process"), { readFileSync } = await import("node:fs");
  const MOST = 400, BY_HAND = ["assets/quadruped/authored-body.json"];
  const numbers = (value) => typeof value === "number" ? 1
    : value && typeof value === "object" ? Object.values(value).reduce((sum, one) => sum + numbers(one), 0) : 0;
  const files = execFileSync("git", ["ls-files", "*.json"], { encoding: "utf8" }).split("\n").filter((path) => path && !path.startsWith("assets/minds/") && existsSync(path));
  const tables = files.filter((path) => numbers(JSON.parse(readFileSync(path, "utf8"))) > MOST);
  assert.deepEqual(tables, BY_HAND);
});

/**
 * A punch shipped a network of 328 KB, two layers of 256 units nobody had chosen by a reading, where a copy
 * of 7 KB does its work (observed 2026-12-24). Each small copy is held to what a skill and body may take.
 */
test("a small copy of a skill's network stays within its budget of bytes", async () => {
  const { readdirSync, statSync } = await import("node:fs"), BUDGET = 8192, at = "assets/skills";
  const copies = readdirSync(at, { recursive: true }).filter((name) => name.endsWith("-small.bin"));
  assert.ok(copies.length > 0, "the copies are read");
  assert.deepEqual(copies.filter((name) => statSync(`${at}/${name}`).size > BUDGET), []);
});

/**
 * The game carried 9.1 MB of fitted predictors in place, one of them 3.1 MB, when compact fits of
 * the same rows played no worse: nothing counted their bytes, and a refit was free to grow them.
 * Each is held to what a phone can carry, trees or a table, in place and in every version; those
 * with no compact fit yet are named, and leave the list when they have one.
 */
test("a fitted predictor stays within its budget of bytes, in place and in every version", async () => {
  const { readdirSync, statSync } = await import("node:fs"), { readData } = await import("../scripts/data-file.mjs");
  const TREES = 4096, TABLE = 8192;
  const unfitted = ["learned-chooser.json", "learner-state-chooser.json", "observed-foe-pressure.bin", "outcome-chooser.bin"]
    .map((name) => `assets/minds/${name}`);
  const inPlace = readdirSync("assets/minds").filter((name) => /\.(json|bin)$/.test(name)).map((name) => `assets/minds/${name}`);
  const versions = readdirSync("assets/minds/versions").flatMap((version) =>
    readdirSync(`assets/minds/versions/${version}`).map((name) => `assets/minds/versions/${version}/${name}`));
  assert.ok(versions.length > 0, "the versions are read");
  const over = [...inPlace, ...versions].filter((path) =>
    statSync(path).size > (JSON.stringify(readData(path)).includes('"bytes"') ? TREES : TABLE));
  assert.deepEqual(over.sort(), unfitted);
});
