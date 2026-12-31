/**
 * A fixed sample of a matchup's decisions, before checking reach. Replay the same motion
 * whether predicted to connect or not. A comparison variation supplies its own readiness
 * on the same save, never its motion. Replay the Mind's own first picks separately,
 * allowing it to change course. A whole bout belongs to one split.
 */
import { register } from "node:module";
import { isMainThread, parentPort } from "node:worker_threads";
import { readFileSync } from "node:fs";
import { join, basename } from "node:path";
import { gunzipSync } from "node:zlib";
import { deserialize } from "node:v8";
import { createHash } from "node:crypto";
import { defaultLanes, simulationWorker } from "../../scripts/lanes.mjs";
import { workerJobs } from "../worker-jobs.mjs";
import { bankFor, gameCommit } from "../minds/record.mjs";

const digest = (key) => createHash("sha256").update(key).digest("hex");

/** A perception check only. Shift the first surface sideways by half a stroke. Keep all
 * other poses and velocities, then let that surface travel in or out by the contact time.
 * The actual replay always uses the original senses. Other surfaces may still intercept. */
function pairedOffers(observer, ask, { samples, hit }) {
  const start = samples[0].points[0];
  const end = samples.at(-1).points[0];
  const x = (end[2] - start[2]) / 2;
  const z = (start[0] - end[0]) / 2;
  const offer = (distance, speed) => {
    observer.project = foe => {
      const part = foe.segments.get(hit.segment);
      const position = part.position.clone();
      const velocity = part.velocity.clone();
      position.x += x * distance;
      position.z += z * distance;
      velocity.x += x * speed / hit.time;
      velocity.z += z * speed / hit.time;
      return { ...foe, segments: new Map(foe.segments).set(hit.segment, { ...part, position, velocity }) };
    };
    try { return ask().kind; }
    finally { delete observer.project; }
  };
  return { segment: hit.segment, offset: [x, 0, z], seconds: hit.time,
    away: offer(1, 0), entering: offer(1, -1), leaving: offer(0, 1) };
}

function summary(rows, prediction) {
  const counts = { hit: 0, empty: 0, missed: 0, clear: 0 };
  let captured = 0;
  let missed = 0;
  for (const row of rows) {
    if (row[prediction]) {
      counts[row.damage > 0 ? "hit" : "empty"]++;
      captured += row.damage;
    } else {
      counts[row.damage > 0 ? "missed" : "clear"]++;
      missed += row.damage;
    }
  }
  return { ...counts, captured, missedLife: missed, missedPerStart: rows.length ? missed / rows.length : null,
    share: captured + missed > 0 ? captured / (captured + missed) : null };
}

/** What taking an offer brought above the fighter's usual action over the same interval.
 * Starts of one bout can overlap. Estimate the error from independent bouts, keeping
 * the mean weighted by starts, including bouts in which the skill made no offer. */
function trade(rows, admit, outcome = "with") {
  let offers = 0, dealt = 0, taken = 0, ordinaryDealt = 0, ordinaryTaken = 0;
  const bouts = new Map();
  for (const row of rows) {
    const group = bouts.get(row.bout) ?? { n: 0, net: 0 };
    bouts.set(row.bout, group);
    if (!admit(row)) continue;
    const { [outcome]: swing, without: ordinary } = row.baseline;
    offers++;
    dealt += swing.dealt;
    taken += swing.taken;
    ordinaryDealt += ordinary.dealt;
    ordinaryTaken += ordinary.taken;
    group.n++;
    group.net += swing.dealt - swing.taken - ordinary.dealt + ordinary.taken;
  }
  const gain = dealt - taken - ordinaryDealt + ordinaryTaken;
  const mean = offers ? gain / offers : null;
  const n = bouts.size;
  const se = offers && n > 1 ? Math.sqrt(n / (n - 1) * [...bouts.values()].reduce((sum, group) =>
    sum + (group.net - group.n * mean) ** 2, 0)) / offers : null;
  return { offers, bouts: n, dealt, taken, ordinaryDealt, ordinaryTaken, gain, mean, se };
}

