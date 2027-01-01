/**
 * **A carried strike's throws read one by one** (the hub's `POST /throws`, `hub/throws.mjs`): each of `settings`, ways of throwing one
 * strike, thrown from the same starts, half of them standing and half walking in (`GAPS`), and each set against the
 * first, throw by throw. A strike is thrown only where it says it is ready, so starts are drawn, the same for all, until every setting has `throws` throws
 * from starts the first threw from too, or `MOST` times as many starts are played: what is read of a setting is its throws, and beside them how often it threw. With `foe` "struck", at the drill's own Warrior, who stands; with "round" or "press", at one who goes round him or walks in on him (`DRILL_OPPONENTS`); with "none", in the air: the drill's Warrior stands where the
 * mind reads him, and nothing meets him (`SegmentBody.setPassable`), so what is read is the body's motion alone.
 *
 *   node research/skills/strikes/throws.mjs '<JSON: { body, loadout, skill, foe, throws, seed, settings, out }>'
 *
 * `settings`: `{ name, variation?, tuning?, rules? }`, his own variation unless another is named (`sword/over`), `tuning` set over its record. `out` is what
 * the files it writes are called: `<out>.json`, every throw with what it read, and for each setting's first standing and first
 * walking throw a trace of it and two strips, `<out>-<setting>-<standing|walking>-<side|front>.png`, seen from the side of the hand
 * that strikes and from ahead.
 *
 * Where a throw's life came from is told by what met it (`by`), and beside it what the hand's own touches took. Each of the blade's touches says
 * too how far off square to what it met its leading edge faced and went, as the step before left it (`faced`, `went`, degrees): one within
 * the cone that was read as anything but an edge was met by another of the blade's surfaces, the blade being in past its edge by the step it was seen.
 */
import { writeFileSync } from "node:fs";
import { isMainThread, parentPort } from "node:worker_threads";
import { defaultLanes, simulationWorker } from "../../../scripts/lanes.mjs";
import { lifeTaken } from "../../../src/combat/blows.ts";
import { rigidPoints } from "../../../src/core/bodies/build/rigid.ts";
import { carriedAt } from "../../../src/core/bodies/spec/body.ts";
import { headingOf, motionAtToRef, pointOfToRef } from "../../../src/core/bodies/read-motion.ts";
import { Vector3 } from "../../../src/core/math/vector.ts";
import { CONTEXT } from "../../../src/app/node/context.ts";
import { createDrillOpponents } from "../../../src/evaluation/drill-opponents.ts";
import { draws } from "../../../src/evaluation/stats.ts";
import { cellOf, drillTrials, playTrial, subjectOf, withTuning } from "../../drill-trials.mjs";
import { bodyShape, drawBodies, heldSweep, stripPng } from "../../look-image.mjs";
import { workerJobPool } from "../../worker-jobs.mjs";

/** How far off the foe a throw starts, m, still and walking in, and how far across, by the drill's own rungs; and how fast he walks in, m/s. */
const GAPS = Object.freeze({ standing: [0.6, 1.3], walking: [1.6, 3] });
const ACROSS = Object.freeze([0, 0.2]), WALKS = Object.freeze([0.6, 1.4]);
/** The most starts played, times the throws asked. */
const MOST = 8;
/** How often a strip's frames are drawn, s; the most it has; how long it shows before the action and after it, s. */
const EVERY = 0.05, PANELS = 16, BEFORE = 0.05, AFTER = 0.3;
/** How hard a touch is that is no graze, J. */
const HARD = 7;
const degrees = (radians) => radians * 180 / Math.PI;
const round = (value, digits = 3) => value === null || !Number.isFinite(value) ? null : +value.toFixed(digits);

