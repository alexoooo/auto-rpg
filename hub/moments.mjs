/**
 * **Moments of a fighter's bouts, kept and played again** (`hub/server.mjs` starts it): a drill
 * made of a fault itself, read as JSON on stdin, one JSON line printed.
 *
 * `{ keep: { fighter, opponents: [{ id, configuration }], starts, kinds, into } }`: the fighter's
 * bouts against each, as `hub/play.mjs` plays them (`gapsOf`), each saved every `EVERY` s as it
 * plays (`Duel.save`). Where one of the fighter's own steps, or one of its falls, is of one of
 * `kinds` (`KINDS`, `hub/drills.mjs`: the feet's `MOMENT_KINDS` and a walk asked as a punch began, read from its lapses' rows: a step's as it
 * ends, a fall's as it begins), the last save at least its kind's lead before the row's time (the
 * step's lift, the fall's start) is kept as a moment, a file of its own in `into`: one save is one
 * moment however many rows of the kinds follow it, kept for the first. Prints `{ moments, bouts }`,
 * each moment its `file`, `opponent`, `gap`, `left` (the fighter's side), `time` (its save's, s),
 * `kind` and `lift` (its row's time).
 *
 * `{ play: { fighter, opponents: { <id>: configuration }, from, moments } }`: each of `moments` (as
 * kept) in folder `from`, its bout built again with `fighter` in the kept fighter's place (a
 * configuration of the same body: its skills, settings and mind its own, on the code as it stands)
 * and its opponent, loaded from its save (`Duel.load`) and played on past a run its step began
 * (`playedFor`), its
 * lapses read from there (`readMoment`). Prints `{ played }`, a reading a moment in their order;
 * given `draws`, a set's null (`NUDGE`, `hub/drills.mjs`), each moment played that many times, the
 * kept fighter's body given `nudge` (`[speed, at]`; `NUDGE` as it loads where none is given) m/s
 * across the floor as it loads (`at` "load"), `at` s before its kept row's time (a number; 0 as the
 * step lifts or the fall begins), or as a kept step lands ("landing"), each draw another way round, and prints `{ draws }`,
 * a playing a draw. With `trace` (`readMoment`, and the `file` it is kept in), each moment's rows, its first draw's, go to that
 * file as it ends (`traceFile`, by its moment's file) and are not printed.
 *
 * What it plays again and what not: on the code and fighter that kept it, a moment plays on as its
 * bout did, to the bit, so its kept step comes again; on other code, the fighter from that state
 * does what its code now does, and its foe, its own Mind as kept, answers what it then meets,
 * not what it met: the foe is played, not replayed. So a moment reads what a change does from a
 * state the fault came from, against a foe as it would meet it; what came before the save is the
 * keeping code's. A change to what a Mind or skill remembers loads the save with that Mind fresh
 * (`Duel.load`); one to how its body is built refuses it, named.
 */
import "../tests/harness/preload-data.mjs";
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { deserialize, serialize } from "node:v8";
import { isMainThread, parentPort, threadId } from "node:worker_threads";
import { gunzipSync, gzipSync } from "node:zlib";
import { MOMENT_KINDS, stepsOf, STUB } from "../src/evaluation/feet.ts";
import { builtBout, gapsOf } from "./bout.mjs";
import { Vector3 } from "../src/core/math/vector.ts";
import { centreOfToRef } from "../src/core/bodies/read-motion.ts";
import { EVERY, KINDS, NUDGE, playedFor, PUNCH_MOST, RUN } from "./drills.mjs";
import { SIDES } from "../src/game/arena/duel.ts";
import { watchLapses } from "./lapses.mjs";
import { workerJobs } from "../research/worker-jobs.mjs";
import { keysOf, traceColumns, traceFile } from "../research/trace-paths.mjs";
import { defaultLanes, simulationWorker } from "../scripts/lanes.mjs";

