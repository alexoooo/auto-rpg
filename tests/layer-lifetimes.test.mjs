import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { replyBox } from "../src/app/apart/box.ts";
import { modelSpec } from "../src/core/bodies/models.ts";
import { mindThreads } from "../src/app/apart/host.ts";
import { runLanes } from "../src/evaluation/lanes.ts";

/**
 * Converting a BigInt counter before taking its offset lost ring positions beyond exact Number
 * representation.
 */
test("reply boxes preserve FIFO beyond exact Number counters", () => {
  const box = replyBox(64), counters = new BigInt64Array(box.buffer, 0, 2);
  counters.fill(2n ** 53n + 1n);
  const messages = ["a", "b", "c", "d"];
  for (const message of messages) box.put(message);
  assert.deepEqual(messages.map(() => box.take()), messages);
  assert.equal(box.take(), null);
});

/**
 * A failed stop post prevented disposal of later links.
 */
test("mind thread disposal stops every link when its first post throws", () => {
  const failure = new Error("stop post failed"), stopped = [];
  const links = [0, 1].map(index => ({
    post() { if (index === 0) throw failure; }, stop() { stopped.push(index); },
  }));
  const minds = mindThreads(links);
  assert.throws(() => minds.dispose(), error => error === failure);
  assert.deepEqual(stopped, [0, 1]);
  minds.dispose();
  assert.deepEqual(stopped, [0, 1]);
});

/**
 * A fatal answer rejected while a sibling still owned its worker.
 */
test("a fatal lane answer closes pending siblings before rejection", async () => {
  const failure = new Error("answer failed"), stopped = [], answers = [];
  let made = 0;
  await assert.rejects(runLanes([0, 1], { lanes: 2, minutes: 1,
    async spawn(listen) {
      const id = made++;
      return { post(job) { if (id === 0) queueMicrotask(() => listen.answer(job)); }, terminate() { stopped.push(id); } };
    },
    onAnswer(job) { answers.push(job); throw failure; },
    onLost() { assert.fail("a cancelled sibling is not a lost trial"); },
  }), error => error === failure);
  assert.deepEqual(answers, [0]);
  assert.deepEqual(stopped.sort(), [0, 1]);
});

/**
 * Spawn-time loss was discarded and synchronous sends retained timeout state.
 */
test("a lane retains loss reported during spawn and clears synchronous post failures", async () => {
  const lost = [], stopped = [];
  await runLanes([0], { lanes: 1, minutes: 1,
    async spawn(listen) { listen.lost("startup failed"); return { post() { assert.fail("a lost worker receives no job"); }, terminate() { stopped.push(0); } }; },
    onAnswer() { assert.fail("lost startup has no answer"); }, onLost(job, reason) { lost.push({ job, reason }); },
  });
  assert.deepEqual(lost, [{ job: 0, reason: "startup failed" }]);
  assert.deepEqual(stopped, [0]);
  const failure = new Error("post failed");
  await assert.rejects(runLanes([0], { lanes: 1, minutes: 1,
    async spawn() { return { post() { throw failure; }, terminate() { stopped.push(1); } }; },
    onAnswer() { assert.fail(); }, onLost() { assert.fail(); },
  }), error => error === failure);
  assert.deepEqual(stopped, [0, 1]);
});

/**
 * A late construction callback and local warm-up abandoned completed hosted minds.
 */
