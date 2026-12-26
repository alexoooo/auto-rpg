/**
 * **What the machine gives its lanes** (`POST /lane-times { by, arms }`): game seconds played a second of the machine's, every
 * lane busy, under each of `arms`: `lanes` how many, `processes` each lane a process of its own and not a thread, `pool` the
 * threads V8 shares out over a process, `young` the most a lane's young objects take, MB. What an arm leaves out is Node's own.
 *
 * Every lane plays pieces of the Crypt's fights, `PIECE` s each from a start of its own; what it plays in the `READ` s after
 * `WARM` is counted, with the share of it its collections took. Each arm is a process of its own, and `same` says whether the pieces it
 * played ended as the first arm's did, to the bit.
 */
import { fork, spawn } from "node:child_process";
import { PerformanceObserver } from "node:perf_hooks";
import { fileURLToPath } from "node:url";
import { isMainThread, parentPort, Worker, workerData } from "node:worker_threads";
import { belowNormal } from "../scripts/lanes.mjs";

const HERE = fileURLToPath(import.meta.url), PIECE = 12, WARM = 15, READ = 45;
const role = isMainThread ? process.argv[2] : "lane";

/** One lane: `tell` answers its arm, and `heard` is called with the arm's word to begin. */
async function lane(place, tell, heard) {
  await import("../tests/harness/preload-data.mjs");
  const { createDungeonRun } = await import("../src/app/node/game.ts"), { DEFAULT_ENGINE, loadEngine } = await import("../src/core/physics/engines.ts");
  const { referenceChamber } = await import("../src/game/dungeon/reference.ts"), engine = await loadEngine(DEFAULT_ENGINE);
  const collections = [];
  new PerformanceObserver((list) => { for (const { startTime, duration } of list.getEntries()) collections.push([startTime, duration / 1000]); }).observe({ entryTypes: ["gc"] });
  heard(async () => {
    const from = performance.now() + WARM * 1000, to = from + READ * 1000, ends = [];
    let played = 0;
    for (let seed = 1201 + place; performance.now() < to; seed += 40) {
      const run = createDungeonRun({ engine, layout: referenceChamber(seed), seed, party: { kind: "clearer", foes: 1 } });
      let last = 0;
      while (run.clock < PIECE && performance.now() < to) {
        run.step();
        if (performance.now() >= from) played += run.clock - last;
        last = run.clock;
      }
      if (run.clock >= PIECE) ends.push([seed, ...[run.hero, ...run.enemies].flatMap((one) => [one.vitality, one.feet().x, one.feet().z])]);
      run.dispose();
    }
    // The observer hears of the collections once the loop turns.
    await new Promise((done) => setTimeout(done, 100));
    tell({ played, collecting: collections.reduce((sum, [at, took]) => at >= from && at < to ? sum + took : sum, 0), ends });
  });
  tell({ ready: true });
}

/** One arm: its lanes made, begun together once each has loaded, and what they played. */
async function arm({ lanes, processes = false, young }) {
  belowNormal();
  const all = Array.from({ length: lanes }, (_, place) => processes
    ? fork(HERE, ["lane", String(place)], { execArgv: young ? [`--max-semi-space-size=${Math.max(1, Math.round(young / 3))}`] : [] })
    : new Worker(new URL(import.meta.url), { workerData: { place }, ...young && { resourceLimits: { maxYoungGenerationSizeMb: young } } }));
  const next = (one) => new Promise((done, fail) => { one.once("message", done); one.once("error", fail); one.once("exit", (code) => code && fail(new Error(`a lane exited (${code})`))); });
  await Promise.all(all.map(next));
  const answers = all.map(next);
  for (const one of all) one[processes ? "send" : "postMessage"]("begin");
  const read = await Promise.all(answers), sum = (key) => read.reduce((total, one) => total + one[key], 0);
  console.log(JSON.stringify({ rate: sum("played") / READ, collecting: sum("collecting") / READ / lanes, ends: read.flatMap(({ ends }) => ends) }));
  process.exit(0);
}

if (role === "lane") {
  if (isMainThread) await lane(Number(process.argv[3]), (said) => process.send(said, () => { if (!said.ready) process.exit(0); }), (begin) => process.once("message", begin));
  else await lane(workerData.place, (said) => parentPort.postMessage(said), (begin) => parentPort.once("message", begin));
} else if (role === "arm") await arm(JSON.parse(process.argv[3]));
else {
  const first = new Map();
  for (const asked of JSON.parse(role)) {
    const child = spawn(process.execPath, [...asked.pool ? [`--v8-pool-size=${asked.pool}`] : [], HERE, "arm", JSON.stringify(asked)], { stdio: ["ignore", "pipe", "inherit"] });
    let text = "";
    child.stdout.on("data", (chunk) => { text += chunk; });
    if (await new Promise((done) => child.on("close", done))) throw new Error(`the arm ${JSON.stringify(asked)} stopped`);
    const { rate, collecting, ends } = JSON.parse(text.trim().split("\n").at(-1));
    const both = ends.filter(([seed]) => first.has(seed)), same = both.every(([seed, ...end]) => JSON.stringify(end) === first.get(seed));
    for (const [seed, ...end] of ends) if (!first.has(seed)) first.set(seed, JSON.stringify(end));
    console.log(JSON.stringify({ ...asked, rate: +rate.toFixed(2), collecting: +collecting.toFixed(3), pieces: ends.length, compared: both.length, same }));
  }
}
