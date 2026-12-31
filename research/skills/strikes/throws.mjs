/**
 * **A carried strike's throws read one by one** (the hub's `POST /throws`, `hub/throws.mjs`): each of `settings`, ways of throwing one
 * strike, thrown from the same `throws` starts, half of them standing and half walked up from farther (`GAPS`), and each set against the
 * first, throw by throw. With `foe` "struck", at the drill's own Warrior; with "none", in the air: the drill's Warrior stands where the
 * mind reads him, and nothing meets him (`SegmentBody.setPassable`), so what is read is the body's motion alone.
 *
 *   node research/skills/strikes/throws.mjs '<JSON: { body, loadout, skill, foe, throws, seed, settings, out }>'
 *
 * `settings`: `{ name, variation?, tuning? }`, the strike's own variation unless one is named, `tuning` set over its record. `out` is what
 * the files it writes are called: `<out>.json`, every throw with what it read, and for each setting's first standing and first
 * walking throw a trace of it and two strips, `<out>-<setting>-<standing|walking>-<side|front>.png`, seen from the side of the hand
 * that strikes and from ahead.
 *
 * Where a throw's life came from is told by what met it (`by`), and beside it what the hand's own touches took.
 */
import { writeFileSync } from "node:fs";
import { isMainThread, parentPort } from "node:worker_threads";
import { defaultLanes, simulationWorker } from "../../../scripts/lanes.mjs";
import { lifeTaken } from "../../../src/combat/blows.ts";
import { rigidPoints } from "../../../src/core/bodies/build/rigid.ts";
import { carriedAt } from "../../../src/core/bodies/spec/body.ts";
import { headingOf, motionAtToRef, pointOfToRef } from "../../../src/core/bodies/read-motion.ts";
import { Vector3 } from "../../../src/core/math/vector.ts";
import { draws } from "../../../src/evaluation/stats.ts";
import { cellOf, drillTrials, playTrial, subjectOf, withTuning } from "../../drill-trials.mjs";
import { bodyShape, drawBodies, stripPng } from "../../look-image.mjs";
import { workerJobs } from "../../worker-jobs.mjs";

/** How far off the foe a throw starts, m, still and walked up to, and how far across, by the drill's own rungs. */
const GAPS = Object.freeze({ standing: [0.6, 1.3], walking: [1.6, 3] });
const ACROSS = Object.freeze([0, 0.2]);
/** How often a strip's frames are drawn, s; the most it has; how long it shows before the action and after it, s. */
const EVERY = 0.05, PANELS = 16, BEFORE = 0.05, AFTER = 0.3;
const degrees = (radians) => radians * 180 / Math.PI;
const round = (value, digits = 3) => value === null || !Number.isFinite(value) ? null : +value.toFixed(digits);

/** The starts: `count` drawn from `seed`, standing and walking by turns. */
function startsOf(count, seed) {
  const next = draws(seed), within = ([low, high]) => round(low + next() * (high - low));
  return Array.from({ length: count }, (_, k) => {
    const from = k % 2 === 0 ? "standing" : "walking";
    return { from, gap: within(GAPS[from]), across: within(ACROSS) };
  });
}

/** One throw of `setting` from `start`: the drill's trial there, and its subject's value so set. */
function trialOf({ body, loadout, skill }, { variation = null, tuning }, start) {
  const trials = drillTrials(cellOf({ body, skill, loadout }), "cell", variation);
  const like = trials.find(({ condition }) => condition.start === (start.from === "walking" ? "walking" : undefined));
  if (!like) throw new Error(`${skill}'s drill has no trial ${start.from}`);
  const trial = { ...like, condition: { ...like.condition, gap: start.gap, across: start.across } };
  const { value } = subjectOf(trial);
  return { trial, value: tuning ? withTuning(value, tuning) : value };
}

/**
 * What a body's step shows of a carried strike: which way its pelvis and chest face over the ground, its trunk's lean, how high the
 * hand is over its shoulder, where the blade's middle is from the shoulder in the way the pelvis faced at first, and how fast the blade's middle goes and how far its
 * leading edge is from the way it goes, across the blade.
 */
