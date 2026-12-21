/**
 * The hub's pressure task. Observe a fighter's delayed view at fixed intervals, even
 * between decisions. Only the outcome labels use the actual life timeline.
 */
import { isMainThread, parentPort } from "node:worker_threads";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { serialize, deserialize } from "node:v8";
import { OptionMind } from "../../src/minds/option/option-mind.ts";
import { gzipSync, gunzipSync } from "node:zlib";
import { MINDS } from "../../src/app/catalog.ts";
import { modelSpec } from "../../src/core/bodies/models.ts";
import { repository } from "../../hub/code.mjs";
import { defaultLanes, simulationWorker } from "../../scripts/lanes.mjs";
import { workerJobs } from "../worker-jobs.mjs";
import { measuredBody } from "../../src/skills/framework/profile/measured-body.ts";
import { foePhase, READINGS, threatReader } from "../../src/skills/perception/threat.ts";
import { contactReader } from "../../src/skills/perception/contact.ts";
import { MEASURED_PREDICTIONS } from "../../src/minds/option/predictions/part.ts";
import { lifeTaken } from "../../src/combat/blows.ts";
import { startVelocity } from "../../src/skills/framework/profile/numbers.ts";

/** How far ahead a touch is looked for, s: past any blow's flight, so where a reading stops being of use is read from the record. */
const AHEAD = 1;
const directory = ".cache/hub/pressure";
const horizons = [.5, 1.65, 3];
const fighter = entrant => {
  const [mind, body, loadout] = entrant.split("/");
  return { mind, body, loadout: loadout.split(","), skills: modelSpec(body).skills, attributes: {}, physique: {} };
};

/** A second reading of the same delayed pose, letting the threat reader see the feet as effectors too. */
function withFeet() {
  const specs = new WeakMap();
  const reader = threatReader();
  return (view, focus) => {
    const spec = focus.spec;
    if (!specs.has(spec)) specs.set(spec, { ...spec, ends: spec.ends?.filter(end => end.kind !== "foot") });
    const other = Object.create(focus, { spec: { value: specs.get(spec) } });
    return reader.blowOf({ head: view.head, legs: view.legs, senses: { ...view.senses, others: [other] } }, READINGS.predicted);
  };
}

/**
 * How a hand's strike stands this step: `[s, the chest's turn and the waist's, rad, the way that brings
 * its shoulder forward; from the shoulder and from the fist to the aim, m; the fist's speed to it, m/s]`.
 */
function handAt(now, { segments, angles, pointMotion }, hand, aim) {
  const side = hand.slice("hand.".length), sense = side === "left" ? 1 : -1, fist = pointMotion[hand]?.knuckles;
  const shoulder = segments[`upperArm.${side}`]?.position;
  if (!fist || !shoulder || !aim) return null;
  const far = at => Math.hypot(aim[0] - at.x, aim[1] - at.y, aim[2] - at.z), { position: at, velocity: v } = fist, d = far(at);
  const speed = d ? (v.x * (aim[0] - at.x) + v.y * (aim[1] - at.y) + v.z * (aim[2] - at.z)) / d : 0;
  return [now, sense * angles["thoracic rotation right"], sense * angles["lumbar rotation right"], far(shoulder), d, speed].map(one => +one.toFixed(3));
}

/**
 * What the foe does to the observer: each of its actions aimed at a body, `[id, action, limb,
 * [[from s, phase], ...], until s, how a hand's stood each step (`handAt`)]`, and each of its touches
 * that wounded the observer, `[s, struck, striking, share of its life]`.
 */
function foeWatch(duel, me, them) {
  const strikes = new Map(), wounds = [];
  let read = duel.blows.length;
  return {
    take() {
      const now = duel.clock;
      const view = them.body.commanded?.view;
      for (const { id, action, effector, target, phase, aim } of them.minded?.report?.actions ?? []) {
        if (target.kind !== "body") continue;
        const strike = strikes.get(id) ?? [id, action, effector, [], now, []];
        strikes.set(id, strike);
        if (strike[3].at(-1)?.[1] !== phase) strike[3].push([now, phase]);
        strike[4] = now;
        const stood = view && effector.startsWith("hand.") ? handAt(now, view, effector, aim) : null;
        if (stood) strike[5].push(stood);
      }
      for (; read < duel.blows.length; read++) {
        const { time, sides } = duel.blows[read], mine = sides.find(one => one.fighter === me.id);
        const life = mine ? lifeTaken(mine) / me.pool.total : 0;
        if (life > 0) wounds.push([time, mine.segment, sides.find(one => one !== mine)?.segment ?? null, life]);
      }
    },
    seen: () => ({ strikes: [...strikes.values()], wounds }),
  };
}

