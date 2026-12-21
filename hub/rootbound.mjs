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
import { workerJobs } from "../research/worker-jobs.mjs";
import { defaultLanes, simulationWorker } from "../scripts/lanes.mjs";
import { tracing } from "./rootbound-trace.mjs";
import { defaultMind } from "../src/app/catalog.ts";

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

async function dungeon({ seed, cover, trace, single, mind, follow, order }) {
  const layout = referenceChamber(seed);
  if (single) layout.spawns = [layout.spawns[2]];
  // Isolate the sight line across the sarcophagus with a stationary opponent.
  if (cover) {
    layout.start = { x: 12.8, z: 5.65 };
    layout.spawns = [{ x: 12.8, z: 7.55 }];
  }
  const run = createDungeonRun({ engine: await loadEngine(DEFAULT_ENGINE), layout, seed,
    ...mind && { mind: actor => actor.id === "hero" ? mind : null },
    ...cover && { enemies: { kind: "stand" }, party: TARGET } });
  if (run.refused) throw new Error(run.refused);
  try {
    const { hero, enemies } = run, door = layout.doors[layout.battle.exitDoor];
    const record = trace && tracing({ fighter: hero.fighter, world: run.world, key: trace, other: "skeleton" });
    const life = enemies.map(e => e.vitality), gaps = [], observations = [];
    let last = 0, longest = 0, killed = null, opened = null, early = false;
    const interval = end => {
      longest = Math.max(longest, end - last);
      if (end - last > 10) gaps.push([seconds(last), seconds(end)]);
    };
    const changes = [];
    let previous;
    while (run.status === "playing" && run.clock < (order ? 10 : follow ? 215 : cover ? 20 : 180)) {
      if (order && run.world.steps === 30) {
        run.command(order === "hold" ? { kind: "hold" }
          : order === "attack" ? { kind: "attack", foe: enemies[0].id }
          : { kind: "go", destination: { x: 8, z: 6 } });
      }
      if (order === "hold" && run.world.steps === 510 || order === "attack" && run.world.steps === 150) {
        run.command({ kind: "stop" });
      }
      run.step();
      if (order) {
        const report = run.report(hero);
        const key = JSON.stringify([report.task, report.target]);
        if (key !== previous) changes.push({ time: run.clock, ...report, feet: hero.feet() });
        previous = key;
      }
      record?.step(hero.target?.id, [hero.vitality, ...enemies.map(e => e.vitality)]);
      const time = run.clock;
      if (enemies.some((e, i) => e.vitality < life[i])) {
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
          blocked: target && !clearSegment(layout, hero.feet(), target.feet(), 0, true), life: [...life] });
      }
    }
    if (killed === null) interval(run.clock);
    return { observations, result: {
      changes: order ? changes : undefined, trace: record?.finish(run.blows),
      status: run.status === "playing" ? "incomplete" : run.status, observed: seconds(run.clock),
      kills: enemies.filter(e => !e.alive).length, hero: hero.vitality, enemies: life,
      lastKill: killed === null ? null : seconds(killed), door: opened === null ? null : seconds(opened),
      early, exit: run.status === "won" ? seconds(run.clock) : null, longest: seconds(longest), gaps,
    } };
  } finally { run.dispose(); }
}

/** The same open Arena fight with the Warrior left free or given just the opponent's id. */
async function arena({ right, gap, command, trace, mind }) {
  const { duel, world, dispose } = await buildBout({ left: "man", right, gap,
    loadouts: { left: EMPTY_LOADOUT, right: EMPTY_LOADOUT },
    ...mind && { minds: { left: mind, right: defaultMind(right, EMPTY_LOADOUT) } },
    ...command && { commanders: { left: TARGET } } });
  try {
    const observations = [];
    const record = trace && tracing({ fighter: duel.duelists.left, world, key: trace, other: right });
    while (!duel.verdict) {
      world.step();
      record?.step("right", [duel.life("left"), duel.life("right")]);
      if (duel.clock >= observations.length) observations.push(observation(duel.duelists.left, duel.clock, "right"));
    }
    const { winner, time, ending } = duel.verdict;
    return { observations, result: { winner, time, ending, life: [duel.life("left"), duel.life("right")], trace: record?.finish(duel.blows) } };
  } finally { dispose(); }
}

if (isMainThread) {
  const set = process.argv[2];
  const mind = JSON.parse(process.argv[3] ?? "null");
  const fresh = [123457, 105921, 991172, 491053, 311591, 721041];
  const jobs = set === "probe" && mind ? [
    { seed: DIAGNOSIS[0], follow: true },
    { seed: RESERVED[1], follow: true, stock: true },
    { seed: DIAGNOSIS[0], cover: true, stock: true },
    ...["hold","go","attack"].map(order => ({ seed: DIAGNOSIS[0], order })),
  ] : set === "probe" ? [
    { right: "skeleton", gap: 3, trace: "skeleton3false", walk: 0 },
    ...DIAGNOSIS.map((seed,i) => ({ seed, trace: String(seed), walk: [105, 95, 55][i] })),
  ] : set === "single" ? DIAGNOSIS.map(seed => ({ seed, single: true }))
    : set === "arena" ? ["skeleton", "man"].flatMap(right => [3, 5].flatMap(gap =>
    [false, true].map(command => ({ right, gap, command, trace: right + gap + command }))))
    : set === "cover" ? [{ seed: DIAGNOSIS[0], cover: true, trace: "cover" }]
    : (set === "fresh" ? fresh : set === "reserved" ? RESERVED : DIAGNOSIS).map(seed => ({ seed, trace: String(seed) }));
  if (mind) for (const job of jobs) {
    if (!job.stock) job.mind = mind;
    delete job.trace;
  }
  await workerJobs(jobs, {
    lanes: defaultLanes(), create: signal => simulationWorker(new URL(set === "probe" && !mind ? "./rootbound-fork.mjs" : import.meta.url,
      import.meta.url), { signal }),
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