function reader(built, hand) {
  const { segments, spec } = built, at = (name) => segments.get(name);
  const holding = at(`hand.${hand}`), arm = at(`upperArm.${hand}`), chest = at("upperTrunk"), pelvis = at("lowerTrunk");
  const points = rigidPoints(spec, holding.spec), named = (name) => {
    const point = points.get(name);
    if (!point) throw new Error(`what ${holding.spec.name} holds has no ${name}`);
    return point.value;
  };
  const edges = [named("edge.right"), named("edge.left")], blade = [named("bladeBase"), named("tip")], knuckles = named("strike");
  const place = (segment, point) => pointOfToRef(segment, point, new Vector3());
  let faced = null;
  return () => {
    const [right, left] = edges.map((point) => place(holding, point)), [base, tip] = blade.map((point) => place(holding, point));
    const middle = right.add(left).scaleInPlace(0.5), along = tip.subtract(base).normalize(), facing = right.subtract(left).normalize();
    const linear = new Vector3(), spin = new Vector3();
    motionAtToRef(holding, middle, linear, spin);
    const across = linear.subtract(along.scale(Vector3.Dot(linear, along))), speed = across.length();
    const shoulder = place(arm, arm.spec.proximal.value), fist = place(holding, knuckles);
    const top = place(chest, chest.spec.proximal.value), foot = place(pelvis, pelvis.spec.distal.value), trunk = top.subtract(foot).normalize();
    faced ??= headingOf(pelvis);
    const off = (point) => { const d = point.subtract(shoulder); return [d.x * Math.cos(faced) - d.z * Math.sin(faced), d.y, d.x * Math.sin(faced) + d.z * Math.cos(faced)]; };
    return { pelvis: headingOf(pelvis), chest: headingOf(chest), lean: degrees(Math.acos(Math.min(1, trunk.y))), over: fist.y - shoulder.y,
      fist: off(fist), tip: off(tip), speed, edge: speed > 0 ? degrees(Math.acos(Math.min(1, Math.abs(Vector3.Dot(across, facing)) / speed))) : 0 };
  };
}

/** How far an edge `hand` holds may face from what it meets and still cut, degrees (`pointsInto`). */
const coneOf = (spec, hand) => degrees(Math.acos(carriedAt(spec, `hand.${hand}`).item.contacts.find(({ surface }) => surface.directed?.mechanism === "edge").surface.directed.alignment.value));

/** The steps of `rows` from `from` to `to`, s. */
const between = (rows, from, to) => rows.filter(({ time }) => time >= from - 1e-9 && time <= to + 1e-9);
const nearest = (rows, time) => rows.reduce((best, row) => Math.abs(row.time - time) < Math.abs(best.time - time) ? row : best);

/** What the swing of a throw was, from its steps: null where its action never swung. */
function motionOf(rows, { began, committed, released, ended }) {
  const done = released ?? ended;
  if (began === null || committed === null || done === null) return null;
  const wind = between(rows, began, committed), cut = between(rows, committed, done);
  if (!wind.length || cut.length < 4) return null;
  const quarter = (done - committed) / 4, half = between(cut, committed + quarter, done - quarter);
  const first = wind[0], wound = nearest(rows, committed), last = cut.at(-1);
  const turned = (part) => ({ back: wound[part] - first[part], through: wound[part] - Math.min(...cut.map((row) => row[part])), end: wound[part] - last[part] });
  return { wind: committed - began, cut: done - committed, chest: turned("chest"), pelvis: turned("pelvis"), over: Math.max(...wind.map((row) => row.over)), overAtCut: wound.over,
    fistWound: wound.fist, tipWound: wound.tip, fistEnd: last.fist, tipEnd: last.tip, fastest: Math.max(...cut.map((row) => row.speed)), speed: half.reduce((sum, row) => sum + row.speed, 0) / half.length,
    offMost: Math.max(...half.map((row) => row.edge)), offMean: half.reduce((sum, row) => sum + row.edge, 0) / half.length, lean: Math.max(...cut.map((row) => row.lean)) };
}

/** What the hand's throw did to the foe, by what met it: each of its item's touches, and its life. */
function bladeOf(duel, hand, { began, ended }) {
  const by = {}, met = [];
  let life = 0, other = 0;
  for (const blow of duel.blows) {
    if (began === null || blow.time < began || (ended !== null && blow.time > ended)) continue;
    const mine = blow.sides.find((side) => side.fighter === duel.duelists.left.body.id), his = blow.sides.find((side) => side.fighter === duel.duelists.right.body.id);
    if (!mine || !his) continue;
    const took = lifeTaken(his);
    if (mine.segment !== `hand.${hand}` || mine.item === null) { other += took; continue; }
    const how = mine.region?.startsWith("edge") ? his.mechanism ?? "edge, blunt" : his.mechanism ?? mine.region ?? "grip";
    life += took;
    by[how] = (by[how] ?? 0) + took;
    met.push({ time: round(blow.time), on: his.segment, item: his.item, by: mine.region ?? "grip", how, closing: round(blow.closing ?? null, 2), energy: round(blow.energy ?? null, 1), life: round(took) });
  }
  return { life, other, by, met };
}