/** How long a bout's saves are held as it plays, s: a step's row is read as it ends, its lift up to 2 s before (a walk's told up to `PUNCH_MOST` after it is asked), its moment a kind's lead before that. */
const HELD = Math.max(...Object.values(KINDS).map((kind) => kind.lead)) + Math.max(2, PUNCH_MOST);

const round = (x) => Math.round(x * 100) / 100;

/**
 * `blow` as a trace keeps it: when it landed, s after `from` (its save, on the world's clock), how fast
 * it closed, m/s, its energy, J, its normal, and of each side, the one of fighter `own` first, the part,
 * the mass it met the blow with, kg, its share of the energy and the life it lost. It is what the rules
 * priced, where the state holds only the life gone.
 */
function blowRow({ time, normal, sides, closing = null, energy = null }, from, own) {
  const side = ({ segment, region = null, kg, share, wound }) => ({ segment, region, kg, share, life: wound?.life ?? 0 });
  const [first, second] = sides[0].fighter === own ? sides : [sides[1], sides[0]];
  return { time: time - from, closing, energy, normal: [normal.x, normal.y, normal.z], own: side(first), foe: side(second) };
}

/** The fighter's (`left` or not) bout against `o` at `gap`, played whole: each moment of `kinds` it came to, its save written into `into`. */
async function keepOf({ fighter, o, gap, left, kinds, into }) {
  const { world, duel, dispose } = await builtBout(left ? fighter : o.configuration, left ? o.configuration : fighter, gap);
  const side = left ? 0 : 1, moments = [];
  try {
    const lapses = watchLapses(duel), held = [{ time: duel.clock, saved: duel.save() }];
    const rowsOf = { lift: () => lapses.lifts(side), fall: () => lapses.falls(side), walk: () => lapses.walks(side) }, read = { lift: 0, fall: 0, walk: 0 };
    // A walk is told by the blows ended (`punched`): one asked as a punch began waits for that punch's row, up to `PUNCH_MOST`.
    const told = (of, row) => of !== "walk" || duel.clock >= row[0] + PUNCH_MOST || kinds.some((name) => KINDS[name].of === "walk" && KINDS[name].is(row, lapses.ends(side)));
    while (!duel.verdict) {
      world.step(); lapses.take();
      if (duel.clock - held.at(-1).time >= EVERY - 1e-9) {
        held.push({ time: duel.clock, saved: duel.save() });
        while (held[0].time < duel.clock - HELD - EVERY) held.shift();
      }
      for (const [of, rowsNow] of Object.entries(rowsOf)) for (const rows = rowsNow(); read[of] < rows.length && told(of, rows[read[of]]); read[of]++) {
        const row = rows[read[of]], kind = kinds.find((name) => KINDS[name].of === of && KINDS[name].is(row, lapses.ends(side)));
        const save = kind && held.findLast((one) => one.time <= row[0] - KINDS[kind].lead + 1e-9);
        if (!save || moments.some((one) => one.time === round(save.time))) continue;
        const file = `${o.id.replace(/[^\w.+-]/g, "_")}-${gap}-${left ? "L" : "R"}-${round(save.time)}.moment`, part = join(into, `${file}.${process.pid}-${threadId}.part`);
        writeFileSync(part, gzipSync(serialize(save.saved)));
        renameSync(part, join(into, file));
        moments.push({ file, opponent: o.id, gap, left, time: round(save.time), kind, lift: row[0] });
      }
    }
    return moments;
  } finally { dispose(); }
}

