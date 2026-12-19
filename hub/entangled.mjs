/** Diagnostic only. Play a recorded start or a paired shove to real contact,
 * then fork that same save with each ascent alone. The opponent stays live. */
import "../tests/harness/preload-data.mjs";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { isMainThread, parentPort } from "node:worker_threads";
import { BOUT_ENGINE } from "../research/bout.mjs";
import { workerJobs } from "../research/worker-jobs.mjs";
import { defaultLanes, simulationWorker } from "../scripts/lanes.mjs";
import { buildBout } from "../src/app/node/evaluation.ts";
import { uprightness } from "../src/control/ground.ts";
import { otherSide, SIDES } from "../src/core/bodies/bilateral.ts";
import { EMPTY_LOADOUT } from "../src/core/bodies/items/carried.ts";
import { characterSkills, NO_VARIATION } from "../src/core/bodies/models.ts";
import { withVariations } from "../src/core/bodies/spec/body.ts";
import { FALL_CAP } from "../src/evaluation/fall.ts";
import { shoveOnCue } from "../src/game/arena/shove.ts";
import { standCheck, targetImpulse } from "../src/game/lab/ground-mode.ts";
import { STAND_ORDERS } from "../src/minds/orders.ts";
import { builtBout } from "./bout.mjs";
import { traceFall } from "./rise-trace.mjs";

// A body's low targets identify its legs. Include the rest of those limbs too.
function parts({ spec, segments }, legs) {
  if (!legs) return [...segments];
  const names = new Set(spec.marks.legs);
  for (const limb of spec.wounds.limbs) if (limb.segments.some(name => names.has(name)))
    for (const name of limb.segments) names.add(name);
  return [...segments].filter(([name]) => names.has(name));
}

function contacts(world, one, other, legs = false) {
  const mine = parts(one.built, legs);
  const foe = new Map(parts(other.built, legs).map(([name, part]) => [part.body, name]));
  const wanted = body => foe.has(body);
  return () => {
    const touches = [];
    for (const [name, part] of mine) for (const c of world.physics.contactsOf(part.body, wanted))
      if (c.impulse > 0) touches.push([name, foe.get(c.other), +c.impulse.toPrecision(4)]);
    return touches;
  };
}

// Sweep both fighters' legs inward. Divide one target shove by the mass
// of the segments receiving it, so each gets the same change of speed.
function pushTogether({ world, duel }, legs) {
  for (const side of SIDES) {
    const { built } = duel.duelists[side], pushed = parts(built, legs);
    const mass = pushed.reduce((sum, [, part]) => sum + part.rigid.mass, 0);
    const speed = targetImpulse(built) / mass * (legs ? 1 : 2);
    if (legs) {
      const shove = { side, segment: built.spec.marks.middle[0], impulse: targetImpulse(built),
        degrees: side === "left" ? -90 : 90, at: duel.clock };
      shoveOnCue(world, built, shove, { at: null }, () => duel.clock);
    }
    for (const [segment, part] of pushed) {
      const shove = { side, segment, impulse: speed * part.rigid.mass, degrees: side === "left" ? 90 : -90, at: duel.clock };
      shoveOnCue(world, built, shove, { at: null }, () => duel.clock);
    }
  }
}

async function pairedShove({ fighter, opponent, shove, hz }, before) {
  const across = [0, 0.1, -0.1, 0.2][shove - 1], gap = 0.9;
  const bout = await buildBout({ left: fighter, right: opponent, gap, start: { right: { at: [gap / 2, across] } },
    loadouts: { left: EMPTY_LOADOUT, right: EMPTY_LOADOUT }, skills: { left: characterSkills(fighter, before.variations) },
    steadiness: { left: 0, right: 0 }, ends: [], recoverySeconds: null }, { engine: BOUT_ENGINE, hz });
  for (const side of SIDES) bout.duel.order(side, STAND_ORDERS);
  pushTogether(bout, true);
  return bout;
}