/** One job: a throw played, `show` of it kept as a trace and frames where asked. */
async function play({ asked, setting, start, show }) {
  const { trial, value } = trialOf(asked, setting, start), hand = trial.condition.hand, rows = [], frames = [];
  let read = null, shapes = null, nextAt = 0, duel = null, cone = null;
  const played = await playTrial(trial, value, {
    prepare(built) {
      duel = built.duel;
      cone = coneOf(duel.duelists.left.built.spec, hand);
      if (asked.foe === "none") for (const segment of duel.duelists.right.built.segments.values()) segment.body.setPassable();
    },
    watch(built) {
      const me = built.duel.duelists.left, time = built.world.time;
      read ??= reader(me.built, hand);
      rows.push({ time, ...read(), ...(show ? { angles: { ...me.body.commanded.view.angles } } : {}) });
      if (!show || time < nextAt) return;
      nextAt = time + EVERY;
      const cast = asked.foe === "none" ? [me] : [me, built.duel.duelists.right], { x, z } = me.body.commanded.view.balance.centre;
      shapes ??= cast.map((one, k) => ({ built: one.built, shape: bodyShape(one.built.spec), colour: k === 0 ? [60, 110, 210] : [205, 70, 60] }));
      // He faces +x with his right toward -z: seen from there he goes to the left, and from ahead his right is on the left.
      const side = hand === "right" ? -1 : 1;
      frames.push({ time, side: drawBodies(shapes, { origin: [x, z], heading: [side, 0] }), front: drawBodies(shapes, { origin: [x, z], heading: [0, -1] }) });
    },
  });
  const { reading } = played, times = { began: reading.began, committed: reading.committed, released: reading.released, ended: reading.ended };
  const motion = motionOf(rows, times), blade = bladeOf(duel, hand, times), swung = motion !== null;
  const span = times.began === null ? null : [times.began - BEFORE, (times.ended ?? rows.at(-1).time) + AFTER];
  const shown = show && span ? { trace: between(rows, ...span), frames: between(frames, ...span) } : null;
  return { start, cone, outcome: played.outcome, reason: reading.reason, times, thrown: times.began !== null, swung, motion, life: blade.life, other: blade.other, by: blade.by, met: blade.met,
    fell: reading.down, felled: reading.felled === true, taken: reading.taken, recovers: reading.recovers, shown };
}

const mean = (values) => values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
/** The mean of `values` with its 95 in 100 error, as text. */
function within(values, digits = 2) {
  if (!values.length) return "none";
  const middle = mean(values), error = values.length > 1 ? 1.96 * Math.sqrt(values.reduce((sum, value) => sum + (value - middle) ** 2, 0) / (values.length - 1) / values.length) : NaN;
  return `${middle.toFixed(digits)} ± ${error.toFixed(digits)}`;
}