/** The starts drawn from `seed`, standing and walking by turns: each call gives the next `count`. */
function starting(seed) {
  const next = draws(seed), within = ([low, high]) => round(low + next() * (high - low));
  let k = 0;
  return (count) => Array.from({ length: count }, () => {
    const from = k++ % 2 === 0 ? "standing" : "walking", gap = within(GAPS[from]), across = within(ACROSS), speed = within(WALKS);
    return { from, gap, across, ...(from === "walking" ? { speed } : {}) };
  });
}

/** What a throw's bout has in place of its drill's: the setting's `rules`, and the mind and the script of a `foe` who moves. */
function changedBy({ foe }, { rules }) {
  const moving = foe === "struck" || foe === "none" ? null : createDrillOpponents(CONTEXT).opponentOf(`drill-${foe}`);
  if (moving === undefined) throw new Error(`no drill opponent is called drill-${foe}`);
  return ({ minds, scripts }) => ({ ...(rules ? { rules } : {}),
    ...(moving ? { minds: { ...minds, right: moving.mind }, scripts: { ...scripts, right: moving.script } } : {}) });
}

/** One throw of `setting` from `start`: a still trial of the drill's there, walked in to where he starts walking, and its subject's value so set. */
function trialOf({ body, loadout, skill }, { variation = null, tuning }, start) {
  const like = drillTrials(cellOf({ body, skill, loadout }), "cell", variation).find(({ condition }) => condition.start === undefined);
  if (!like) throw new Error(`${skill}'s drill has no trial from a stand`);
  const approach = start.speed === undefined ? {} : { approach: { way: 0, speed: start.speed, seconds: round(start.gap / start.speed, 2) } };
  const trial = { ...like, condition: { ...like.condition, gap: start.gap, across: start.across, ...approach } };
  const own = subjectOf(trial).value, others = (own.variations ?? []).filter((one) => one.split("/")[0] !== variation?.split("/")[0]);
  const value = variation === null ? own : { ...own, variations: [...others, variation] };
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
      fist: off(fist), tip: off(tip), speed, leads: facing.scale(Vector3.Dot(across, facing) < 0 ? -1 : 1), goes: across, edge: speed > 0 ? degrees(Math.acos(Math.min(1, Math.abs(Vector3.Dot(across, facing)) / speed))) : 0 };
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

/** How far `way` points off the way `into`, degrees. */
const offOf = (way, into) => way.length() > 0 ? degrees(Math.acos(Math.max(-1, Math.min(1, Vector3.Dot(way, into) / way.length())))) : null;

/** What the hand's throw did to the foe, by what met it: each of its item's touches, its leading edge as `rows` had it a step before, and its life. */
function bladeOf(duel, hand, { began, ended }, rows) {
  const by = {}, met = [];
  let life = 0, other = 0;
  for (const blow of duel.blows) {
    if (began === null || blow.time < began || (ended !== null && blow.time > ended)) continue;
    const mine = blow.sides.find((side) => side.fighter === duel.duelists.left.id), his = blow.sides.find((side) => side.fighter === duel.duelists.right.id);
    if (!mine || !his) continue;
    const took = lifeTaken(his);
    if (mine.segment !== `hand.${hand}` || mine.item === null) { other += took; continue; }
    const how = mine.region?.startsWith("edge") ? his.mechanism ?? "edge, blunt" : his.mechanism ?? mine.region ?? "grip";
    life += took;
    by[how] = (by[how] ?? 0) + took;
    const before = rows.findLast(({ time }) => time < blow.time - 1e-9), into = new Vector3(...blow.normal).scaleInPlace(blow.sides[0] === mine ? 1 : -1);
    met.push({ time: round(blow.time), faced: round(before ? offOf(before.leads, into) : null, 0), went: round(before ? offOf(before.goes, into) : null, 0), on: his.segment, item: his.item, by: mine.region ?? "grip", how, closing: round(blow.closing ?? null, 2), energy: round(blow.energy ?? null, 1), life: round(took) });
  }
  return { life, other, by, met };
}