async function findContact(source, side, before) {
  const { fighter, opponent, gap, left, legs, after, shove } = source;
  const bout = shove ? await pairedShove(source, before) : await builtBout(left ? fighter : opponent, left ? opponent : fighter, gap);
  const { world, duel, dispose } = bout;
  try {
    const one = duel.duelists[side], other = duel.duelists[otherSide(side)];
    const a = uprightness(one.built), b = uprightness(other.built), read = contacts(world, one, other, legs);
    let slid = false;
    while (!duel.verdict && (!shove || duel.clock < 3)) {
      world.step();
      // Check the pose as saved, after the physics step that produced the contacts.
      if (duel.verdict || duel.clock < after || !a.fallen() || !b.fallen()) continue;
      const touches = read();
      if (touches.length) return { save: duel.save(), at: duel.clock, touches };
      // If the sweep left a gap, slide both fallen bodies inward once. No
      // intervention carries over into either arm of the paired reading.
      if (shove && !slid) { pushTogether(bout, false); slid = true; }
    }
    return { unavailable: shove && !slid ? "The fighters never fell together" : "No matching contact with both down" };
  } finally { dispose(); }
}

async function rise(save, side, seat, trace, file) {
  const { recipe } = save;
  const skills = withVariations(recipe.skills[side], seat.variations).filter(s => !s.endsWith(`/${NO_VARIATION}`));
  const holds = name => name.startsWith(`${seat.way}/`);
  if (!skills.some(holds)) skills.push(...characterSkills(recipe[side], seat.variations).filter(holds));
  if (!skills.some(holds)) throw new Error(`The character lacks ${seat.way}`);
  const { world, duel, dispose } = await buildBout({ ...recipe, skills: { ...recipe.skills, [side]: skills },
    minds: { ...recipe.minds, [side]: seat.mind } }, { engine: BOUT_ENGINE, hz: trace.hz });
  try {
    const fresh = duel.load(save, [side]);
    if (fresh.length !== 1 || fresh[0] !== side) throw new Error("The opponent's memory changed");
    const one = duel.duelists[side], other = duel.duelists[otherSide(side)], start = world.time;
    const check = standCheck({ body: one.body, world, takenOver: () => true, inCommand: () => true }, FALL_CAP);
    const samples = traceFall(trace, file), read = contacts(world, one, other), touches = [];
    check.sample();
    while (!duel.verdict && !check.done() && world.time - start + 1e-9 < trace.seconds) {
      duel.order(side, check.orders());
      world.step();
      check.sample();
      const t = world.time - start;
      if (t + 1e-9 < touches.length * trace.every) continue;
      samples.take(one, other, t);
      touches.push(read());
    }
    const status = check.done() ? check.state.stage : duel.verdict ? "bout ended" : "truncated";
    const result = samples.read();
    result.rows.forEach((row, i) => { row.touches = touches[i]; });
    return { way: seat.way, status, verified: check.state.verified, ...result };
  } finally { dispose(); }
}

async function compare({ source, trace, before, after }) {
  const side = source.left ? "left" : "right", found = await findContact(source, side, before);
  if (found.unavailable) return { summary: found };
  const { save, at, touches } = found;
  const prefix = source.shove ? `${source.shove}-` : "";
  const a = await rise(save, side, before, trace, prefix + "before.png");
  const b = await rise(save, side, after, trace, prefix + "after.png");
  const outcome = ({ way, status, verified }) => ({ way, status, verified });
  return { summary: { at, touches, before: outcome(a), after: outcome(b) }, before: a, after: b };
}

if (!isMainThread) {
  parentPort.on("message", async job => {
    try { parentPort.postMessage({ result: await compare(job) }); }
    catch (e) { parentPort.postMessage({ error: String(e?.stack ?? e) }); }
  });
} else if (import.meta.main) {
  const { body, variation, control, trace, source, hz = 120 } = JSON.parse(process.argv[2]);
  const { trialsOf } = await import("./rises.mjs");
  const [{ before, after }] = trialsOf({ body, variation, control, isolated: true });
  mkdirSync(trace.dir, { recursive: true });
  const starts = source.shoves?.map(shove => ({ ...source, shove, hz })) ?? [source];
  const plays = await workerJobs(starts.map(source => ({ source, trace: { ...trace, hz }, before, after })), {
    lanes: Math.min(starts.length, defaultLanes()), create: signal => simulationWorker(new URL(import.meta.url), { signal }),
  });
  const play = source.shoves ? { plays, summary: plays.map((p, i) => ({ shove: starts[i].shove, ...p.summary })) } : plays[0];
  writeFileSync(join(trace.dir, "trace.json"), JSON.stringify({ source, trace, hz, ...play }));
  console.log(JSON.stringify({ trace }));
}