/** What is said of a setting's throws `each`, beside the `base`'s from the same starts. */
function say(name, each, base) {
  const { cone } = each[0];
  const swung = each.filter((one) => one.swung), of = (pick) => within(swung.map(({ motion }) => pick(motion)));
  const count = (pick) => `${each.filter(pick).length} of ${each.length}`;
  const lines = [`\n${name}: thrown ${count((one) => one.thrown)}, swung ${swung.length}, fell ${count((one) => one.fell)}`];
  if (swung.length) {
    const at = (pick) => [0, 1, 2].map((k) => mean(swung.map(({ motion }) => pick(motion)[k])).toFixed(2)).join(", ");
    lines.push(`  wind ${of((m) => m.wind)} s, cut ${of((m) => m.cut)} s`,
      `  chest over the ground, rad: wound back ${of((m) => m.chest.back)}, then turned ${of((m) => m.chest.through)} at the most and ${of((m) => m.chest.end)} by its end`,
      `  hips over the ground, rad: wound back ${of((m) => m.pelvis.back)}, then turned ${of((m) => m.pelvis.through)} at the most and ${of((m) => m.pelvis.end)} by its end`,
      `  hand over the shoulder, m: ${of((m) => m.over)} at its highest in the wind (over it in ${swung.filter(({ motion }) => motion.over > 0).length} of ${swung.length}), ${of((m) => m.overAtCut)} as the cut begins`,
      `  from the shoulder (right, up, ahead), m: hand ${at((m) => m.fistWound)} wound and ${at((m) => m.fistEnd)} at the end; tip ${at((m) => m.tipWound)} wound and ${at((m) => m.tipEnd)} at the end`,
      `  blade's middle, m/s: ${of((m) => m.fastest)} at its fastest, ${of((m) => m.speed)} over the middle half`,
      `  edge off the way it goes over the middle half, degrees: ${of((m) => m.offMean)}, ${of((m) => m.offMost)} at its worst; within ${cone.toFixed(0)} all through in ${swung.filter(({ motion }) => motion.offMost <= cone).length} of ${swung.length}`,
      `  trunk's lean at its most in the cut, degrees: ${of((m) => m.lean)}`);
  }
  const sum = (pick) => each.reduce((total, one) => total + pick(one), 0), hows = [...new Set(each.flatMap((one) => Object.keys(one.by)))];
  lines.push(`  life a throw, hp: blade ${within(each.map((one) => one.life))}, his other touches ${within(each.map((one) => one.other))}; foe felled ${count((one) => one.felled)}; own life lost ${within(each.map((one) => one.taken))}`,
    `  the blade's touches: ${hows.map((how) => `${how} in ${each.filter((one) => how in one.by).length} throws, ${(sum((one) => one.by[how] ?? 0) / each.length).toFixed(2)} hp a throw`).join("; ") || "none"}`,
    `  first met: ${Object.entries(Object.groupBy(each.filter((one) => one.met.length), (one) => `${one.met[0].on}${one.met[0].item ? ` (${one.met[0].item})` : ""} by ${one.met[0].how}`)).sort((a, b) => b[1].length - a[1].length).map(([on, them]) => `${on} ${them.length}`).join(", ") || "nothing"}`);
  if (base !== each) {
    const less = (pick) => within(each.map((one, k) => pick(one) - pick(base[k])), 3);
    lines.push(`  beside the first, throw by throw: blade's life ${less((one) => one.life)}, falls ${less((one) => +one.fell)}, foe felled ${less((one) => +one.felled)}, own life lost ${less((one) => one.taken)}`);
  }
  for (const from of Object.keys(GAPS)) {
    const these = each.filter((one) => one.start.from === from);
    lines.push(`  ${from}: thrown ${these.filter((one) => one.thrown).length} of ${these.length}, blade ${within(these.map((one) => one.life))} hp, fell ${these.filter((one) => one.fell).length}`);
  }
  return lines.join("\n");
}

/** How far each freedom was from where the cut wants it, at the wind's end and at the cut's, in a shown throw. */
function lags({ start, times, shown }, { wind, end }) {
  if (times.committed === null) return `  ${start.from}, first: it never swung`;
  const at = (time, pose) => Object.entries(pose).map(([channel, goal]) => `${channel} ${(nearest(shown.trace, time).angles[channel] ?? 0).toFixed(2)} for ${goal.toFixed(2)}`).join(", ");
  return `  ${start.from}, first, as the wind ended: ${at(times.committed, wind)}\n  ${start.from}, first, as the cut ended: ${at(times.released ?? times.ended, end)}`;
}

if (isMainThread) {
  const asked = JSON.parse(process.argv[2]), starts = startsOf(asked.throws, asked.seed);
  const jobs = asked.settings.flatMap((setting) => starts.map((start, k) => ({ asked, setting, start, show: k < 2 })));
  const played = await workerJobs(jobs, { lanes: Math.min(defaultLanes(), jobs.length), create: (signal) => simulationWorker(new URL(import.meta.url), { signal }), message: (job) => job });
  const sets = asked.settings.map((setting, k) => ({ setting, each: played.slice(k * starts.length, (k + 1) * starts.length) }));
  for (const { setting, each } of sets) {
    console.log(say(setting.name, each, sets[0].each));
    for (const one of each.slice(0, 2)) {
      if (!one.shown) { console.log(`  ${one.start.from}, first: not thrown (${one.reason})`); continue; }
      if (setting.tuning?.wind) console.log(lags(one, setting.tuning));
      const { frames } = one.shown, keep = frames.length <= PANELS ? frames : Array.from({ length: PANELS }, (_, i) => frames[Math.round(i * (frames.length - 1) / (PANELS - 1))]);
      for (const way of ["side", "front"]) {
        const file = `${asked.out}-${setting.name}-${one.start.from}-${way}.png`;
        writeFileSync(file, stripPng(keep.map((frame) => frame[way])));
        console.log(`  ${file}: ${keep.map(({ time }) => (time - one.times.began).toFixed(2)).join(" ")} s from its start`);
      }
    }
  }
  writeFileSync(`${asked.out}.json`, JSON.stringify({ asked, starts, sets: sets.map(({ setting, each }) => ({ setting, each: each.map(({ shown, ...one }) => ({ ...one, trace: shown?.trace ?? null })) })) }));
  console.log(`\neach throw: ${asked.out}.json`);
} else {
  parentPort.on("message", async (job) => {
    try { parentPort.postMessage({ result: await play(job) }); } catch (error) { parentPort.postMessage({ error: String(error?.stack ?? error) }); }
  });
}
