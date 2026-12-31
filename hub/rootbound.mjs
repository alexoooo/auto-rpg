/** POST /tasks/rootbound. The clock limits observation only. A run still playing is incomplete.
 * The Arena pairs and single-foe cover probe never count towards the stock Dungeon results. */
import { deserialize, serialize } from "node:v8";
import { isMainThread, parentPort } from "node:worker_threads";
import { gunzipSync, gzipSync } from "node:zlib";
import { workerJobs } from "../research/worker-jobs.mjs";
import { defaultLanes, simulationWorker } from "../scripts/lanes.mjs";
import { enter, kick, kindIn, moment, moments, momentsIn, readKicks, readMoments, sidesOf } from "./crypt-moments.mjs";
import { dungeon, game, mixes, observation, seconds, WATCHED } from "./crypt-play.mjs";
import { figuresOf, keptStarts } from "./crypt-starts.mjs";
import { fallen } from "./fallen-play.mjs";
import { readMixed } from "./mixed.mjs";

const { buildBout, EMPTY_LOADOUT, defaultMind } = game;

/** The three previously read panels, the development comparison, a wider one that tells a smaller change, and the fresh starts
 * held for final validation. */
const range = (from, count) => Array.from({ length: count }, (_, k) => from + k);
const STARTS = {
  diagnosis: [858824858, 13, 177013], reserved: [1874131591, 406861439, 3164527817],
  additional: [123457, 105921, 991172, 491053, 311591, 721041], development: range(1001, 24), wide: range(1101, 48),
  fresh: range(2001, 20),
};

/** How far apart a run is saved, how long it is played on beside a run loaded from the save, and how often the two are compared, s. */
const SAVED = { every: 10, on: 5, read: .25 };

/** The first `most` places where two saved states differ, each its path and the two values. */
function differing(one, two, most = 8) {
  const found = [], seen = new Set();
  const walk = (a, b, path) => {
    if (found.length >= most || Object.is(a, b)) return;
    if (a === null || b === null || typeof a !== "object" || typeof b !== "object") return void found.push([path, a, b].map(x => typeof x === "object" && x ? "an object" : x));
    if (seen.has(a)) return;
    seen.add(a);
    if (a instanceof Map && b instanceof Map) { [a, b] = [Object.fromEntries(a), Object.fromEntries(b)]; }
    if (a instanceof Set && b instanceof Set) { [a, b] = [[...a], [...b]]; }
    for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) walk(a[key], b[key], `${path}.${key}`);
  };
  walk(one, two, "state");
  return found;
}

/**
 * Whether a start plays on from a save as it did: every `SAVED.every` s it is saved as a file would hold it, a new run is loaded from
 * that, and the two are stepped side by side. Of each save: what stood and lay in it, its size, what the new run took to build and
 * load, and the first moment the two differ, how long after the save and where, or null.
 */
async function resumed(start) {
  const run = await enter(start), saves = [], steps = s => Math.round(s / run.world.dt);
  try {
    while (run.status === "playing" && run.clock < WATCHED) {
      run.step(steps(SAVED.every) - (saves.length ? steps(SAVED.on) : 0));
      if (run.status !== "playing") break;
      const from = run.clock, bytes = gzipSync(serialize(run.save()));
      const held = run.actors.map(({ id, fighter, outAt }) => [id, fighter?.body.level ?? null, fighter?.body.down ?? null, outAt !== null]);
      const began = performance.now(), again = await enter(start);
      try {
        again.load(deserialize(gunzipSync(bytes)));
        const took = performance.now() - began;
        let parted = null;
        for (let k = 0; !parted; k++) {
          const [a, b] = [run.save(), again.save()], places = differing(a.state, b.state), physics = Buffer.compare(a.physics, b.physics) === 0;
          if (places.length || !physics) parted = { after: seconds(run.clock - from), physics, places };
          if (run.clock - from >= SAVED.on - 1e-6 || run.status !== "playing") break;
          // Side by side at once, after one step, then every `SAVED.read` s.
          for (let n = k === 0 ? 1 : k === 1 ? steps(SAVED.read) - 1 : steps(SAVED.read); n > 0; n--) { run.step(); again.step(); }
        }
        saves.push({ at: seconds(from), held, doors: run.map.doors.filter(door => door.open).length, bytes: bytes.length, ms: Math.round(took), played: seconds(run.clock - from), parted });
        if (parted) run.step(Math.max(0, steps(SAVED.on) - steps(run.clock - from)));
      } finally { again.dispose(); }
    }
    return { observations: [], result: { status: run.status, observed: seconds(run.clock), hero: run.hero.vitality, saves } };
  } finally { run.dispose(); }
}