/**
 * **What `fighter` does from a moment** (`moment` as kept, its save in `from`, against
 * `opponent`): its bout loaded there and played on `playedFor` it, or to its verdict. Its fall, if it
 * went down (`[time, touched, last tall, last upright]`, the first, the last two s before it, `hub/lapses.mjs`); of each kind of `MOMENT_KINDS`, its own steps and how
 * many of those began a run to a fall (it fell within `RUN` s of the step's lift), or its falls; how many of its feet's
 * landings were stubs (slid farther than `STUB`); and of its ordinary
 * steps (`stepsOf`), how far the capture point was left from the sole each set down toward the
 * other foot at most and at least, m (`[least, most]`; below 0, outside it), null where it made none;
 * and each of its steps of a kind, its kind, its lift's time from the save, s, and where it was
 * aimed, landed, left the capture point, the pendulum foresaw it, its plan put it, it would have
 * landed unreached, its whole time as it last stood and how long after its lift it first shortened (`Lift`);
 * how many of its own steps landed sooner (`BalanceTuning.sooner`);
 * and each of its own steps' lift, s from the save: where two playings of a moment part. With
 * `trace` (`{ paths, every, seconds }`), each `every`th step's value at each dotted path of the bout's
 * state as the fighter's own side sees it (`own`, `foe`: each side's body, mind and pool; `world`),
 * its time from the save with them, for `seconds` after its kept row's time (`read`, `traceColumns`), each blow
 * that landed in them (`blowRow`), and the names that state holds (`keys`): what a goal or a plan did tick by tick from a fault's own state.
 */
async function readMoment({ fighter, opponent, from, moment, nudge = null, trace = null }) {
  const { world, duel, dispose } = await builtBout(moment.left ? fighter : opponent, moment.left ? opponent : fighter, moment.gap);
  const side = moment.left ? 0 : 1;
  try {
    // A save of Minds whose memory this code builds otherwise loads them fresh (`Duel.load`): played on, it is another bout than the one kept.
    if (duel.load(deserialize(gunzipSync(readFileSync(join(from, moment.file))))).length > 0) {
      throw new Error(`${moment.file} holds Minds whose memory this code builds otherwise: played on, they would start fresh; keep the set again on this code`);
    }
    // A null's nudge, as it loads, `at` s before its kept row's time, or as a kept step lands (its row read).
    let at = nudge === null ? Infinity : typeof nudge.at === "number" ? moment.lift - nudge.at - 1e-9 : nudge.at === "load" ? -Infinity : Infinity;
    let pending = nudge !== null;
    const lapses = watchLapses(duel), until = duel.clock + playedFor(moment);
    const seen = trace && { own: duel.state[SIDES[side]], foe: duel.state[SIDES[1 - side]], world: duel.state.world }, keys = trace && keysOf(seen, 6), traced = trace && traceColumns(trace.paths);
    for (let tick = 0; !duel.verdict && duel.clock < until - 1e-9; tick++) {
      if (pending && duel.clock >= at) { nudged(duel.duelists[SIDES[side]].built, nudge); pending = false; }
      world.step(); lapses.take();
      if (traced && duel.clock <= moment.lift + trace.seconds + 1e-9 && tick % trace.every === 0)
        traced.add(duel.clock - moment.time, seen);
      if (pending && nudge.at === "landing" && lapses.lifts(side).some((row) => Math.abs(row[0] - moment.lift) < 0.006)) at = -Infinity;
    }
    const own = lapses.read()[side], fall = own.falls[0] ?? null;
    const began = (step) => fall !== null && fall[0] >= step[0] && fall[0] - step[0] <= RUN;
    const kinds = Object.fromEntries(Object.entries(MOMENT_KINDS).map(([name, kind]) => {
      if (kind.of === "fall") { const falls = own.falls.filter(kind.is).length; return [name, [falls, falls]]; }
      const steps = own.lifts.filter(kind.is);
      return [name, [steps.length, steps.filter(began).length]];
    }));
    const captured = stepsOf(own.lifts);
    const steps = own.lifts.flatMap((step) => Object.entries(MOMENT_KINDS).filter(([, kind]) => kind.of === "lift" && kind.is(step)).map(([name]) => [name, round(step[0] - moment.time), ...step.slice(38, 54)]));
    const stubs = own.landings[1].filter((landing) => landing[2] > STUB).length;
    // A blow's time is on the world's clock, a moment's on its fight's, which began later.
    const saved = moment.time + world.time - duel.clock, last = saved - moment.time + moment.lift + (trace?.seconds ?? 0);
    const blows = traced && duel.blows.filter(({ time }) => time > saved && time <= last).map((blow) => blowRow(blow, saved, SIDES[side]));
    const lifts = own.lifts.map((step) => round(step[0] - moment.time)), sooner = own.lifts.filter((step) => step[45] !== null).length;
    return { fell: fall && [round(fall[0] - moment.time), fall[1], fall[5], fall[6]], kinds, stubs, sooner, captured: captured.length ? [Math.min(...captured), Math.max(...captured)] : null, steps, lifts, ...(traced ? { trace: { keys, read: { ...traced.read(), blows } } } : {}) };
  } finally { dispose(); }
}