async function sample({ entrants, bank, variation, compare, limb, count, split }) {
  const folder = bankFor([entrants[0], entrants[1] ?? entrants[0]], bank);
  const states = readFileSync(join(folder, "bank.jsonl"), "utf8").trim().split("\n").filter(Boolean).map(line => JSON.parse(line));
  const selected = states.filter(state => {
    if (state.none) return false;
    const sides = state.key.split("/").slice(2).join("/").split(" v ");
    return sides[state.side === "left" ? 0 : 1] === entrants[0]
      && (state.index % 2 === 0 ? "develop" : "confirm") === split;
  }).map(state => ({ state, order: digest(state.file) })).sort((a, b) => a.order.localeCompare(b.order)).slice(0, count);
  if (!selected.length) throw new Error("no decisions in this split");
  console.log(JSON.stringify({ bank: basename(folder), game: gameCommit(), variation, compare, limb, split, starts: selected.length }));
  const results = await workerJobs(selected, {
    lanes: defaultLanes(),
    create: signal => simulationWorker(new URL(import.meta.url), { signal }),
    message: ({ state }, id) => ({ id, folder, state, variation, compare, limb }),
    result: ({ result }) => { console.log(JSON.stringify(result)); return result; },
  });
  const played = results.filter(r => r.damage !== null);
  // Show each drive apart from incidental wounds in other stages of the same commitment.
  const stages = new Set(played.flatMap(row => row.stages.filter(s => s.phase === "commit").map(s => s.stage)));
  const byStage = {};
  for (const stage of stages) {
    const rows = played.map(row => ({ ...row, damage: row.contacts.reduce((n, c) =>
      n + (c.phase === "commit" && c.stage === stage ? c.life : 0), 0) }));
    byStage[stage] = { strike: summary(rows, "ready"), ...(compare ? { comparison: summary(rows, "compared") } : {}) };
  }
  console.log(JSON.stringify({ starts: results.length, executed: played.length, strike: summary(played, "ready"),
    trade: trade(played, row => row.ready),
    picked: trade(played, row => row.picked, "free"),
    ...(compare ? { newlyOffered: trade(played, row => row.ready && !row.compared),
      newlyPicked: trade(played, row => row.picked && !row.compared, "free"),
      bothOffered: trade(played, row => row.ready && row.compared) } : {}),
    ...(compare ? { comparison: summary(played, "compared") } : {}), byStage }));
  if (!played.length) throw new Error("none of the requested strikes ran");
}

