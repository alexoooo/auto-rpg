/** A way up compared on the whole falls of its cell. Each pair differs by the variation
 * held and the option for it ahead of the same routes. The drill owns the falls,
 * verification and time charged to failures. */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { isMainThread, parentPort } from "node:worker_threads";
import { cellOf, CONFIRM_RATES, drillTrials, offered, playTrial } from "../research/drill-trials.mjs";
import { workerJobs } from "../research/worker-jobs.mjs";
import { defaultLanes, simulationWorker } from "../scripts/lanes.mjs";
import { partLookup } from "../src/app/catalog.ts";
import { risingMind } from "../src/app/node/evaluation.ts";
import { SIDES } from "../src/core/bodies/bilateral.ts";
import { NO_VARIATION } from "../src/core/bodies/models.ts";
import { FALL_CAP, STAND_WITHIN, timeToStand } from "../src/evaluation/fall.ts";
import { traceOf } from "../src/evaluation/trace.ts";
import { optionsOf } from "../src/minds/option/assembly/config.ts";
import { declaredWaysUp, withWaysUp } from "../src/minds/option/options/rise.ts";
import { isWayUp } from "../src/skills/recovery/shared/technique.ts";
import { pairedMean } from "./finish.mjs";
import { traceFall } from "./rise-trace.mjs";

const mind = risingMind(), options = optionsOf(mind, partLookup);
const routes = declaredWaysUp(partLookup, options);
export const ways = routes.filter(t => isWayUp(partLookup.of("technique", t))).map(t => t.kind);
const withoutFallback = options.filter(o => partLookup.of("option", o).recovery?.purpose !== "fallback");
const neutral = { mind: { ...mind, options: withWaysUp(partLookup, withoutFallback, []) },
  variations: ways.map(kind => `${kind}/${NO_VARIATION}`) };
const nameOf = ({ condition: c }) => c.start === "bout" ? `bout ${c.gap}/${c.across}` : `${c.level} ${c.degrees}`;

/** Check both seats on every condition before dispatching. The cell may be new to the
 * character. Explicitly hold the new variation on one side and omit its skill on the other. */
export function trialsOf({ body, variation, control, confirm, isolated, trace }) {
  const skill = variation.split("/")[0], cell = cellOf({ body, skill });
  if (!ways.includes(skill) || control && (!ways.includes(control) || control === skill))
    throw new Error("Name a registered way up and optionally a different first way for the control");
  const old = routes.filter(t => t.kind !== skill);
  if (control) old.unshift(...old.splice(old.findIndex(t => t.kind === control), 1));
  if (trace && confirm) throw new Error("A trace is only of training falls");
  const alone = isolated || !!trace;
  if (alone && !control && (!trace || trace.paired)) throw new Error("Name a control for isolated pairs");
  // With one ascent, also remove reposition options, which can run other techniques.
  const base = alone ? withoutFallback : options;
  const seat = (ordered, variations) => ({ mind: { ...mind, options: withWaysUp(partLookup, base, alone ? ordered.slice(0, 1) : ordered) },
    way: ordered[0].kind, variations });
  const before = trace && !trace.paired ? null : seat(old, [`${skill}/${NO_VARIATION}`]);
  const after = seat([{ kind: skill }, ...old], alone && control ? [variation, `${control}/${NO_VARIATION}`] : [variation]);
  const all = drillTrials(cell, confirm ? "cell" : "twin", variation);
  const trials = trace ? trace.trials.map(name => all.find(t => nameOf(t) === name)) : all;
  if (trials.some(t => !t)) throw new Error(`Choose training falls from ${all.map(nameOf).join(", ")}`);
  if (!trials.length || trials.some(t => t.drill !== "way-up" || before && !offered(t, before) || !offered(t, after)))
    throw new Error("Both ways must fit the same way-up cell");
  return trials.map(trial => ({ trial, before, after }));
}

const poseOf = bodies => {
  const pose = traceOf(bodies);
  pose.take();
  return pose.digest();
};