// Time only the observer's decisions, excluding the opponent, physics and logging.
function meter(me) {
  const choose = OptionMind.prototype.choose;
  let count = 0, micros = 0;
  OptionMind.prototype.choose = function(dt) {
    if (this.state !== me.minded.state.mind) return choose.call(this, dt);
    const start = process.threadCpuUsage();
    const answer = choose.call(this, dt);
    const used = process.threadCpuUsage(start);
    count++;
    micros += used.user + used.system;
    return answer;
  };
  return () => {
    OptionMind.prototype.choose = choose;
    return { decisions: count, decisionUs: count ? micros / count : null };
  };
}

async function play({ pair, gap, left, save, replay, final }) {
  const { builtBout } = await import("../../hub/bout.mjs");
  const [a, b] = pair.map(fighter);
  const { world, duel, dispose } = await builtBout(left ? a : b, left ? b : a, gap);
  try {
    const side = left ? "left" : "right", me = duel.duelists[side], them = duel.duelists[left ? "right" : "left"];
    if (replay && duel.load(deserialize(gunzipSync(readFileSync(replay)))).length) throw new Error("Incompatible moment");
    const finish = meter(me);
    const spec = me.built.spec, reader = threatReader(), all = withFeet(), touching = contactReader(spec);
    let contactMs = 0;
    const old = MEASURED_PREDICTIONS.make({ kind: "measured", pressure: "catalogue" }, spec).exchange;
    const config = MINDS[a.mind].config;
    const predictions = config.predictions ?? { kind: "measured" };
    const candidate = final && predictions.kind === "measured" ? MEASURED_PREDICTIONS.make(predictions, spec).exchange : null;
    let fallback = 0;
    const start = duel.clock;
    const rows = [], lives = [[start, me.pool.bar()]];
    const theirs = them.pool.bar();
    let moment = null;
    let next = start, down = false, falls = 0, lostDown = 0, lastContact = start, quiet = 0, contacts = duel.blows.length;
    const cpu = process.threadCpuUsage(), foe = foeWatch(duel, me, them);
    while (!duel.verdict && (!replay || duel.clock < start + 3)) {
      world.step();
      foe.take();
      const t = duel.clock, life = me.pool.bar(), view = me.body.commanded?.view;
      if (life !== lives.at(-1)[1]) {
        if (down) lostDown += lives.at(-1)[1] - life;
        lives.push([t, life]);
      }
      if (duel.blows.length > contacts) {
        contacts = duel.blows.length;
        quiet = Math.max(quiet, t - lastContact);
        lastContact = t;
      }
      if (view?.down && !down) falls++;
      down = !!view?.down;
      if (t < next || !view) continue;
      const focus = view.senses.others[0];
      if (!focus) continue;
      next += .1;
      const blow = reader.blowOf(view, READINGS.predicted), feet = all(view, focus), body = reader.blowOf(view, READINGS.body);
      const asked = performance.now(), contacts = touching(view, focus, AHEAD);
      contactMs += performance.now() - asked;
      const sight = { view, report: { ledger: me.minded.report?.ended ?? [], actions: me.minded.report?.actions ?? [] } };
      const seen = { spec, hz: 120, rate: 10, delay: me.body.commanded.delay, rules: duel.rules, sight, focus, blow };
      const own = view.legs.centre, delta = { x: focus.centre.x - own.x, z: focus.centre.z - own.z };
      const v = view.legs.velocity;
      const range = Math.hypot(delta.x, delta.z), velocity = startVelocity(delta, { x: v.x - focus.velocity.x, z: v.z - focus.velocity.z });
      if (!moment && save && t > 1 && range < 1.4) {
        writeFileSync(save, gzipSync(serialize(duel.save())), { flag: "wx" });
        moment = t;
      }
      const posture = view.ground?.position ?? (down ? "between" : "standing");
      if (candidate && !candidate.pressure(seen).reads.some(read => read.what === "fighting, in bouts")) fallback++;
      const pressure = old.pressure(seen);
      const before = horizons.map(seconds => down ? old.down(seen)(posture).rate * seconds
        : pressure.dealt({ range, apart: range }, { apart: range, velocity, seconds, from: 0 }));
      rows.push({ t, life, range, velocity, posture, phase: foePhase(focus, blow), feet: foePhase(focus, feet), body: foePhase(focus, body), before,
        contacts: contacts.map(({ part, onto, seconds, closing, kg }) => [part, onto, seconds, closing, kg]) });
    }
    const used = process.threadCpuUsage(cpu);
    const { winner, time, ending } = duel.verdict ?? { time: duel.clock, ending: "fork" };
    const result = { pair, gap, left, ...finish(), contactUs: 1000 * contactMs / rows.length, moment, start,
      fallback: candidate ? fallback / rows.length : null,
      seed: duel.recipe.seed ?? 0, time, ending, score: !winner ? .5 : winner === side ? 1 : 0,
      dealt: theirs - them.pool.bar(), taken: lives[0][1] - me.pool.bar(), falls, lostDown, quiet: Math.max(quiet, time - lastContact),
      ms: (used.user + used.system) / 1000 / (time - start) };
    return { result, striker: measuredBody(them.built.spec), struck: measuredBody(spec), rows, lives, ...foe.seen() };
  } finally { dispose(); }
}