/** One job: a throw played, `show` of it kept as a trace and frames where asked. */
async function play({ asked, setting, start, show }) {
  const { trial, value } = trialOf(asked, setting, start), hand = trial.condition.hand, rows = [], frames = [];
  let read = null, shapes = null, sweep = null, nextAt = 0, duel = null, cone = null;
  const played = await playTrial(trial, value, {
    recipe: changedBy(asked, setting),
    prepare(built) {
      duel = built.duel;
      cone = coneOf(duel.duelists.left.built.spec, hand);
      if (asked.foe === "none") for (const segment of duel.duelists.right.built.segments.values()) segment.body.setPassable();
    },
    watch(built) {
      const me = built.duel.duelists.left, time = built.world.time;
      read ??= reader(me.built, hand);
      rows.push({ time, ...read(), ...(show ? { angles: { ...me.body.commanded.view.angles } } : {}) });
      if (!show) return;
      const cast = asked.foe === "none" ? [me] : [me, built.duel.duelists.right], { x, z } = me.body.commanded.view.balance.centre;
      shapes ??= cast.map((one, k) => ({ built: one.built, shape: bodyShape(one.built.spec), colour: k === 0 ? [60, 110, 210] : [205, 70, 60] }));
      (sweep ??= heldSweep(shapes)).step(time);
      if (time < nextAt) return;
      nextAt = time + EVERY;
      // He faces +x with his right toward -z: seen from there he goes to the left, and from ahead his right is on the left.
      const side = hand === "right" ? -1 : 1, swept = sweep.now();
      frames.push({ time, side: drawBodies(shapes, { origin: [x, z], heading: [side, 0], swept }), front: drawBodies(shapes, { origin: [x, z], heading: [0, -1], swept }) });
    },
  });
  const { reading } = played, times = { began: reading.began, committed: reading.committed, released: reading.released, ended: reading.ended };
  const motion = motionOf(rows, times), blade = bladeOf(duel, hand, times, rows), swung = motion !== null;
  const span = times.began === null ? null : [times.began - BEFORE, (times.ended ?? rows.at(-1).time) + AFTER];
  const shown = show && span ? { trace: between(rows, ...span), frames: between(frames, ...span) } : null;
  return { start, cone, outcome: played.outcome, reason: reading.reason, times, thrown: swung, going: reading.asked?.speed ?? null, motion, life: blade.life, other: blade.other, by: blade.by, met: blade.met,
    fell: reading.down, felled: reading.felled === true, taken: reading.taken, recovers: reading.recovers, shown };
}

const mean = (values) => values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
/** The mean of `values` with its 95 in 100 error, as text. */
function within(values, digits = 2) {
  if (!values.length) return "none";
  const middle = mean(values), error = values.length > 1 ? 1.96 * Math.sqrt(values.reduce((sum, value) => sum + (value - middle) ** 2, 0) / (values.length - 1) / values.length) : NaN;
  return `${middle.toFixed(digits)} ± ${error.toFixed(digits)}`;
}

/** The hard touches of `each` throw's blade that its edge faced within `cone`, and those it did not: how many were read as an edge's cut, and with how much. */
function squareness(each, cone) {
  const hard = each.flatMap(({ met }) => met.filter(({ energy, faced }) => energy >= HARD && faced !== null)), told = (of, name) => {
    const cut = of.filter(({ how }) => how === "edge"), sum = (these) => these.reduce((total, { energy }) => total + energy, 0).toFixed(0);
    return `${name} ${of.length}, ${sum(of)} J, read as a cut ${cut.length}, ${sum(cut)} J`;
  };
  return `${told(hard.filter(({ faced }) => faced <= cone), "square")}; ${told(hard.filter(({ faced }) => faced > cone), "not square")}`;
}

