/** POST /tasks/rootbound. The clock limits observation only. A run still playing is incomplete.
 * The Arena pairs and single-foe cover probe never count towards the stock Dungeon results. */
import { isMainThread, parentPort } from "node:worker_threads";
import "../tests/harness/preload-data.mjs";
import { createDungeonRun } from "../src/app/node/game.ts";
import { buildBout } from "../src/app/node/evaluation.ts";
import { DEFAULT_ENGINE, loadEngine } from "../src/core/physics/engines.ts";
import { EMPTY_LOADOUT } from "../src/core/bodies/items/carried.ts";
import { referenceChamber } from "../src/game/dungeon/reference.ts";
import { clearSegment } from "../src/game/dungeon/map.ts";
import { clearanceExit, footprints } from "../src/skills/locomotion/shared/navigation/clear-step.ts";
import { navigationPath } from "../src/skills/locomotion/shared/navigation/route-search.ts";
import { workerJobs } from "../research/worker-jobs.mjs";
import { defaultLanes, simulationWorker } from "../scripts/lanes.mjs";

const DIAGNOSIS = [858824858, 13, 177013];
const RESERVED = [1874131591, 406861439, 3164527817];
const TARGET = { kind: "clearer" };
const seconds = t => +t.toFixed(4);

/** One observation per simulated second. Damage intervals below are read on every step. */
function observation(fighter, time, target) {
  const report = fighter.minded.report;
  const current = report.engagement;
  return {
    at: seconds(time), down: fighter.body.down, focus: current?.focus, chosen: current?.phase,
    navigation: report.navigation?.status, actions: report.actions?.map(a => a.action),
    offers: current?.offers?.filter(o => o.kind === "walk" || o.kind === "strike").map(o => o.name),
    strikes: report.menu?.filter(e => e.foe === (target ?? current?.focus)).map(e => [e.skill, e.limb, e.readiness.kind]),
  };
}

/** Ask fresh visibility searches about the failed request, without moving any fighter. */
function obstruction(hero, target) {
  const { goal, request } = hero.navigation;
  const { selected, navigators } = hero.skills.state.navigation;
  const { from, radius, solids, fallen } = navigators[selected].failure;
  if (!goal) return { request, from, radius };
  const all = [...solids, ...fallen];
  const prints = footprints(all, 1);
  const overlaps = point => prints.filter(s => clearanceExit([point.x, 1, point.z], radius, [s])).map(s => s.name);
  const path = (point, among) => navigationPath(from, point, among, radius);
  const alternatives = hero.fighter.minded.report.menu.filter(e => e.foe === target.id && e.spot)
    .map(({ skill, limb, spot }) => ({ skill, limb, x: spot.x, z: spot.z, by: spot.by, clear: path(spot, all).length > 0 }));
  return { request, from, radius, goal, startInside: overlaps(from), goalInside: overlaps(goal),
    full: path(goal, all), mapOnly: path(goal, solids), fallen, alternatives };
}

