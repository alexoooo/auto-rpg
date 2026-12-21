/** Paired interventions on recorded starts, in an isolated Rootbound worker only. */
import { register } from "node:module";
import { parentPort } from "node:worker_threads";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";

register("../research/skills/opportunity-hook.mjs", import.meta.url);
const observe = {
  read(view, action, limb, ask) { return ask(); },
  start() {}, stage() {}, trace() {}, end() {},
};
globalThis.__attempt = observe;
await import("../tests/harness/preload-data.mjs");
const { createDungeonRun } = await import("../src/app/node/game.ts");
const { buildBout } = await import("../src/app/node/evaluation.ts");
const { DEFAULT_ENGINE, loadEngine } = await import("../src/core/physics/engines.ts");
const { EMPTY_LOADOUT } = await import("../src/core/bodies/items/carried.ts");
const { referenceChamber } = await import("../src/game/dungeon/reference.ts");
const { loadWorld } = await import("../src/core/world/world.ts");
const { saveState } = await import("../src/core/state.ts");
const { navigationPath } = await import("../src/skills/locomotion/shared/navigation/route-search.ts");
const { clearanceExit, footprints } = await import("../src/skills/locomotion/shared/navigation/clear-step.ts");
const { sensedBounds } = await import("../src/skills/locomotion/shared/navigation/sensed-bounds.ts");

const distance = (a,b) => Math.hypot(a.x - b.x, a.z - b.z);

async function scene(job) {
  if (job.right) {
    const { duel, world, dispose } = await buildBout({ left: "man", right: job.right, gap: job.gap,
      loadouts: { left: EMPTY_LOADOUT, right: EMPTY_LOADOUT } });
    return { world, actor: duel.duelists.left, side: "left", self: "left", dispose, blows: () => duel.blows,
      save: () => duel.save(), load: saved => duel.load(saved), playing: () => !duel.verdict };
  }
  const layout = referenceChamber(job.seed);
  if (job.cover) {
    layout.start = { x: 12.8, z: 5.65 };
    layout.spawns = [{ x: 12.8, z: 7.55 }];
  }
  const run = createDungeonRun({ engine: await loadEngine(DEFAULT_ENGINE), layout, seed: job.seed,
    ...job.cover && { enemies: { kind: "stand" }, party: { kind: "clearer" } } });
  const world = run.world;
  return { world, actor: run.hero.fighter, side: "party", self: run.hero.id, dispose: () => run.dispose(), blows: () => run.blows,
    save: () => ({ physics: world.physics.save(), state: saveState(run.state) }),
    load: saved => loadWorld(world, saved, { root: run.state, senses: run.senses, kept: [] }), playing: () => run.status === "playing" };
}

function *sample(rows, job, original, decisions) {
  if (job.right) {
    for (const walk of ["direct","around"]) yield { step: 51, walk, foe: "right" };
    return;
  }
  const { actor, world } = original;
  for (const row of rows) {
    if (!row.fresh) continue;
    world.step(row.step - world.steps);
    const stalled = row.time >= job.walk && !row.down;
    const skills = actor.minded.skills;
    const menu = skills.actions.menu().filter(e => e.skill === "low-kick");
    const ready = menu.filter(e => e.readiness.kind === "ready");
    const offers = row.offers.filter(([name]) => name.startsWith("low-kick "));
    const chosen = row.requested.filter(([act]) => act === "low-kick");
    if (ready.length || offers.length || chosen.length) {
      decisions.push({ step: row.step, ready: ready.map(e=>[e.foe,e.limb]),
        focus: row.focus, choice: row.choice, offers, chosen, other: row.offers,
        holding: skills.report.actions.map(a=>[a.action,a.effector,a.phase]),
        body: row.kicks.map(k=>[k.foe,k.limb,k.down,k.kind]), started: row.started });
    }
    for (const k of row.kicks) {
      const picked = chosen.some(a => a[1] === k.limb && a[2] === k.foe);
      const offered = k.foe === row.focus && offers.some(([name]) => name === "low-kick " + k.limb);
      if (stalled || offered && !picked) {
        yield { ...k, chosen: picked, step: row.step, focus: row.focus, fresh: true, stalled, offered, choice: row.choice };
      }
    }
    if (stalled) break;
  }
}

/** Check the actual padded obstacle, limb bounds and physical outcomes separately. */
function approach(skills, view, task) {
  const { selected, navigators } = skills.state.navigation;
  const { failure, goal, request } = navigators[selected];
  if (request?.kind !== "place" || !goal) return null;
  const { radius, fallen, solids } = failure ?? { radius: 0, fallen: [], solids: [] };
  const from = view.legs.centre;
  const foe = view.senses.others.find(x => x.id === task.foe);
  if (!foe) return null;
  const inside = (p, obstacles) => footprints(obstacles, 1).filter(s =>
    clearanceExit([p.x,1,p.z], radius, [s])).map(s => s.name);
  const all = [...solids, ...fallen];
  const bounds = view.senses.others.filter(x=>x.id !== task.foe && (x.out || x.down)).flatMap(sensedBounds);
  const end = request.points.at(-1);
  const geometry = { goal, end, radius, from: [from.x,from.z], startInside: inside(from, all), goalInside: inside(goal, all),
    partsAtStart: inside(from, bounds), partsAtGoal: inside(goal, bounds), near: request.near };
  if (task.walk === "direct") return { path: [...request.points], geometry };
  const c = foe.centre;
  const r = distance(c, end);
  const angle = Math.atan2(end.x - c.x, end.z - c.z);
  for (let i = 1; i <= 16; i++) {
    const a = angle + Math.ceil(i/2) * Math.PI / 8 * (i%2 ? 1 : -1);
    const spot = { x: c.x + r*Math.sin(a), z: c.z + r*Math.cos(a) };
    if (inside(spot, all).length) continue;
    const path = navigationPath(from, spot, [...solids, ...bounds], radius);
    if (path.length) return { path, geometry };
  }
  return { path: [], geometry };
}

