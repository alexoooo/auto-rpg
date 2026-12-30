/** What `POST /tasks/robbed` plays (`robbed.mjs`): node hub/robbed-play.mjs <a checkout's URL> <{ seeds, layouts, hp }>. */
import { isMainThread, parentPort, workerData } from "node:worker_threads";
import { workerJobs } from "../research/worker-jobs.mjs";
import { defaultLanes, simulationWorker } from "../scripts/lanes.mjs";

/** How long a start is watched, s, and how long with nobody hurt and no new floor seen counts as stuck. */
const WATCHED = 600;
const STUCK = 60;
/** How often a run is read for what has changed, s. */
const READ = .25;

const seconds = (t) => +t.toFixed(2);

/** One start played to its end, or to where it is stuck. */
async function play({ seed, layout, hp }, { generateRobbedCrypt, createDungeonRun, defaultFighters, loadEngine, DEFAULT_ENGINE }) {
  const plan = generateRobbedCrypt(seed, layout);
  if (plan.refused) return { ended: plan.refused };
  const { map, archetypes } = plan;
  const { party: [hero, ...others], enemies } = defaultFighters(map);
  const fighters = { party: [hp === null ? hero : { ...hero, attributes: { ...hero.attributes, hp } }, ...others], enemies };
  const run = createDungeonRun({ engine: await loadEngine(DEFAULT_ENGINE), seed, layout: map, fighters });
  if (run.refused) throw new Error(run.refused);
  try {
    const lives = () => run.actors.map(({ vitality }) => vitality);
    let had = [run.explored.size, ...lives()], since = 0, longest = { from: 0, for: 0 };
    while (run.status === "playing" && run.clock < WATCHED && run.clock - since < STUCK) {
      run.step(Math.round(READ / run.world.dt));
      const has = [run.explored.size, ...lives()];
      if (run.clock - since > longest.for) {
        const { x, z } = run.hero.feet();
        longest = { from: seconds(since), for: seconds(run.clock - since), at: [seconds(x), seconds(z)], doing: run.report(run.hero).task };
      }
      if (has.some((one, i) => one !== had[i])) since = run.clock;
      had = has;
    }
    const seen = ({ min, max }) => [...run.explored].some((cell) => {
      const x = cell % map.size, z = Math.floor(cell / map.size);
      return x >= min.x && x <= max.x && z >= min.z && z <= max.z;
    });
    return {
      ended: run.status !== "playing" ? run.status : run.clock - since >= STUCK ? "stuck" : "watched to its limit", seconds: seconds(run.clock),
      life: seconds(run.hero.vitality), killed: run.enemies.filter(({ alive }) => !alive).length, of: run.enemies.length,
      unseen: archetypes.filter(({ room }) => !seen(map.rooms[room])).map(({ room, kind }) => `${room} ${kind}`), longest,
    };
  } finally { run.dispose(); }
}

if (isMainThread) {
  const [, , tree, said] = process.argv, { seeds, layouts, hp } = JSON.parse(said);
  const jobs = seeds.flatMap((seed) => layouts.map((layout) => ({ seed, layout, hp })));
  const ends = await workerJobs(jobs, {
    lanes: defaultLanes(), create: (signal) => simulationWorker(new URL(import.meta.url), { signal, workerData: { tree } }),
    message: (job) => job,
    result: ({ result }, { seed, layout }) => {
      console.log(JSON.stringify({ seed, layout, ...result }));
      return { seed, layout, ...result };
    },
  });
  const counts = Object.groupBy(ends, ({ ended }) => ended);
  console.log(JSON.stringify({ ended: Object.fromEntries(Object.entries(counts).map(([ended, those]) => [ended, those.length])),
    stuck: ends.filter(({ ended }) => ended !== "won" && ended !== "dead").map(({ seed, layout }) => `${layout} ${seed}`) }));
} else {
  const from = (path) => import(new URL(path, workerData.tree));
  await from("tests/harness/preload-data.mjs");
  const game = Object.assign({}, ...await Promise.all([
    "src/game/dungeon/robbed/robbed-crypt.ts", "src/app/node/game.ts", "src/core/physics/engines.ts"].map(from)));
  parentPort.on("message", async (job) => {
    try { parentPort.postMessage({ result: await play(job, game) }); } catch (error) { parentPort.postMessage({ error: error.stack }); }
  });
}
