/**
 * **What a game played with nobody watching costs**, as the hub plays its fights and its drills: every mind on the world's own thread,
 * as fast as it goes. It says where a step's time goes, and what each lane loses as others play beside it.
 *
 *   node research/offline-cost.mjs [--cases hands,sword,punch,low-swing,walk,kip-up] [--lanes 6] [--runs 3] [--seconds 20] [--trials 6] [--cores 555] [--within treeSearch,readiness]
 *
 * A case is a fight of two Warriors alike, `hands` or `sword` (the sword in the right hand), for `--seconds` of it or to its verdict; the
 * same of any fighter against itself, by the path of a `.json` file that holds its configuration as the hub takes one; or
 * the empty-handed Warrior's drill of a skill by its name in the table, `--trials` of its training trials, evenly spread over them.
 *
 * `--lanes` worker threads are made, and each plays every case once unread, as that warms the compiler. Then the first lane plays each
 * case `--runs` times alone, and all of them play it at once as often. A case is the same to the bit each time, so what it takes is the
 * least of a lane's playings, in the thread's own processor time. Last, the first lane plays it once more under the CPU profiler.
 *
 * `--cores` is the mask of hardware threads the process keeps to, in hex, so that a lane alone and the lanes together run on cores alike:
 * 555 is one thread of each of a laptop's six performance cores. Without it the system puts them where it likes.
 *
 * `--within` names functions to look inside: for each, the calls under it as a tree, each with its share of the whole case, and the lines
 * whose own work takes most, whatever called them.
 *
 * Wall time on the machine it runs on: read it on a quiet one.
 */
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { Session } from "node:inspector/promises";
import { parseArgs } from "node:util";
import { isMainThread, parentPort, Worker, workerData } from "node:worker_threads";

const HZ = 120;
/** How far apart two of a fighter read from a file start, m. */
const GAP = 4;

/**
 * What each part of the game is, by the files its code is in: a moment is told to the innermost part it is in, WebAssembly to
 * the code that calls it.
 */
