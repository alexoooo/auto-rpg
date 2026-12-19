/** A way up compared on the whole falls of its cell. Each pair differs by the variation
 * held and the option for it ahead of the same routes. The drill owns the falls,
 * verification and time charged to failures. */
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

const mind = risingMind(), options = optionsOf(mind, partLookup);
const routes = declaredWaysUp(partLookup, options);
export const ways = routes.filter(t => isWayUp(partLookup.of("technique", t))).map(t => t.kind);

/** Check both seats on every condition before dispatching. The cell may be new to the
 * character. Explicitly hold the new variation on one side and omit its skill on the other. */
export function trialsOf({ body, variation, control, confirm }) {
  const skill = variation.split("/")[0], cell = cellOf({ body, skill });
  if (!ways.includes(skill) || control && (!ways.includes(control) || control === skill))
    throw new Error("Name a registered way up and optionally a different first way for the control");
  const old = routes.filter(t => t.kind !== skill);
  if (control) old.unshift(...old.splice(old.findIndex(t => t.kind === control), 1));
  const seat = (ordered, held) => ({ mind: { ...mind, options: withWaysUp(partLookup, options, ordered) },
    way: ordered[0].kind, variations: [held] });
  const before = seat(old, `${skill}/${NO_VARIATION}`), after = seat([{ kind: skill }, ...old], variation);
  const trials = drillTrials(cell, confirm ? "cell" : "twin", variation);
  if (!trials.length || trials.some(t => t.drill !== "way-up" || !offered(t, before) || !offered(t, after)))
    throw new Error("Both ways must fit the same way-up cell");
  return trials.map(trial => ({ trial, before, after }));
}

/** SeatedBody reads down before physics. The drill reads that flag after physics,
 * when the pose can already reflect a different response. Attach once on the first
 * step (both drills start upright), after the bodies' own beforeStep hooks. */
async function rise(trial, value, hz) {
  let hook, fall = null;
  const watch = built => {
    if (hook) return;
    const bodies = built.duel?.duelists ?? { riser: built.combatant };
    const sides = built.duel ? SIDES : ["riser"];
    hook = built.world.beforeStep(() => {
      const down = sides.find(side => bodies[side].body.down);
      if (!down) return;
      const trace = traceOf(sides.map(side => bodies[side].built));
      trace.take();
      fall = { down, takeover: (built.world.steps + 1) / hz, pose: trace.digest() };
      hook.dispose();
    });
  };
  const { reading } = await playTrial(trial, value, { hz, watch });
  // A bout without a fall has no riser and therefore names no way.
  if (reading.takeover !== null && reading.way !== value.way) throw new Error(`Expected ${value.way} first, got ${reading.way}`);
  return { fall, ...reading };
}

/** Both the drill's takeover and its matching first-down pose must agree exactly. */
function mismatch(a, b) {
  if (a.takeover !== b.takeover) return `takeover ${a.takeover ?? "none"} vs ${b.takeover ?? "none"}`;
  if (a.fall?.takeover !== a.takeover || b.fall?.takeover !== b.takeover) return "missing pose at takeover";
  if (a.fall.down !== b.fall.down) return `side ${a.fall.down} vs ${b.fall.down}`;
  if (a.fall.pose !== b.fall.pose) return `pose at ${a.takeover} s on ${a.fall.down} (${a.fall.pose} vs ${b.fall.pose})`;
  return null;
}

function totals(readings) {
  const techniques = {};
  for (const reading of readings) for (const attempt of reading.attempts) {
    const name = attempt.technique ?? attempt.controller;
    const one = techniques[name] ??= { attempts: 0, reached: 0, failed: {} };
    one.attempts++;
    if (attempt.end === "done") one.reached++;
    else one.failed[attempt.end] = (one.failed[attempt.end] ?? 0) + 1;
  }
  const times = readings.map(timeToStand);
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
  const delta = pairedMean(pairs.map(p => timeToStand(p.after) - timeToStand(p.before)));
  const reasons = [];
  if (different.length) reasons.push("The routes reached different falls");
  if (!after.techniques[skill]?.reached) reasons.push("No successful attempt at the new technique");
  if (delta.mean >= 0) reasons.push("No reduction in mean time to stand");
  if (after.slow >= before.slow) reasons.push("No reduction in slow or failed rises");
  if (after.failed > before.failed) reasons.push("More failures");
  const time = r => r.stood ? +r.verified.toFixed(3) : r.status;
  const falls = pairs.map(p => [p.name, time(p.before), time(p.after)]);
  return { hz, met: !reasons.length, reasons, before, after, delta, different, missing, falls };
}

if (!isMainThread) {
  parentPort.on("message", async ({ trial, before, after, hz }) => {
    try {
      const name = trial.condition.start === "bout" ? `bout ${trial.condition.gap}/${trial.condition.across}`
        : `${trial.condition.level} ${trial.condition.degrees}`;
      const a = await rise(trial, before, hz), b = await rise(trial, after, hz);
      parentPort.postMessage({ result: { name, before: a, after: b } });
    } catch (e) { parentPort.postMessage({ error: String(e?.stack ?? e) }); }
  });
} else if (import.meta.main) {
  const request = JSON.parse(process.argv[2]), trials = trialsOf(request), rates = [];
  for (const hz of request.confirm ? CONFIRM_RATES : CONFIRM_RATES.slice(0, 1)) {
    const plays = await workerJobs(trials, { lanes: defaultLanes(), create: signal => simulationWorker(new URL(import.meta.url), { signal }),
      message: trial => ({ ...trial, hz }) });
    rates.push(compareRises(plays, { skill: trials[0].after.way, hz }));
  }
  console.log(JSON.stringify({ rates, cap: FALL_CAP, within: STAND_WITHIN, met: rates.every(r => r.met) }));
}