/** Give `built`'s every part `speed` m/s across the floor at `angle` (rad): an impulse through each part's centre, its mass times that. */
function nudged(built, { speed, angle }) {
  const at = new Vector3(), impulse = new Vector3();
  for (const part of built.segments.values()) {
    const m = part.rigid.mass * speed;
    part.body.applyImpulse(impulse.set(m * Math.cos(angle), 0, m * Math.sin(angle)), centreOfToRef(part, at));
  }
}

if (!isMainThread) {
  parentPort.on("message", async ({ id, keep, play }) => {
    try { parentPort.postMessage({ id, result: keep ? await keepOf(keep) : await readMoment(play) }); }
    catch (error) { parentPort.postMessage({ id, error: String(error?.stack ?? error) }); }
  });
} else {
  const chunks = [];
  for await (const chunk of process.stdin) chunks.push(chunk);
  const { keep, play } = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  const lanes = { lanes: defaultLanes(), create: (signal) => simulationWorker(new URL(import.meta.url), { signal }) };
  if (keep) {
    const unknown = keep.kinds.filter((name) => !KINDS[name]);
    if (unknown.length) throw new Error(`no kind of moment called ${unknown.join(", ")}: ${Object.keys(KINDS).join(", ")}`);
    mkdirSync(keep.into, { recursive: true });
    const jobs = keep.opponents.flatMap((o) => gapsOf(keep.starts).flatMap((gap) => [{ o, gap, left: true }, { o, gap, left: false }])), moments = [];
    await workerJobs(jobs, { ...lanes,
      message: (job, id) => ({ id, keep: { fighter: keep.fighter, o: job.o, gap: job.gap, left: job.left, kinds: keep.kinds, into: keep.into } }),
      result: ({ result, error }) => { if (error) throw new Error(error); moments.push(...result); } });
    moments.sort((a, b) => a.file.localeCompare(b.file));
    console.log(JSON.stringify({ moments, bouts: jobs.length }));
  } else {
    const draws = play.draws ?? 1, playings = Array.from({ length: draws }, () => new Array(play.moments.length));
    let traced = null;
    const jobs = play.moments.flatMap((moment, k) => Array.from({ length: draws }, (_, d) => ({ moment, k, d })));
    await workerJobs(jobs, { ...lanes,
      message: (job, id) => ({ id, play: { fighter: play.fighter, opponent: play.opponents[job.moment.opponent], from: play.from, moment: job.moment, trace: job.d === 0 ? play.trace ?? null : null,
        nudge: play.draws ? { speed: play.nudge?.[0] ?? NUDGE, at: play.nudge?.[1] ?? "load", angle: 2 * Math.PI * job.d / draws } : null } }),
      result: ({ result, error }, job) => {
        if (error) throw new Error(error);
        const { trace, ...read } = result;
        if (trace) {
          const { file, ...asked } = play.trace;
          (traced ??= traceFile(file, { ...asked, keys: trace.keys })).add(job.moment.file, trace.read);
        }
        playings[job.d][job.k] = read;
      } });
    console.log(JSON.stringify(play.draws ? { draws: playings } : { played: playings[0] }));
  }
}