const PARTS = [
  ["the solver", /rapier|core\/physics/], ["blows", /src\/combat\//], ["senses and mirrors", /core\/world\/senses|minds\/seat\//],
  ["the body's dynamics", /bodies\/build\/(dynamics|joint-state)/], ["muscles", /core\/bodies\/muscle/], ["motor control", /src\/control\//],
  ["skills", /src\/skills\//], ["the mind beside its search", /src\/minds\//], ["reading the trial", /src\/evaluation\/|research\//],
];
/** The search, with all it calls: a moment under any of these is its own. */
const SEARCH = /minds\/option\/choosers\//;
/** What a step is under: the rest of a playing is building its world. */
const STEP = /core\/world\/world/;

/** The least, the mean. */
const least = (values) => Math.min(...values), mean = (values) => values.reduce((a, b) => a + b, 0) / values.length;

/** The cases by name, each as what plays it once and gives the steps it took. Loaded in a lane alone. */
async function casesOf({ seconds, trials }) {
  const { BOUT_ENGINE } = await import("./bout.mjs");
  const { buildBout } = await import("../src/app/node/evaluation.ts");
  const { recipeOf } = await import("../src/app/node/setup.ts");
  const { cellOf, drillTrials, playTrial, subjectOf } = await import("./drill-trials.mjs");
  const { boutSearch } = await import("../src/app/hub/facts.ts");
  const fight = (search) => {
    const recipe = { ...recipeOf(search, "open"), capSeconds: seconds };
    return async () => {
      const { world, duel, dispose } = await buildBout(recipe, { engine: BOUT_ENGINE });
      try {
        while (!duel.verdict && duel.clock < seconds) world.step();
        return world.steps;
      } finally { dispose(); }
    };
  };
  const drill = (skill) => {
    const all = drillTrials(cellOf({ body: "man", skill }), "twin"), count = Math.min(trials, all.length);
    const some = Array.from({ length: count }, (_, k) => all[Math.floor(k * all.length / count)]);
    return async () => {
      let steps = 0;
      for (const trial of some) await playTrial(trial, subjectOf(trial).value, { hz: HZ, watch: () => { steps++; } });
      return steps;
    };
  };
  const warriors = (loadout) => `?${["left", "right"].map((side) => `${side}.character=warrior&${side}.loadout=${loadout}`).join("&")}`;
  const alike = (file) => { const fighter = JSON.parse(readFileSync(file, "utf8")); return boutSearch(fighter, fighter, GAP); };
  const fights = { hands: "empty,empty", sword: "empty,sword" };
  return (name) => name in fights ? fight(warriors(fights[name])) : name.endsWith(".json") ? fight(alike(name)) : drill(name);
}

/** One playing: its steps, and the processor time and wall time of each, ms. */
async function timed(play) {
  const cpu = process.threadCpuUsage(), from = performance.now();
  const steps = await play();
  const wall = performance.now() - from, { user, system } = process.threadCpuUsage(cpu);
  return { steps, cpu: (user + system) / 1000 / steps, wall: wall / steps };
}

/** One playing under the profiler: the share of it in each part, and of each function with what it calls. */
async function profiled(play, within = []) {
  const session = new Session();
  session.connect();
  try {
    await session.post("Profiler.enable");
    await session.post("Profiler.setSamplingInterval", { interval: 200 });
    await session.post("Profiler.start");
    await play();
    const { profile } = await session.post("Profiler.stop");
    return { ...sharesOf(profile), inside: within.map((name) => insideOf(profile, name)) };
  } finally { session.disconnect(); }
}

/** `profile`'s time by part (`PARTS`), and by function with everything it calls, each a share of the whole. */
function sharesOf(profile) {
  const byId = new Map(profile.nodes.map((node) => [node.id, node])), parent = new Map(), partOf = new Map(), parts = {}, within = new Map();
  for (const node of profile.nodes) for (const child of node.children ?? []) parent.set(child, node.id);
  const stackOf = (id) => {
    const stack = [];
    for (let at = id; at !== undefined; at = parent.get(at)) stack.push(byId.get(at).callFrame);
    return stack;
  };
  const part = (stack) => {
    if (stack[0].functionName === "(garbage collector)") return "the collector";
    if (!stack.some(({ url }) => STEP.test(url))) return "building and the rest";
    if (stack.some(({ url }) => SEARCH.test(url))) return "the search";
    for (const { url } of stack) for (const [name, files] of PARTS) if (files.test(url)) return name;
    return "the rest of a step";
  };
  let total = 0;
  profile.samples.forEach((id, i) => {
    const ms = profile.timeDeltas[i] / 1000;
    if (!partOf.has(id)) {
      const stack = stackOf(id);
      partOf.set(id, { name: part(stack), functions: new Set(stack.map(({ functionName, url }) => `${functionName || "(anonymous)"} ${url.replace(/^.*?\/(src|research|node_modules)\//, "$1/")}`)) });
    }
    const { name, functions } = partOf.get(id);
    total += ms;
    parts[name] = (parts[name] ?? 0) + ms;
    for (const one of functions) within.set(one, (within.get(one) ?? 0) + ms);
  });
  const shares = (entries) => entries.sort((a, b) => b[1] - a[1]).map(([name, ms]) => [name, ms / total]);
  return { parts: shares(Object.entries(parts)), functions: shares([...within]).filter(([name]) => /src\//.test(name)).slice(0, 45) };
}

/** The least share of a case a call or a line is printed at, in `insideOf`. */
const SHOWN = .004;

/** What `profile` has under the function `name`, at its outermost call: its calls as lines of a tree, and the lines of code dearest in themselves. */
function insideOf(profile, name) {
  const byId = new Map(profile.nodes.map((node) => [node.id, node])), own = new Map(), children = (node) => (node.children ?? []).map((id) => byId.get(id));
  let total = 0;
  profile.samples.forEach((id, i) => {
    own.set(id, (own.get(id) ?? 0) + profile.timeDeltas[i]);
    total += profile.timeDeltas[i];
  });
  const labelOf = ({ functionName, url, lineNumber }) => `${functionName || "(anonymous)"} ${url.replace(/^.*\//, "")}:${lineNumber + 1}`, lines = new Map();
  /** `nodes`, all of one function called from one place, merged. */
  const merged = (nodes) => {
    const made = { label: labelOf(nodes[0].callFrame), self: 0, all: 0, calls: [] }, by = new Map();
    for (const node of nodes) {
      const time = own.get(node.id) ?? 0, ticks = (node.positionTicks ?? []).reduce((sum, { ticks }) => sum + ticks, 0);
      made.self += time;
      for (const { line, ticks: some } of node.positionTicks ?? []) {
        const at = `${node.callFrame.functionName || "(anonymous)"} ${node.callFrame.url.replace(/^.*\//, "")}:${line}`;
        lines.set(at, (lines.get(at) ?? 0) + time * some / ticks);
      }
      for (const child of children(node)) by.set(labelOf(child.callFrame), [...by.get(labelOf(child.callFrame)) ?? [], child]);
    }
    made.calls = [...by.values()].map(merged).sort((a, b) => b.all - a.all);
    made.all = made.self + made.calls.reduce((sum, { all }) => sum + all, 0);
    return made;
  };
  const outermost = (node) => node.callFrame.functionName === name ? [node] : children(node).flatMap(outermost);
  const found = outermost(byId.get(profile.nodes[0].id));
  if (!found.length) return { name, tree: ["  never called"], lines: [] };
  const percent = (time) => `${(100 * time / total).toFixed(1).padStart(5)}%`, tree = [];
  const write = ({ label, self, all, calls }, depth) => {
    if (all / total < SHOWN) return;
    tree.push(`  ${percent(all)} ${percent(self)} ${"  ".repeat(depth)}${label}`);
    for (const call of calls) write(call, depth + 1);
  };
  const byFunction = Map.groupBy(found, ({ callFrame }) => labelOf(callFrame));
  for (const nodes of byFunction.values()) write(merged(nodes), 0);
  const dear = [...lines].filter(([, time]) => time / total >= SHOWN).sort((a, b) => b[1] - a[1]).slice(0, 40);
  return { name, tree, lines: dear.map(([at, time]) => `  ${percent(time)}  ${at}`) };
}

/** A lane: it plays what it is asked, `{ name, runs, profile, within }`, and answers with what it read. */
async function lane() {
  const caseOf = await casesOf(workerData), made = new Map();
  parentPort.on("message", async ({ name, runs, profile, within }) => {
    if (!made.has(name)) made.set(name, caseOf(name));
    const play = made.get(name), playings = [];
    for (let k = 0; k < runs; k++) playings.push(await timed(play));
    parentPort.postMessage({ playings, ...profile ? { shares: await profiled(play, within) } : {} });
  });
  parentPort.postMessage("ready");
}

/** Keeps this process, and so its lanes, to the hardware threads of `mask` (hex). */
function keepTo(mask) {
  const { status, stderr } = process.platform === "win32"
    ? spawnSync("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", `(Get-Process -Id ${process.pid}).ProcessorAffinity = 0x${mask}`], { encoding: "utf8" })
    : spawnSync("taskset", ["-a", "-p", mask, String(process.pid)], { encoding: "utf8" });
  if (status !== 0) throw new Error(`--cores ${mask}: ${stderr}`);
}

async function read() {
  const { values } = parseArgs({ options: {
    cases: { type: "string", default: "hands,sword,punch,low-swing,walk,kip-up" }, lanes: { type: "string", default: "6" },
    runs: { type: "string", default: "3" }, seconds: { type: "string", default: "20" }, trials: { type: "string", default: "6" }, cores: { type: "string" },
    within: { type: "string" },
  } });
  const lanes = Number(values.lanes), runs = Number(values.runs), names = values.cases.split(",");
  if (!(Number.isInteger(lanes) && lanes >= 1 && Number.isInteger(runs) && runs >= 1)) throw new Error("--lanes and --runs are whole numbers from 1");
  if (values.cores !== undefined) {
    if (!/^[0-9a-f]+$/i.test(values.cores)) throw new Error("--cores is a mask in hex");
    keepTo(values.cores);
  }
  // Its own two listeners alone are taken off: a worker with all of them gone, Node's own too, is heard no more.
  const answer = (worker) => new Promise((done, failed) => {
    const heard = (then) => (value) => {
      worker.off("message", said).off("error", threw);
      then(value);
    };
    const said = heard(done), threw = heard(failed);
    worker.on("message", said).on("error", threw);
  });
  const ask = (worker, asked) => { const said = answer(worker); worker.postMessage(asked); return said; };
  const workers = Array.from({ length: lanes }, () => new Worker(new URL(import.meta.url), { workerData: { seconds: Number(values.seconds), trials: Number(values.trials) } }));
  await Promise.all(workers.map(answer));
  const together = (asked) => Promise.all(workers.map((worker) => ask(worker, asked)));
  for (const name of names) await together({ name, runs: 1 });
  console.log(`Node ${process.version}, every mind on its world's thread, ${HZ} Hz; the least of ${runs} playings a lane, ms of processor time a step`);
  for (const name of names) {
    const [first] = workers, alone = (await ask(first, { name, runs })).playings;
    const beside = lanes > 1 ? (await together({ name, runs })).map(({ playings }) => least(playings.map(({ cpu }) => cpu))) : null;
    const { shares } = await ask(first, { name, runs: 0, profile: true, within: values.within?.split(",") });
    const step = least(alone.map(({ cpu }) => cpu));
    console.log(`\n${name}: ${alone[0].steps} steps; alone ${step.toFixed(3)} (${alone.map(({ cpu }) => cpu.toFixed(3)).join(", ")}; wall ${least(alone.map(({ wall }) => wall)).toFixed(3)})`
      + (beside ? `; ${lanes} at once ${mean(beside).toFixed(3)} (${(mean(beside) / step).toFixed(2)} times)` : ""));
    for (const [part, share] of shares.parts) console.log(`  ${(100 * share).toFixed(1).padStart(5)}%  ${(share * step).toFixed(3)} ms  ${part}`);
    console.log("  by function, with what it calls:");
    for (const [one, share] of shares.functions) console.log(`  ${(100 * share).toFixed(1).padStart(5)}%  ${one}`);
    for (const { name: inside, tree, lines } of shares.inside) {
      console.log([`  within ${inside}, each call with what it calls and by itself:`, ...tree, `  within ${inside}, by line:`, ...lines].join("\n"));
    }
  }
  await Promise.all(workers.map((worker) => worker.terminate()));
}

await (isMainThread ? read() : lane());