/** The mind can read down by height before a physical fall, then its response
 * affects whether the drill shoves again. Decide the setup before playing either
 * route. Stop at physical takeover. Only an early recovery needs a handoff. */
async function setupOf(trial, hz) {
  if (trial.condition.start === "bout") return null;
  let start = null, setup = null;
  const stop = {};
  const watch = built => {
    const { body } = built.combatant;
    if (body.down) {
      if (start !== null) setup = { start, save: built.saveFall(), pose: poseOf([built.body]) };
      throw stop;
    }
    if (body.commanded.view.down) start ??= built.world.time;
    if (built.ended) { setup = { missing: true }; throw stop; }
  };
  try { await playTrial(trial, neutral, { hz, watch }); }
  catch (error) { if (error !== stop) throw error; }
  return setup;
}

/** Where no handoff is needed, pair on the first down signal before physics
 * can reflect a response. A bout's physical fall identifies the side to read. */
async function rise(trial, value, { hz, trace, file, setup }) {
  let hook, fall = null;
  const samples = trace && traceFall(trace, file);
  const prepare = built => {
    if (setup?.save) {
      built.loadFall(setup.save);
      const pose = poseOf([built.body]);
      if (pose !== setup.pose) throw new Error("The loaded fall differs from its saved pose");
      fall = { down: "riser", start: setup.start, takeover: built.world.time, pose, shoves: built.state.shoves, neutral: true };
      return;
    }
    const bodies = built.duel?.duelists ?? { riser: built.combatant };
    const sides = built.duel ? SIDES : ["riser"], starts = new Map();
    hook = built.world.beforeStep(() => {
      for (const down of sides) {
        const { body } = bodies[down];
        if (!body.down && !body.commanded.view.down) continue;
        const tick = (built.world.steps + 1) / hz;
        if (!starts.has(down)) {
          starts.set(down, { start: tick, pose: poseOf(sides.map(side => bodies[side].built)) });
        }
        if (!body.down) continue;
        fall = { down, ...starts.get(down), takeover: tick, shoves: built.state?.shoves ?? 0 };
        if (setup?.missing) fall.neutralMissing = true;
        hook.dispose();
        break;
      }
    });
  };
  const watch = built => {
    if (!samples || !fall) return;
    const bodies = built.duel?.duelists ?? { riser: built.combatant };
    const elapsed = built.world.time - fall.takeover;
    samples.take(bodies[fall.down], built.duel && bodies[fall.down === "left" ? "right" : "left"], elapsed);
    // playTrial disposes its world on exit. Only this probe's own stop is caught.
    if (elapsed + 1e-9 >= trace.seconds) throw samples;
  };
  let reading;
  try { ({ reading } = await playTrial(trial, value, { hz, prepare, watch })); }
  catch (error) {
    if (!samples || error !== samples) throw error;
    return { fall, takeover: fall.takeover, status: "truncated", ...samples.read() };
  }
  // A bout without a fall has no riser and therefore names no way.
  if (reading.takeover !== null && reading.way !== value.way) throw new Error(`Expected ${value.way} first, got ${reading.way}`);
  return samples ? { fall, takeover: reading.takeover, status: reading.status, ...samples.read() } : { fall, ...reading };
}

/** The pose and tick at the first down signal must match exactly. A later
 * physical takeover may differ, but must not have triggered another shove. */
function mismatch(a, b) {
  if (a.fall?.neutralMissing || b.fall?.neutralMissing) return "the neutral setup missed a physical fall";
  if (a.takeover === null || b.takeover === null) return `takeover ${a.takeover ?? "none"} vs ${b.takeover ?? "none"}`;
  if (a.fall?.takeover !== a.takeover || b.fall?.takeover !== b.takeover) return "missing pose at takeover";
  if (a.fall.neutral !== b.fall.neutral || a.fall.neutral && a.takeover !== b.takeover) return "different handoffs";
  if (a.fall.down !== b.fall.down) return `side ${a.fall.down} vs ${b.fall.down}`;
  if (a.fall.start !== b.fall.start) return `start ${a.fall.start} vs ${b.fall.start}`;
  if (a.fall.pose !== b.fall.pose) return `pose at ${a.fall.start} s on ${a.fall.down} (${a.fall.pose} vs ${b.fall.pose})`;
  if (a.fall.shoves !== b.fall.shoves) return `shoves ${a.fall.shoves} vs ${b.fall.shoves}`;
  return null;
}