test("late Arena callbacks and local Dungeon warming release every hosted mind", async () => {
  await import("./harness/preload-data.mjs");
  const [{ CONTEXT }, { freshEngine }, { createWorld }, { Duel }, { TeamBout }, { createDungeonRun }] = await Promise.all([
    import("../src/app/node/context.ts"), import("./harness/core-stand.mjs"), import("../src/core/world/world.ts"),
    import("../src/game/arena/duel.ts"), import("../src/game/arena/team-bout.ts"), import("../src/game/dungeon/run.ts"),
  ]);
  let made = 0, disposed = 0;
  const catalog = { ...CONTEXT.catalog, controllerOf(config) {
    const controller = CONTEXT.catalog.controllerOf(config);
    return { ...controller, create(host, config) {
      return controller.create({ ...host, take(make) {
        return host.take(own => {
          const mind = make(own); made++;
          return { ...mind, dispose() { disposed++; mind.dispose(); } };
        });
      } }, config);
    } };
  } };
  const context = { ...CONTEXT, catalog }, engine = await freshEngine(), failure = new Error("late built callback");
  const side = { model: "man", count: 1, loadout: { left: "empty", right: "empty" } };
  for (const build of [world => new Duel(world, { left: "man", right: "man" }, context, { onBuilt() { throw failure; } }),
    world => new TeamBout(world, { left: side, right: side }, context, { onBuilt() { throw failure; } })]) {
    const world = createWorld(engine), before = made;
    try { assert.throws(() => build(world), error => error === failure); }
    finally { world.dispose(); }
    assert.equal(made - before, 2, "the callback must follow both hosted minds");
    assert.equal(disposed, made);
  }
  const size = 30, layout = { seed: 1, size, floor: new Uint8Array(size * size).fill(1), rooms: [], doors: [],
    start: { x: 3, z: 3 }, exit: { x: 25, z: 25 }, spawns: [{ x: 25, z: 25 }] };
  const before = made, run = createDungeonRun({ engine, seed: 1, layout }, context);
  assert.equal("refused" in run, false, "the distant enemy fixture must be admitted");
  try { assert.equal(run.enemies[0].fighter, null, "the enemy must reach only warming"); }
  finally { run.dispose(); }
  assert.equal(made - before, 2, "one hero and one temporary warm mind are built");
  assert.equal(disposed, made);
});


/**
 * Deliver worker messages to a test stage through the browser's normal serve loop, posting as a port
 * does: a transferred array goes to the receiver, and the sender's is left empty. A fake that kept the
 * sender's whole hid a worker that read a frame's time after posting it, so its news never told.
 */
async function withWorkerStage(stage, run) {
  let listener;
  const posts = [];
  globalThis.__lifetimeStage = stage;
  const hook = registerHooks({ resolve(specifier, context, next) {
    if (context.parentURL?.endsWith("/src/app/browser/worker/serve.ts?lifetime-regression") &&
      ["../../worker/stage.ts", "../../worker/duel-stage.ts", "../../worker/crypt-stage.ts", "./minds.ts", "../context.ts"].includes(specifier)) {
      return { shortCircuit: true, url: "data:text/javascript," + encodeURIComponent(
        "export const teamStage=async()=>globalThis.__lifetimeStage,duelStage=teamStage,cryptStage=teamStage,pageMinds=()=>{},startMindWorkers=()=>{},CONTEXT={};") };
    }
    return next(specifier, context);
  } });
  try {
    const { serve } = await import("../src/app/browser/worker/serve.ts?lifetime-regression");
    serve({ addEventListener(_kind, receive) { listener = receive; }, postMessage(message, transfer) { posts.push(structuredClone(message, { transfer })); } }, () => {});
    listener({ data: { kind: "duel", start: {} } });
    await new Promise(resolve => setImmediate(resolve));
    await run(data => listener({ data }), posts);
  } finally { hook.deregister(); delete globalThis.__lifetimeStage; }
}

/**
 * Startup failures after stage creation left its resources live and its request unanswered.
 */
test("a worker startup frame failure reports its error and disposes the completed stage", async () => {
  let disposed = 0;
  const failure = new Error("initial frame failed");
  await withWorkerStage({ frame() { throw failure; }, dispose() { disposed++; } }, (_send, posts) => {
    assert.deepEqual(posts, [{ kind: "fault", message: failure.message }]);
    assert.equal(disposed, 1);
  });
});

/** After work consumed its step interval the world still slept a full interval, losing catch-up time in Arena fights. */
test("the worker delivers a step that came due while sending the preceding frame", async t => {
  let now = 0, steps = 0, wake;
  const stage = { hz: 120, roster: [], over: () => false, dispose() {},
    step() { steps++; now += 7; },
    frame() { return new Float64Array([steps / 120, steps, 1, 0]); },
    news() { if (steps) now += 2; return steps === 2 ? { held: true } : null; } };
  await withWorkerStage(stage, (send, posts) => {
    t.mock.method(performance, "now", () => now);
    t.mock.method(globalThis, "setTimeout", fn => { wake = fn; });
    send({ kind: "run", running: true, ahead: 0 });
    now = 1000 / stage.hz;
    wake();
    assert.deepEqual(posts.filter(m => m.kind === "frame").map(m => m.frame[1]), [1, 2]);
    assert.deepEqual(posts.filter(m => m.kind === "news").map(m => [m.at, !!m.news.held]), [[2 / 120, true]]);
  });
});