/** What is said of a setting's `plays`, beside the first's, `base`, from the same starts. */
function say(name, plays, base) {
  const each = plays.filter((one) => one.thrown), { cone } = plays[0], shares = Object.keys(GAPS).map((from) => {
    const these = plays.filter((one) => one.start.from === from);
    return `${from} from ${these.filter((one) => one.thrown).length} of ${these.length} starts`;
  });
  const lines = [`\n${name}: ${each.length} throws, ${shares.join(", ")}`];
  if (!each.length) return lines.join("\n");
  const of = (pick, digits) => within(each.map(({ motion }) => pick(motion)), digits), count = (pick, from = each) => `${from.filter(pick).length} of ${from.length}`;
  const at = (pick) => [0, 1, 2].map((k) => mean(each.map(({ motion }) => pick(motion)[k])).toFixed(2)).join(", ");
  lines.push(`  wind ${of((m) => m.wind)} s, cut ${of((m) => m.cut)} s; fell ${count((one) => one.fell)}`,
    `  chest over the ground, rad: wound back ${of((m) => m.chest.back)}, then turned ${of((m) => m.chest.through)} at the most and ${of((m) => m.chest.end)} by its end`,
    `  hips over the ground, rad: wound back ${of((m) => m.pelvis.back)}, then turned ${of((m) => m.pelvis.through)} at the most and ${of((m) => m.pelvis.end)} by its end`,
    `  hand over the shoulder, m: ${of((m) => m.over)} at its highest in the wind (over it in ${count(({ motion }) => motion.over > 0)}), ${of((m) => m.overAtCut)} as the cut begins`,
    `  from the shoulder (right, up, ahead), m: hand ${at((m) => m.fistWound)} wound and ${at((m) => m.fistEnd)} at the end; tip ${at((m) => m.tipWound)} wound and ${at((m) => m.tipEnd)} at the end`,
    `  blade's middle, m/s: ${of((m) => m.fastest)} at its fastest, ${of((m) => m.speed)} over the middle half`,
    `  edge off the way it goes over the middle half, degrees: ${of((m) => m.offMean, 1)}, ${of((m) => m.offMost, 1)} at its worst; within ${cone.toFixed(0)} all through in ${count(({ motion }) => motion.offMost <= cone)}`,
    `  trunk's lean at its most in the cut, degrees: ${of((m) => m.lean, 1)}`);
  const hows = [...new Set(each.flatMap((one) => Object.keys(one.by)))], met = Object.groupBy(each.filter((one) => one.met.length), ({ met: [on] }) => `${on.on}${on.item ? ` (${on.item})` : ""} by ${on.how}`);
  lines.push(`  life a throw, hp: blade ${within(each.map((one) => one.life))}, his other touches ${within(each.map((one) => one.other))}; foe felled ${count((one) => one.felled)}; own life lost ${within(each.map((one) => one.taken))}`,
    `  the blade's touches: ${hows.map((how) => `${how} in ${each.filter((one) => how in one.by).length} throws, ${(each.reduce((sum, one) => sum + (one.by[how] ?? 0), 0) / each.length).toFixed(2)} hp a throw`).join("; ") || "none"}`,
    `  hard touches (${HARD} J and over), by whether the leading edge faced what it met within ${cone.toFixed(0)}: ${squareness(each, cone)}`,
    `  first met: ${Object.entries(met).sort((a, b) => b[1].length - a[1].length).map(([on, them]) => `${on} ${them.length}`).join(", ") || "nothing"}`);
  for (const from of Object.keys(GAPS)) {
    const these = each.filter((one) => one.start.from === from);
    if (these.length) lines.push(`  ${from}: going ${within(these.map((one) => one.going))} m/s as it began, blade ${within(these.map((one) => one.life))} hp, fell ${count((one) => one.fell, these)}`);
  }
  if (base === plays) return lines.join("\n");
  const pairs = plays.map((one, k) => [one, base[k]]).filter((pair) => pair.every((one) => one.thrown)), more = (pick) => within(pairs.map(([one, first]) => pick(one) - pick(first)), 3);
  lines.push(pairs.length ? `  against the first, throw by throw, ${pairs.length} starts both threw from: blade's life ${more((one) => one.life)}, falls ${more((one) => +one.fell)}, foe felled ${more((one) => +one.felled)}, own life lost ${more((one) => one.taken)}` : "  no start both it and the first threw from",
    `  over every start, thrown or not: blade's life ${within(plays.map((one, k) => one.life - base[k].life), 3)}`);
  return lines.join("\n");
}