// Charge the whole recovery on success. A failure still costs exactly the drill's cap.
const elapsed = r => r.stood ? r.verified + (r.takeover - r.fall.start) : timeToStand(r);

function totals(readings) {
  const techniques = {};
  for (const reading of readings) for (const attempt of reading.attempts) {
    const name = attempt.technique ?? attempt.controller;
    const one = techniques[name] ??= { attempts: 0, reached: 0, failed: {} };
    one.attempts++;
    if (attempt.end === "done") one.reached++;
    else one.failed[attempt.end] = (one.failed[attempt.end] ?? 0) + 1;
  }
  const times = readings.map(elapsed);
  return { seconds: pairedMean(times).mean, failed: readings.filter(r => !r.stood).length,
    slow: times.filter(t => t > STAND_WITHIN).length, techniques };
}

/** Slow includes failures. Compare on every made fall, even where neither route
 * attempted its first technique. No promotion from a different set of actual falls. */
export function compareRises(plays, { skill, hz }) {
  const pairs = [], different = [];
  let missing = 0;
  for (const play of plays) {
    const { before, after, name } = play;
    if (before.takeover === null && after.takeover === null) { missing++; continue; }
    const why = mismatch(before, after);
    if (why) different.push(`${name}: ${why}`);
    else pairs.push(play);
  }
  const before = totals(pairs.map(p => p.before)), after = totals(pairs.map(p => p.after));
  const delta = pairedMean(pairs.map(p => elapsed(p.after) - elapsed(p.before)));
  const reasons = [];
  if (different.length) reasons.push("The routes reached different falls");
  if (!after.techniques[skill]?.reached) reasons.push("No successful attempt at the new technique");
  if (delta.mean >= 0) reasons.push("No reduction in mean time to stand");
  if (after.slow >= before.slow) reasons.push("No reduction in slow or failed rises");
  if (after.failed > before.failed) reasons.push("More failures");
  const time = r => r.stood ? +elapsed(r).toFixed(3) : r.status;
  const falls = pairs.map(p => [p.name, time(p.before), time(p.after)]);
  return { hz, met: !reasons.length, reasons, before, after, delta, different, missing, falls };
}

if (!isMainThread) {
  parentPort.on("message", async ({ trial, before, after, hz, trace, index }) => {
    try {
      const setup = await setupOf(trial, hz);
      const a = before && await rise(trial, before, { hz, trace, setup, file: `${index}-before.png` });
      const b = await rise(trial, after, { hz, trace, setup, file: `${index}-after.png` });
      const different = trace && a && (a.takeover !== null || b.takeover !== null) && mismatch(a, b);
      parentPort.postMessage({ result: { name: nameOf(trial), before: a, after: b, ...(different ? { different } : {}) } });
    } catch (e) { parentPort.postMessage({ error: String(e?.stack ?? e) }); }
  });
} else if (import.meta.main) {
  const request = JSON.parse(process.argv[2]), trials = trialsOf(request), rates = [];
  const { trace } = request;
  if (trace) mkdirSync(trace.dir, { recursive: true });
  for (const hz of request.confirm ? CONFIRM_RATES : [request.hz ?? CONFIRM_RATES[0]]) {
    const plays = await workerJobs(trials, { lanes: defaultLanes(), create: signal => simulationWorker(new URL(import.meta.url), { signal }),
      message: (trial, index) => ({ ...trial, hz, trace, index }) });
    if (trace) writeFileSync(join(trace.dir, "trace.json"), JSON.stringify({ ...request, hz, plays }));
    else rates.push(compareRises(plays, { skill: trials[0].after.way, hz }));
  }
  console.log(JSON.stringify(trace ? { trace } : { rates, cap: FALL_CAP, within: STAND_WITHIN, met: rates.every(r => r.met) }));
}