/** A delayed Arena callback discarded active fight time, even when the next pass could afford every step. */
test("the worker catches up active time across a hitch and starts fresh after a pause", async t => {
  let now = 0, steps = 0, wake;
  const stage = { hz: 120, roster: [], over: () => false, dispose() {}, step() { steps++; },
    frame: () => new Float64Array([steps / 120, steps, 1, 0]), news: () => null };
  await withWorkerStage(stage, send => {
    t.mock.method(performance, "now", () => now);
    t.mock.method(globalThis, "setTimeout", fn => { wake = fn; });
    send({ kind: "run", running: true, ahead: 0 });
    now += 100;
    wake();
    assert.equal(steps, 12);
    send({ kind: "run", running: false, ahead: 0 });
    now += 2000;
    send({ kind: "run", running: true, ahead: 0 });
    now += 1000 / stage.hz;
    wake();
    assert.equal(steps, 13);
    send({ kind: "stop" });
  });
});

/**
 * Transport suppressed changed gait values. A report's owners now replace a value that changes
 * (`gaitLimits`), so the thread sends a field by identity: a replaced gait value crosses, and one
 * said already does not.
 */
test("mind threads send a gait value replaced since it was last said", async () => {
  // A report's owners replace a value that changes (`gaitLimits`, `src/skills/framework/arbiter.ts`); the thread sends each field whose value is new.
  let gaits = [{ envelope: null, stops: [{ below: Infinity, lag: 0, rates: [{ stopping: 1, past: 0 }] }] }];
  globalThis.__lifetimeSeatHost = { handle() {}, decide() {}, says: () => ({ holder: "fixture", report: { prospects: null, heading: 0, gaits, navigation: null, kit: null, actions: [], ended: [] } }) };
  const apart = new URL("../src/minds/seat/apart.ts", import.meta.url).href;
  const hook = registerHooks({ resolve(specifier, context, next) {
    if (context.parentURL?.endsWith("/src/app/apart/thread.ts?lifetime-regression") && specifier === "../../minds/seat/apart.ts") {
      return { shortCircuit: true, url: "data:text/javascript," + encodeURIComponent(
        `export * from ${JSON.stringify(apart)}; export const seatHost=()=>globalThis.__lifetimeSeatHost;`) };
    }
    return next(specifier, context);
  } });
  try {
    const { mindThread } = await import("../src/app/apart/thread.ts?lifetime-regression");
    const thread = mindThread(() => {});
    const step = seq => thread.handle({ seq, asks: [{ seat: 0, ask: { kind: "step" } }] }).said;
    const made = thread.handle({ seq: 1, specs: [[0, modelSpec("man")]], asks: [{ seat: 0, ask: { kind: "make", recipe: { statics: { spec: 0 } } }, inbound: new Float64Array(), outbound: new Float64Array() }] });
    assert.deepEqual(made.said[0].report.gaits, [{ envelope: null, stops: [{ below: Infinity, lag: 0, rates: [{ stopping: 1, past: 0 }] }] }]);
    assert.equal(step(2).some(reply => "gaits" in reply.report), false, "a gait value said already does not cross again");
    gaits = [{ envelope: null, stops: [{ below: Infinity, lag: 0, rates: [{ stopping: 9, past: 0 }] }] }];
    assert.deepEqual(step(3)[0].report.gaits, [{ envelope: null, stops: [{ below: Infinity, lag: 0, rates: [{ stopping: 9, past: 0 }] }] }]);
    assert.deepEqual(made.said[0].report.gaits, [{ envelope: null, stops: [{ below: Infinity, lag: 0, rates: [{ stopping: 1, past: 0 }] }] }]);
  } finally { hook.deregister(); delete globalThis.__lifetimeSeatHost; }
});


/**
 * Worker time was omitted and zero-step presentation batches were divided into timing figures.
 */