/** The orders that name his foe and nothing else, step after step. */
const AT_HIM = { kind: "beats", beats: [{ seconds: 1, move: { kind: "strike" } }] };

/** The same open Arena fight with the Warrior left free or given just the opponent's id. */
async function arena({ right, gap, command, mind }) {
  const { duel, world, dispose } = await buildBout({ left: "man", right, gap,
    loadouts: { left: EMPTY_LOADOUT, right: EMPTY_LOADOUT },
    ...mind && { minds: { left: mind, right: defaultMind(right, EMPTY_LOADOUT) } },
    ...command && { scripts: { left: AT_HIM } } });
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
  const [, , set, tree, said, folder] = process.argv, asked = JSON.parse(said ?? "{}");
  const { mind = null, skills = null, party = null, loadout, changes = null, places = false, swings = false, fallen: lies = false, moments: keeps = null, draws = 1 } = asked;
  const fighter = { mind, skills, party, ...loadout && { loadout } };
  // What each place of the set plays, by the names of the changes on there (`mixes`).
  const kicks = keeps?.of && kindIn(folder, keeps.of) === "kicks";
  const mixed = kicks ? sidesOf(fighter, changes ?? []) : changes && mixes(fighter, changes), played = new Map(mixed?.map(({ on, ...made }) => [on, made])), rows = [];
  const jobs = set === "saves" ? [1201, 1202].map(seed => ({ seed, resumed: true })) : set === "arena" ? ["skeleton", "man"].flatMap(right => [3, 5].flatMap(gap =>
    [false, true].map(command => ({ right, gap, command }))))
    : set === "cover" ? [{ seed: STARTS.diagnosis[0], cover: true }]
    : set === "single" ? STARTS.diagnosis.map(seed => ({ seed, single: true }))
    : keeps?.of ? momentsIn(folder, keeps.of, set.split(",").map(Number), draws, mixed)
    // A set is one of the named ones, or the seeds of some starts to look into, `1112,1147`.
    : (STARTS[set] ?? set.split(",").map(Number)).map((seed, place) => ({ seed, ...lies && { fallen: true }, ...keeps && { moments: keeps.kind }, ...mixed && { on: mixed[place % mixed.length].on } }));
  /** What `job` came to, said to the log. */
  const tell = ({ result, observations }, job) => {
    for (const row of observations) console.log(JSON.stringify({ ...job, ...row }));
    console.log(JSON.stringify({ result, ...job }));
    if (job.moment) rows.push({ ...job, ...result });
    if (result.falls) rows.push({ on: job.on ?? [], ...figuresOf(result) });
  };
  const kept = folder ? await keptStarts(folder, asked, jobs) : new Map();
  if (kept.size) console.log(JSON.stringify({ kept: [...kept].map(([job, { log }]) => ({ log, ...job })) }));
  for (const [job, answer] of kept) tell(answer, job);
  await workerJobs(jobs.filter(job => !kept.has(job)), {
    lanes: defaultLanes(), create: signal => simulationWorker(new URL(import.meta.url), { signal, workerData: { tree } }),
    message: (job, id) => ({ job: { ...job, ...fighter, ...played.get(job.on), places, swings, ...keeps && { folder: keeps.folder } }, id }),
    result: (answer, job) => {
      if (answer.error) throw new Error(answer.error);
      tell(answer, job);
    },
  });
  if (rows.length) console.log(JSON.stringify({ read: kicks ? readKicks((changes ?? []).map(({ name }) => name), rows) : keeps ? readMoments(rows) : readMixed((changes ?? []).map(({ name }) => name), rows) }));
} else {
  parentPort.on("message", async ({ job, id }) => {
    try { parentPort.postMessage({ id, ...await (job.right ? arena : job.resumed ? resumed : job.fallen ? fallen : job.moments ? moments : job.out !== undefined ? kick : job.moment ? moment : dungeon)(job.moments ? { ...job, kind: job.moments } : job) }); }
    catch (error) { parentPort.postMessage({ id, error: error.stack }); }
  });
}