if (!isMainThread) {
  await import("../../tests/harness/preload-data.mjs");
  parentPort.on("message", async job => {
    try { parentPort.postMessage({ result: await play(job) }); }
    catch (error) { parentPort.postMessage({ error: error.stack }); }
  });
} else {
  const asked = JSON.parse(process.argv[2]);
  mkdirSync(directory, { recursive: true });
  if (asked.records) {
    const { fit } = await import("./pressure-observed.mjs");
    await fit(directory, asked.records, horizons, asked.id);
  } else {
    const { pairs, gaps, id, replay, minds } = asked;
    const split = replay ? "fork" : asked.split;
    const repo = repository(process.cwd(), ["research/minds/pressure-run.mjs"]);
    const code = repo.worktreeKey(), commit = repo.head();
    console.log(JSON.stringify({ code, commit, ...asked }));
    const jobs = [];
    if (replay) {
      const record = JSON.parse(gunzipSync(readFileSync(directory + "/" + replay + ".json.gz")));
      if (record.split !== "test") throw new Error("Only development observations can be forked");
      record.bouts.forEach(({ result: { pair, gap, left, moment } }, i) => {
        if (moment == null) return;
        const path = directory + "/" + replay + "-" + i + ".moment";
        for (const mind of [pair[0].split("/")[0], ...minds]) jobs.push({
          pair: [mind + pair[0].slice(pair[0].indexOf("/")), pair[1]], gap, left, replay: path,
        });
      });
      if (!jobs.length) throw new Error("No moments in reach in this capture");
    } else for (const pair of pairs) for (const gap of gaps) for (const left of [true, false]) jobs.push({ pair, gap, left });
    if (split === "test") jobs.forEach((job, i) => { job.save = directory + "/" + id + "-" + i + ".moment"; });
    if (split === "final") jobs.forEach(job => { job.final = true; });
    const bouts = await workerJobs(jobs, { lanes: defaultLanes(), create: signal => simulationWorker(new URL(import.meta.url), { signal }),
      result: ({ result }) => { console.log(JSON.stringify(result.result)); return result; } });
    const allocations = {};
    if (split === "final") for (const entrant of new Set(pairs.map(pair => pair[0]))) {
      const { stepAllocation } = await import("../../tests/harness/garbage.mjs");
      const { mind, body, loadout } = fighter(entrant);
      if (loadout[0] === "empty") allocations[entrant] = await stepAllocation("mind", mind, body, loadout[1]);
    }
    writeFileSync(`${directory}/${id}.json.gz`, gzipSync(JSON.stringify({ code, commit, split, bouts, allocations })), { flag: "wx" });
    if (split === "final") console.log(JSON.stringify({ allocationKiB: allocations }));
    console.log(JSON.stringify({ id, bouts: bouts.length, samples: bouts.reduce((n, b) => n + b.rows.length, 0) }));
  }
}
