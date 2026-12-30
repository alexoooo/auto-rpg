/**
 * **What a crowded level costs a step**: a run with some of its bodies fighting, some held where they wait and some lying dead, all of
 * them built at its start. `--cases` lists them as fighting/held/lying.
 *
 *   node research/muster.mjs [--cases 2/0/0,5/0/0,5/12/0] [--seconds 60] [--runs 3] [--minds 4]
 *
 * The Warriors who fight, half to a side and with life enough for all of it, are in one room; those held are in others with rock between,
 * and are let go by nobody. A run is the same to the bit each time, so a step's work is the least it took over `--runs` playings, the
 * first being unread, as it warms the compiler. A case's first row is of that: a step as a mean, the 99th in 100 and the longest, the part of it in the
 * solver and the part spent waiting for minds, and the worst lag behind real time (`lagOf`), the least of the playings' own.
 *
 * Then one more playing under the CPU profiler, on the world's thread: ms a step in each part of the game, each moment told to the
 * innermost part it is in. And one with the minds on the world's thread, where moving the bodies and choosing for them can be told apart.
 * What a page adds to a step, its frames and its news, is not in this.
 *
 * Wall time on the machine it runs on: read it on a quiet one.
 */
import { Session } from "node:inspector/promises";
import { parseArgs } from "node:util";
import { isRefused } from "../src/core/refusal.ts";
import { EMPTY_LOADOUT } from "../src/core/bodies/items/carried.ts";
import { createDungeonRun, defaultFighters } from "../src/app/node/game.ts";
import { mindWorkers } from "../src/app/node/minds.ts";
import { LEVELS } from "../src/game/dungeon/run.ts";
import { freshEngine } from "../tests/harness/core-stand.mjs";
import { lagOf } from "./lag.mjs";

const { values } = parseArgs({ options: {
  cases: { type: "string", default: "2/0/0,5/0/0,8/0/0,5/12/0,5/24/0,5/48/0,5/0/4" },
  seconds: { type: "string", default: "60" }, runs: { type: "string", default: "3" }, minds: { type: "string", default: "4" },
} });
const seconds = Number(values.seconds), runs = Number(values.runs), HZ = 120, WARM = 2 * HZ;

/** The room they fight in and the ones the others wait in, cells: far enough off that nobody is let go (`HOLD`). */
const PIT = { x: 24, z: 24, half: 6 }, CELLS = [[8, 8], [40, 8], [8, 40], [40, 40]].map(([x, z]) => ({ x, z, half: 4 })), SIZE = 49;
/** A held body is let go by a foe or a walker nearer than this, m. */
const HOLD = 6;
/** Life enough that nobody dies. */
const LASTING = 1e6;

const admitted = (value) => { if (isRefused(value)) throw new Error(value.refused); return value; };

/** The level, and who is in it: `fighting` in the pit, half to a side, `lying` there as well and `held` in the rooms about it. */
function muster({ fighting, held, lying }) {
  const rooms = [PIT, ...CELLS].map(({ x, z, half }, id) => ({
    id, min: { x: x - half, z: z - half }, max: { x: x + half, z: z + half }, centre: { x, z },
  }));
  const floor = new Uint8Array(SIZE * SIZE);
  for (const { min, max } of rooms) for (let z = min.z; z <= max.z; z++) for (let x = min.x; x <= max.x; x++) floor[z * SIZE + x] = 1;
  // The way out, behind a gate that stays shut.
  const gate = { x: PIT.x + PIT.half + 1, z: PIT.z }, exit = { x: gate.x + 2, z: gate.z };
  for (let z = gate.z - 1; z <= gate.z + 1; z++) for (let x = gate.x; x <= exit.x + 1; x++) floor[z * SIZE + x] = 1;
  const party = Math.floor(fighting / 2);
  const across = (i, of) => PIT.x + (i - (of - 1) / 2) * 1.5;
  const foes = Array.from({ length: fighting - party }, (_, i) => ({ x: across(i, fighting - party), z: PIT.z + 1.5 }));
  const dead = Array.from({ length: lying }, (_, i) => ({ x: across(i, lying), z: PIT.z + 4.5 }));
  const waiting = Array.from({ length: held }, (_, i) => {
    const { x, z } = CELLS[i % CELLS.length], place = Math.floor(i / CELLS.length);
    return { x: x - 3 + 2 * (place % 4), z: z - 3 + 2 * Math.floor(place / 4) };
  });
  const spawns = [...foes, ...dead, ...waiting];
  const map = {
    size: SIZE, seed: 1, floor, rooms, doors: [{ id: 0, point: gate, axis: "x", open: false }], obstacles: [],
    start: { x: across(0, party), z: PIT.z - 1.5 }, exit, spawns,
    posts: spawns.map(({ x, z }, i) => ({ character: "warrior", toward: { x, z: z - 1 }, group: `${i}`, does: { kind: "stand" } })),
    battle: { exitDoor: 0, leave: "cleared", loadout: EMPTY_LOADOUT, party: { kind: "clearer" }, enemies: { kind: "mob" }, enemy: null },
  };
  return { map, party, foes: foes.length };
}