function follow(test, task, frames) {
  const { actor, world, side, self } = test;
  const { skills } = actor.minded;
  const carry = skills.command;
  const first = test.blows().length;
  let kick, path, started = false, refused, launched = false, lastTouch, align, arrival, fall, recovered;
  let best = Infinity;
  let observed = 0;
  let moved = false;
  let admitted, commitAt;
  const active = { ...observe,
    read(view, action, limb, ask) {
      const ready = ask();
      if (view.senses.side !== side || limb !== task.limb || action !== "low-kick") return ready;
      admitted = ready.reason ?? ready.kind;
      return ready.kind === "position" ? { kind: "ready", window: ready.window } : ready;
    },
  };
  skills.command = (view, intent, dt) => {
    const t = world.steps - task.step;
    const c = view.legs.centre;
    const row = frames.get(world.steps);
    observed++;
    if (!row || row.centre[0] !== c.x || row.centre[1] !== c.y || row.centre[2] !== c.z) moved = true;
    if (view.down) fall ??= t;
    else if (fall !== undefined) recovered ??= t;
    if (task.control) return carry(view, intent, dt);
    if (task.walk) {
      if (t === 0) path = approach(skills, view, task);
      if (!path?.path.length || view.down || fall !== undefined) return carry(view, intent, dt);
      const foe = view.senses.others.find(o => o.id === task.foe);
      let point = path.path[0];
      while (path.path.length > 1 && distance(point,c) < .16) {
        path.path.shift();
        point = path.path[0];
      }
      const d = distance(point,c);
      const end = path.path.at(-1);
      best = Math.min(best, distance(end,c));
      if (distance(end,c) <= path.geometry.near) arrival ??= t;
      const ready = skills.actions.menu().find(e => e.foe === task.foe && e.readiness.kind === "ready");
      if (ready && !align) align = [t, ready.skill, ready.limb];
      const face = foe ? Math.atan2(foe.centre.x-c.x, foe.centre.z-c.z) : intent.face;
      const direction = { x: point.x-c.x, z: point.z-c.z };
      return carry(view, { guard: intent.guard, actions: [], face, move: null,
        movement: d > .04 ? { kind: "direct", direction } : null, pace: Math.min(1.1,d) }, dt);
    }
    if (t === 0) {
      kick = { id: skills.actions.instance(), action: "low-kick", effector: task.limb,
        target: { kind: "body", body: task.foe, region: task.region } };
      globalThis.__attempt = active;
    } else if (!skills.report.actions.some(a => a.id === kick?.id)) return carry(view, intent, dt);
    const request = { guard: intent.guard, face: intent.face, move: null, actions: [kick] };
    const answer = carry(view, request, dt);
    globalThis.__attempt = observe;
    const live = skills.report.actions.find(a => a.id === kick.id);
    if (live) {
      started = true;
      if (live.phase === "commit") { launched = true; commitAt ??= view.time; }
      if (live.contacts.lastTarget !== null) lastTouch = live.contacts.lastTarget;
    } else if (!started) refused = skills.report.ledger.find(a => a.id === kick.id)?.ending;
    return answer;
  };
  const steps = task.walk ? 720 : 480;
  for (let i=0; i<steps && test.playing(); i++) {
    world.step();
    if (task.walk && !task.control && !path?.path.length) break;
  }
  const result = skills.report.ledger.find(a => a.id === kick?.id);
  const blows = test.blows().slice(first);
  let dealt = 0, taken = 0, foot = 0;
  for (const b of blows) {
    for (const s of b.sides) {
      const damage = s.wound?.life ?? 0;
      if (s.fighter === self) taken += damage;
      else if (b.sides.some(x => x.fighter === self)) {
        dealt += damage;
        if (s.fighter === task.foe && b.sides.some(x=>x.fighter === self && x.segment === task.limb) &&
          launched && b.time >= commitAt && b.time <= (result?.ended ?? world.time)) foot += damage;
      }
    }
  }
  return { observed, moved, started, admitted, refused, launched, lastTouch, ending: result?.ending,
    fall, recovered, dealt, taken, foot, geometry: path?.geometry, destination: path?.path.at(-1), best, arrival, align };
}

async function play(job) {
  const { rows } = JSON.parse(gunzipSync(readFileSync(".tmp/rootbound/" + job.trace + ".json.gz")));
  const frames = new Map(rows.map(row => [row.step,row]));
  const original = await scene(job);
  const decisions = [];
  const starts = sample(rows, job, original, decisions);
  const attempts = [];
  try {
    for (const task of starts) {
      original.world.step(task.step-original.world.steps);
      const saved = original.save();
      const fork = async control => {
        const test = await scene(job);
        try {
          test.load(saved);
          return follow(test, { ...task, control }, frames);
        } finally { test.dispose(); }
      };
      const control = await fork(true);
      const attempt = control.moved || !control.observed ? null : await fork(false);
      attempts.push({ task, control, attempt });
    }
  } finally { original.dispose(); }
  return { attempts, decisions };
}

parentPort.on("message", async ({ job,id }) => {
  try { parentPort.postMessage({ id, result: await play(job), observations: [] }); }
  catch (error) { parentPort.postMessage({ id, error: error.stack }); }
});