test("frame measurement retains worker cost and excludes interpolation-only batches", async () => {
  const previous = { document: globalThis.document, window: globalThis.window };
  const element = () => ({ style: {}, dataset: {}, setAttribute() {}, append() {}, addEventListener() {}, remove() {} });
  globalThis.document = { createElement: element, addEventListener() {} };
  globalThis.window = { addEventListener() {} };
  const hook = registerHooks({ resolve(specifier, context, next) {
    if (specifier.endsWith("frame-meter.css")) return { shortCircuit: true, url: "data:text/javascript,export default {};" };
    return next(specifier, context);
  } });
  try {
    const { frameMeter } = await import("../src/app/browser/ui/frame-meter.ts?lifetime-regression");
    const { arenaMeasurement } = await import("../src/app/browser/arena/measure.ts");
    const meter = frameMeter({ getCaps: () => ({ timerQuery: false }) }, new AbortController().signal);
    const sample = meter.frame(() => meter.world({ steps: 2, ms: 8 }, 1));
    assert.equal(sample.steps, 2); assert.equal(sample.worker, 8); assert.equal(sample.physics, 0);
    let output;
    const measurement = arenaMeasurement({ append(value) { output = value; } });
    const complete = { ...sample, interval: 16, simulated: 2 / 120, time: 3, hz: 120, active: true };
    measurement.record({ ...complete, steps: 0 });
    for (let i = 0; i < 600; i++) measurement.record(complete);
    const result = JSON.parse(output.dataset.measurement);
    assert.equal(result.frames, 600); assert.equal(result.steps, 1200);
    assert.equal(result.stepsPerSecond, 1200 * 1000 / (601 * 16));
    assert.equal(result.meanStepMs, 4); assert.equal(result.batchStepP95Ms, 4);
    assert.ok(Object.values(result).every(Number.isFinite));
    measurement.dispose();
  } finally { hook.deregister(); globalThis.document = previous.document; globalThis.window = previous.window; }
});

/**
 * Valid zero-length capsules reached a renderer that rejected their coincident endpoints.
 */
test("the shape renderer draws an admitted capsule with coincident endpoints", async () => {
  const [{ NullEngine }, { Scene }, { Color3 }, { modelSpec }, { puppetBody }, { drawBody }] = await Promise.all([
    import("@babylonjs/core/Engines/nullEngine.js"), import("@babylonjs/core/scene.js"), import("@babylonjs/core/Maths/math.color.js"),
    import("../src/core/bodies/models.ts"), import("../src/app/browser/render/puppet.ts"), import("../src/app/browser/render/body-shapes.ts"),
  ]);
  const base = modelSpec("man"), head = base.segments.find(segment => segment.name === "head");
  assert.equal(head.shape.kind, "capsule", "the fixture needs a capsule to collapse");
  const spec = { ...base, segments: base.segments.map(segment => segment === head ? { ...head, shape: { ...head.shape, to: head.shape.from } } : segment) };
  const engine = new NullEngine(), scene = new Scene(engine);
  try {
    const puppet = puppetBody(spec, scene), shapes = drawBody(puppet, scene, Color3.White());
    assert.ok(shapes.meshes.length >= spec.segments.length);
    const mesh = shapes.meshes.find(mesh => mesh.name.endsWith(".head.view"));
    assert.ok(mesh, "the collapsed head must be drawn");
    assert.ok(mesh.getVerticesData("position").every(Number.isFinite));
    shapes.dispose(); puppet.dispose();
  } finally { scene.dispose(); engine.dispose(); }
});

/**
 * A scope wrapper that judged only a throw kept the scope of a maker that answered with a
 * refusal, and of one whose promise rejected after the wrapper had returned: what each had built
 * was never disposed. No bout shows it, since no played case fails to build.
 */
test("a scoped maker that throws, refuses or rejects leaves nothing undisposed", async () => {
  const { scoped, scopedAsync } = await import("../src/core/construction.ts");
  const failure = new Error("the maker failed"), refusal = { refused: "the maker refuses" };
  const disposed = [];
  const resource = (name) => ({ dispose() { disposed.push(name); } });

  assert.throws(() => scoped((scope) => { scope.own(resource("thrown")); throw failure; }), (error) => error === failure);
  assert.equal(scoped((scope) => { scope.own(resource("refused")); return refusal; }), refusal);
  await assert.rejects(scopedAsync(async (scope) => { scope.own(resource("rejected")); await null; throw failure; }), (error) => error === failure);
  assert.equal(await scopedAsync(async (scope) => { scope.own(resource("refused later")); await null; return refusal; }), refusal);
  assert.deepEqual(disposed, ["thrown", "refused", "rejected", "refused later"]);

  const kept = scoped((scope) => { scope.own(resource("kept")); return { dispose: scope.dispose }; });
  const keptLater = await scopedAsync(async (scope) => { scope.own(resource("kept later")); await null; return { dispose: scope.dispose }; });
  assert.deepEqual(disposed, ["thrown", "refused", "rejected", "refused later"], "a maker that answers keeps what it built");
  kept.dispose();
  keptLater.dispose();
  assert.deepEqual(disposed, ["thrown", "refused", "rejected", "refused later", "kept", "kept later"]);
});