/** How far each freedom was from where the cut wants it, at the wind's end and at the cut's, in a shown throw. */
function lags({ start, times, shown }, { wind, end }) {
  const at = (time, pose) => Object.entries(pose).map(([channel, goal]) => `${channel} ${(nearest(shown.trace, time).angles[channel] ?? 0).toFixed(2)} for ${goal.toFixed(2)}`).join(", ");
  return `  ${start.from}, first, as the wind ended: ${at(times.committed, wind)}\n  ${start.from}, first, as the cut ended: ${at(times.released ?? times.ended, end)}`;
}

if (isMainThread) {
  const asked = JSON.parse(process.argv[2]), draw = starting(asked.seed), kinds = Object.keys(GAPS), starts = [], sets = asked.settings.map((setting) => ({ setting, each: [] }));
  /** Whether every setting has its throws, as many of each kind, from starts the first threw from. */
  const enough = () => kinds.every((from) => sets.every(({ each }) => each.filter((one, k) => one.start.from === from && one.thrown && sets[0].each[k].thrown).length >= asked.throws / kinds.length));
  const pool = workerJobPool({ lanes: defaultLanes(), create: (signal) => simulationWorker(new URL(import.meta.url), { signal }) });
  while (!enough() && starts.length < MOST * asked.throws) {
    const more = draw(Math.max(asked.throws, 2 * defaultLanes()));
    const played = await pool.run(asked.settings.flatMap((setting) => more.map((start) => ({ asked, setting, start }))));
    sets.forEach(({ each }, k) => each.push(...played.slice(k * more.length, (k + 1) * more.length)));
    starts.push(...more);
  }
  // The first throw of each kind that every setting made is shown, each setting's from that one start.
  const shown = kinds.map((from) => starts.findIndex((start, k) => start.from === from && sets.every(({ each }) => each[k].thrown))).filter((k) => k >= 0);
  for (const { setting, each } of sets) for (const k of shown) [each[k]] = await pool.run([{ asked, setting, start: starts[k], show: true }]);
  await pool.close();
  for (const { setting, each } of sets) {
    console.log(say(setting.name, each, sets[0].each));
    for (const one of shown.map((k) => each[k])) {
      if (setting.tuning?.wind) console.log(lags(one, setting.tuning));
      const { frames } = one.shown, keep = frames.length <= PANELS ? frames : Array.from({ length: PANELS }, (_, i) => frames[Math.round(i * (frames.length - 1) / (PANELS - 1))]);
      for (const way of ["side", "front"]) {
        const file = `${asked.out}-${setting.name}-${one.start.from}-${way}.png`;
        writeFileSync(file, stripPng(keep.map((frame) => frame[way])));
        console.log(`  ${file}: ${keep.map(({ time }) => (time - one.times.began).toFixed(2)).join(" ")} s from its start`);
      }
    }
  }
  writeFileSync(`${asked.out}.json`, JSON.stringify({ asked, sets: sets.map(({ setting, each }) => ({ setting, each: each.map(({ shown, ...one }) => ({ ...one, trace: shown?.trace ?? null })) })) }));
  console.log(`\neach throw: ${asked.out}.json`);
} else {
  parentPort.on("message", async (job) => {
    try { parentPort.postMessage({ result: await play(job) }); } catch (error) { parentPort.postMessage({ error: String(error?.stack ?? error) }); }
  });
}