async function dungeon({ seed, cover, single }) {
  const layout = referenceChamber(seed);
  // Isolate the sight line across the sarcophagus with a stationary opponent.
  if (cover) {
    const x = cover === "open" ? 9 : 12.8;
    layout.start = { x, z: 5.65 };
    layout.spawns = [{ x, z: 7.55 }];
  }
  if (single) layout.spawns = [layout.spawns[2]];
  const run = createDungeonRun({ engine: await loadEngine(DEFAULT_ENGINE), layout, seed,
    ...cover && { enemies: { kind: "stand" }, party: TARGET } });
  if (run.refused) throw new Error(run.refused);
  try {
    const { hero, enemies } = run, door = layout.doors[layout.battle.exitDoor];
    const life = enemies.map(e => e.vitality), gaps = [], observations = [];
    const damage = [];
    const ended = new Map();
    const steps = new Map();
    let last = 0, longest = 0, killed = null, opened = null, early = false;
    const interval = end => {
      longest = Math.max(longest, end - last);
      if (end - last > 10) gaps.push([seconds(last), seconds(end)]);
    };
    while (run.status === "playing" && run.clock < (cover ? 20 : 180)) {
      run.step();
      const time = run.clock;
      const victim = hero.target ?? (cover ? enemies[0] : null);
      const posture = victim?.fighter?.body.down ? "down" : "up";
      const key = [posture, hero.navigation?.status, hero.fighter.minded.report.engagement?.phase].join("/");
      steps.set(key, (steps.get(key) ?? 0) + 1);
      for (const a of hero.skills.report.ledger) if (!ended.has(a.sequence)) {
        const { sequence, began, ended: end, action, effector, ending, committed, contacts } = a;
        ended.set(sequence, { began, end, action, effector, ending, committed, contact: contacts.lastTarget });
      }
      if (enemies.some((e, i) => e.vitality < life[i])) {
        damage.push({ time, posture, foe: victim?.id, life: enemies.map(e => e.vitality),
          actions: hero.skills.report.actions.map(a => a.action) });
        interval(time);
        last = time;
        enemies.forEach((e, i) => { life[i] = e.vitality; });
      }
      if (killed === null && enemies.every(e => !e.alive)) killed = time;
      if (door.open && opened === null) {
        opened = time;
        early = killed === null;
      }
      if (time >= observations.length) {
        const target = hero.target ?? (cover ? enemies[0] : null);
        observations.push({ ...observation(hero.fighter, time, target?.id), target: target?.id, fallen: target?.fighter?.body.down,
          hero: hero.feet(), foe: target?.feet(),
          failure: target && hero.navigation?.status === "unreachable" ? obstruction(hero, target) : null,
          blocked: target && !clearSegment(layout, hero.feet(), target.feet(), 0, true), life: [...life] });
      }
    }
    if (killed === null) interval(run.clock);
    return { observations, result: {
      steps: Object.fromEntries(steps), damage, ended: [...ended.values()],
      status: run.status === "playing" ? "incomplete" : run.status, observed: seconds(run.clock),
      kills: enemies.filter(e => !e.alive).length, hero: hero.vitality, enemies: life,
      lastKill: killed === null ? null : seconds(killed), door: opened === null ? null : seconds(opened),
      early, exit: run.status === "won" ? seconds(run.clock) : null, longest: seconds(longest), gaps,
    } };
  } finally { run.dispose(); }
}

/** The same open Arena fight with the Warrior left free or given just the opponent's id. */
async function arena({ right, gap, command }) {
  const { duel, world, dispose } = await buildBout({ left: "man", right, gap,
    loadouts: { left: EMPTY_LOADOUT, right: EMPTY_LOADOUT },
    ...command && { commanders: { left: TARGET } } });
  try {
    const observations = [];
    while (!duel.verdict) {
      world.step();
      if (duel.clock >= observations.length) observations.push(observation(duel.duelists.left, duel.clock, "right"));
    }
    const { winner, time, ending } = duel.verdict;
    return { observations, result: { winner, time, ending, life: [duel.life("left"), duel.life("right")] } };
  } finally { dispose(); }
}

if (isMainThread) {
  const set = process.argv[2];
  const jobs = set === "arena" ? ["skeleton", "man"].flatMap(right => [3, 5].flatMap(gap =>
    [false, true].map(command => ({ right, gap, command }))))
    : set === "cover" ? ["blocked", "open"].map(cover => ({ seed: DIAGNOSIS[0], cover }))
    : set === "diagnosis" ? [...DIAGNOSIS.map(seed => ({ seed })), { seed: DIAGNOSIS[0], single: true }]
    : (set === "reserved" ? RESERVED : DIAGNOSIS).map(seed => ({ seed }));
  await workerJobs(jobs, {
    lanes: defaultLanes(), create: signal => simulationWorker(new URL(import.meta.url), { signal }),
    message: (job, id) => ({ job, id }),
    result: ({ error, result, observations }, job) => {
      if (error) throw new Error(error);
      for (const row of observations) console.log(JSON.stringify({ ...job, ...row }));
      console.log(JSON.stringify({ result, ...job }));
    },
  });
} else {
  parentPort.on("message", async ({ job, id }) => {
    try { parentPort.postMessage({ id, ...await (job.right ? arena(job) : dungeon(job)) }); }
    catch (error) { parentPort.postMessage({ id, error: error.stack }); }
  });
}