async function worker() {
  register("../option-fork-hook.mjs", import.meta.url);
  register("../minds/move-prior-hook.mjs", import.meta.url);
  register("./opportunity-hook.mjs", import.meta.url);
  const { rollout } = await import("../rollouts.mjs");
  const { GAP, STUB } = await import("../../src/evaluation/feet.ts");
  const { modelSpec } = await import("../../src/core/bodies/models.ts");
  const { withVariations } = await import("../../src/core/bodies/spec/body.ts");

  async function attempt({ folder, state, variation, compare, limb }) {
    const { side, from, file } = state;
    const save = deserialize(gunzipSync(readFileSync(join(folder, file))));
    const own = save.recipe.skills?.[side] ?? modelSpec(save.recipe[side]).skills;
    async function play(skill, observe) {
      const recipe = { ...save.recipe, skills: { ...save.recipe.skills, [side]: withVariations(own, [skill]) } };
      const name = skill.split("/")[0] + " " + limb;
      let original = null;
      let live = null;
      let began = null;
      let ended = null;
      let ending = null;
      let reason = null;
      let start = null;
      let foeDown = null;
      let fell = false;
      let fall = null;
      let firstTrace = null;
      const ground = [];
      const bearing = new Map();
      let forecast = null;
      let paired = null;
      let decisionMs = null;
      const stages = [];
      const path = [];
      globalThis.__attempt = {
        read(view, action, effector, ask) {
          if (view.senses.side !== side || action + " " + effector !== name || live) return ask();
          // Later sweeps may be prospective walks. Only the first describes this start.
          if (!original) this.sweep = (samples, hit) => { forecast ??= { samples, hit }; };
          const before = performance.now();
          const ready = ask();
          decisionMs ??= performance.now() - before;
          delete this.sweep;
          if (!original && forecast?.hit?.time > 0) paired = pairedOffers(this, ask, forecast);
          original ??= ready.kind;
          const foe = view.senses.others.find(foe => foe.side !== side);
          foeDown ??= foe?.down ?? null;
          const legs = view.legs;
          start ??= {
            centre: legs.centre.asArray(), velocity: legs.velocity.asArray(), facing: legs.facing, phase: legs.phase,
            feet: Object.fromEntries(Object.entries(legs.ends).map(([name, end]) =>
              [name, { at: end.middle.asArray(), touching: end.touching }])),
            foe: foe && { centre: foe.centre.asArray(), velocity: foe.velocity.asArray(), time: foe.time },
          };
          if (observe || (ready.kind !== "position" && ready.kind !== "beyond")) return ready;
          return { kind: "ready", window: ready.window };
        },
        start(view, item) {
          if (view.senses.side !== side || item.status.action + " " + item.status.effector !== name || live) return;
          live = item;
          began = view.time;
        },
        stage(item, time) {
          if (item !== live) return;
          const { phase, stage, aim } = item.status;
          const last = stages.at(-1);
          if (phase !== last?.phase || stage !== last?.stage) stages.push({ time, phase, stage, aim });
        },
        trace(view) {
          if (!live || view.senses.side !== side || ended !== null) return;
          firstTrace ??= view.time;
          const { stage } = live.status;
          const { centre, velocity, ends } = view.legs;
          const current = stages.at(-1);
          if (current && !current.centre) {
            current.centre = centre.asArray();
            current.velocity = velocity.asArray();
            current.feet = Object.fromEntries(Object.entries(ends).map(([name, end]) => [name, end.middle.asArray()]));
          }
          fell ||= view.down;
          if (view.down) fall ??= { time: view.time, stage };
          // Use the feet reading's contact gap and slide threshold. Keep contacts already
          // underway at admission separate from new landings, including the support foot.
          for (const [foot, end] of Object.entries(ends)) {
            const contact = bearing.get(foot);
            if (!end.touching) {
              if (contact && view.time - contact.last >= GAP) bearing.delete(foot);
              continue;
            }
            const { x, z } = end.middle;
            if (!contact) {
              const landed = { foot, time: view.time, last: view.time, stage, x, z, slid: 0,
                initial: view.time === firstTrace, stub: false };
              bearing.set(foot, landed);
              ground.push(landed);
            } else {
              contact.last = view.time;
              contact.slid = Math.max(contact.slid, Math.hypot(x - contact.x, z - contact.z));
              if (!contact.stub && contact.slid > STUB) {
                contact.stub = true;
                contact.stubStage = stage;
              }
            }
          }
          const point = view.effectors[limb]?.points.strike;
          if (point && live.status.phase === "commit") {
            const world = point.clone();
            point.applyRotationQuaternionToRef(view.root.rotation, world).addInPlace(view.root.position);
            path.push([view.time, world.x, world.y, world.z]);
          }
        },
        end(item, what, time) {
          if (item !== live) return;
          ended = time;
          ending = what.kind;
          reason = what.reason ?? null;
        },
      };
      const option = observe ? { side, offers: true } : { side, name, measure: { until: 3 } };
      const row = await rollout({ recipe, save, fresh: true, from, steps: 360, option, blows: !observe, impacts: !observe });
      if (row.at !== state.at) throw new Error(`fork moved from ${file}`);
      if (observe) return original;
      const wounds = row.blows.filter(([t, struck, , by]) => struck !== side && by === limb &&
        began !== null && t + from / 120 >= began && (ended === null || t + from / 120 <= ended));
      const contacts = wounds.map(([t, , on, , life]) => {
        const time = t + from / 120;
        const stage = stages.findLast(one => one.time < time);
        return { time, on, life, stage: stage?.stage, phase: stage?.phase };
      });
      const damage = began === null ? null : contacts.reduce((sum, c) => sum + (c.phase === "commit" ? c.life : 0), 0);
      const impacts = row.impacts.filter(hit => hit.sides.some(s => s.side === side && s.segment === limb));
      // Play the unchanged fighter for exactly as long, from the same state. Observe its first action.
      let baseline = null;
      // The selection records its first choice before the diagnostic forces one.
      // Count only a true offer, matching both Option and target at that decision.
      const picked = original === "ready" && row.chose?.taken === true && row.chose.key === row.chose.own;
      if (began !== null) {
        let first = null;
        globalThis.__attempt = {
          read: (view, action, effector, ask) => ask(),
          start(view, item) {
            if (view.senses.side === side) first ??= item.status.action + " " + item.status.effector;
          },
          stage() {}, trace() {}, end() {},
        };
        const base = await rollout({ recipe: save.recipe, save, fresh: true, from, steps: row.steps - from, blows: true });
        if (base.at !== state.at) throw new Error(`baseline moved from ${file}`);
        const life = r => r.blows.reduce((sum, [, struck, , , value]) => {
          sum[struck === side ? "taken" : "dealt"] += value;
          return sum;
        }, { dealt: 0, taken: 0 });
        baseline = { first, without: life(base), with: life(row) };
        if (picked) {
          const free = await rollout({ recipe, save, fresh: true, from, steps: row.steps - from, blows: true });
          if (free.at !== state.at) throw new Error(`free choice moved from ${file}`);
          baseline.free = life(free);
        }
      }
      const firstImpact = began === null ? null : row.impacts.find(hit => hit.time >= began && (ended === null || hit.time <= ended));
      return { file, bout: state.key, side, limb, original, ready: original === "ready", picked, foeDown, began, ended, ending, fell,
        fall, ground, firstImpact,
        start, reason, stages, path, contacts, damage, impacts, baseline, forecast, paired, decisionMs };
    }
    const other = compare ? await play(compare, true) : null;
    const result = await play(variation, false);
    return compare ? { ...result, comparison: other, compared: other === "ready" } : result;
  }

  parentPort.on("message", async job => {
    try { parentPort.postMessage({ id: job.id, result: await attempt(job) }); }
    catch (error) { parentPort.postMessage({ id: job.id, error: String(error.stack ?? error) }); }
    finally { delete globalThis.__attempt; }
  });
}

if (isMainThread) await sample(JSON.parse(process.argv[2]));
else await worker();