/** A run of `count`, its minds on `place`'s threads or, with none, on the world's; `drop` frees both. */
async function begun(count, place) {
  const { map, party, foes } = muster(count);
  const lasting = (fighter) => ({ ...fighter, attributes: { ...fighter.attributes, hp: LASTING } });
  const fielded = defaultFighters(map, Array(party).fill("warrior"));
  // All are built with the run, by a rule that reaches the whole level, and held from then on by a rule that lets nobody go from afar.
  const levels = { ...LEVELS, wake: 2 * SIZE, settle: Infinity };
  const run = admitted(createDungeonRun({
    seed: 1, layout: map, engine: await freshEngine(), levels, ...place && { minds: place },
    fighters: { party: fielded.party.map(lasting), enemies: fielded.enemies.map(lasting) },
  }));
  Object.assign(levels, { wake: HOLD, rest: HOLD + 2 });
  for (const { fighter } of run.enemies.slice(foes, foes + count.lying)) fighter.pool.slay();
  return { run, held: run.enemies.slice(foes + count.lying), drop() { run.dispose(); place?.dispose(); } };
}

/** `place` with the time the world waits on it counted. */
function waited(place) {
  const wait = { ms: 0 };
  const timed = (of, name) => (...args) => {
    const t = performance.now();
    try { return of[name](...args); } finally { wait.ms += performance.now() - t; }
  };
  return { wait, place: { ...place, seat(...args) {
    const seat = place.seat(...args);
    return { ...seat, answer: timed(seat, "answer"), said: timed(seat, "said"), engagement: timed(seat, "engagement") };
  } } };
}

/** One playing of `count`: each step's time, and the solver's part and the wait's. */
async function played(count) {
  const { wait, place } = waited(mindWorkers(Number(values.minds)));
  const { run, held, drop } = await begun(count, place);
  try {
    const { physics } = run.world, solve = physics.step.bind(physics);
    let solver = 0;
    physics.step = (dt) => { const t = performance.now(); solve(dt); solver += performance.now() - t; };
    const rows = [];
    for (let k = 0; k < seconds * HZ; k++) {
      solver = wait.ms = 0;
      const t = performance.now();
      run.step();
      rows.push({ all: performance.now() - t, solver, wait: wait.ms });
    }
    const levels = run.actors.map(({ fighter }) => fighter?.body.level ?? "not built");
    if (run.status !== "playing" || !held.every(({ fighter }) => fighter?.body.level === "fixed")) throw new Error(`not the case asked: ${run.status}, ${levels.join(" ")}`);
    return rows;
  } finally { drop(); }
}

/** What each part of the game is, by the files its code is in, the innermost that matches a moment telling its part. */
const PARTS = [
  ["the senses", /core\/world\/senses/], ["the minds' mirrors", /minds\/seat\/(mirror-channel|physical-body)/], ["the muscles", /core\/bodies\/muscle/],
  ["the blows", /combat\//], ["asking and hearing minds", /app\/apart|node\/minds/], ["the run's planning", /game\/dungeon|game\/levels|game\/teams?/],
  ["choosing", /minds\/|skills\/(intent|framework)/], ["moving", /control\/|skills\/|core\/motor/], ["the solver", /rapier|core\/physics/],
];

/** ms a step in each of `PARTS` on the world's thread, over a playing of `count` with its minds on `place`. */
async function shares(count, place) {
  const { run, drop } = await begun(count, place), session = new Session();
  session.connect();
  try {
    run.step(WARM);
    await session.post("Profiler.enable");
    await session.post("Profiler.setSamplingInterval", { interval: 200 });
    await session.post("Profiler.start");
    const steps = Math.min(seconds, 20) * HZ;
    run.step(steps);
    const { profile } = await session.post("Profiler.stop");
    const byId = new Map(profile.nodes.map((node) => [node.id, node])), parent = new Map();
    for (const node of profile.nodes) for (const child of node.children ?? []) parent.set(child, node.id);
    const partOf = new Map(), spent = {};
    const part = (id) => {
      if (id === undefined) return "the rest";
      if (!partOf.has(id)) {
        const { url } = byId.get(id).callFrame;
        partOf.set(id, PARTS.find(([, files]) => files.test(url))?.[0] ?? part(parent.get(id)));
      }
      return partOf.get(id);
    };
    profile.samples.forEach((id, i) => { spent[part(id)] = (spent[part(id)] ?? 0) + profile.timeDeltas[i] / 1000 / steps; });
    return Object.entries(spent).sort((a, b) => b[1] - a[1]).map(([name, ms]) => `${name} ${ms.toFixed(3)}`).join(", ");
  } finally { session.disconnect(); drop(); }
}

const told = (times) => {
  const sorted = [...times].sort((a, b) => a - b);
  return `${(times.reduce((a, b) => a + b, 0) / times.length).toFixed(2)} (${sorted[Math.floor(.99 * sorted.length)].toFixed(2)}, ${sorted.at(-1).toFixed(2)})`;
};

console.log(`Node, ${seconds} s a playing, ${values.minds} threads of minds, read on ${runs - 1} playings after one; ms a step, as mean (99th in 100, longest), past the first 2 s\n`);
for (const named of values.cases.split(",")) {
  const [fighting, held, lying] = named.split("/").map(Number), count = { fighting, held, lying }, playings = [];
  for (let k = 0; k < runs; k++) playings.push(await played(count));
  const read = playings.slice(1), least = (part) => read[0].map((_, k) => Math.min(...read.map((rows) => rows[k][part]))).slice(WARM);
  const lags = read.map((rows) => lagOf(rows.map(({ all }) => all), 1000 / HZ, WARM).lag);
  console.log(`${fighting} fighting, ${held} held, ${lying} lying: a step ${told(least("all"))}; solver ${told(least("solver"))}; waiting ${told(least("wait"))}; `
    + `worst lag ${Math.min(...lags).toFixed(1)}`);
  console.log(`  the world's thread: ${await shares(count, mindWorkers(Number(values.minds)))}`);
  console.log(`  with the minds on it: ${await shares(count, null)}`);
}
process.exit(0);
