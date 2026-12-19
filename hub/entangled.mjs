/** Diagnostic only. Replay one recorded start to a real contact, then fork that
 * same save with each ascent alone. Keep the opposing fighter live throughout. */
import "../tests/harness/preload-data.mjs";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { isMainThread, parentPort } from "node:worker_threads";
import { BOUT_ENGINE } from "../research/bout.mjs";
import { workerJobs } from "../research/worker-jobs.mjs";
import { simulationWorker } from "../scripts/lanes.mjs";
import { buildBout } from "../src/app/node/evaluation.ts";
import { uprightness } from "../src/control/ground.ts";
import { otherSide } from "../src/core/bodies/bilateral.ts";
import { characterSkills, NO_VARIATION } from "../src/core/bodies/models.ts";
import { withVariations } from "../src/core/bodies/spec/body.ts";
import { FALL_CAP } from "../src/evaluation/fall.ts";
import { standCheck } from "../src/game/lab/ground-mode.ts";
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

async function findContact({ fighter, opponent, gap, left, legs, after }, side) {
  const { world, duel, dispose } = await builtBout(left ? fighter : opponent, left ? opponent : fighter, gap);
  try {
    const one = duel.duelists[side], other = duel.duelists[otherSide(side)];
    const a = uprightness(one.built), b = uprightness(other.built), read = contacts(world, one, other, legs);
    while (!duel.verdict) {
      world.step();
      // Check the pose as saved, after the physics step that produced the contacts.
      if (duel.verdict || duel.clock < after || !a.fallen() || !b.fallen()) continue;
      const touches = read();
      if (touches.length) return { save: duel.save(), at: duel.clock, touches };
    }
    return null;
  } finally { dispose(); }
}

async function rise(save, side, seat, trace, file) {
  const { recipe } = save;
  const skills = withVariations(recipe.skills[side], seat.variations).filter(s => !s.endsWith(`/${NO_VARIATION}`));
  const holds = name => name.startsWith(`${seat.way}/`);
  if (!skills.some(holds)) skills.push(...characterSkills(recipe[side], seat.variations).filter(holds));
  if (!skills.some(holds)) throw new Error(`The character lacks ${seat.way}`);
  const { world, duel, dispose } = await buildBout({ ...recipe, skills: { ...recipe.skills, [side]: skills },
    minds: { ...recipe.minds, [side]: seat.mind } }, { engine: BOUT_ENGINE });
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
  const side = source.left ? "left" : "right", found = await findContact(source, side);
  if (!found) return { summary: { unavailable: "No matching contact with both down" } };
  const { save, at, touches } = found;
  const a = await rise(save, side, before, trace, "before.png");
  const b = await rise(save, side, after, trace, "after.png");
  const outcome = ({ way, status, verified }) => ({ way, status, verified });
  return { summary: { at, touches, before: outcome(a), after: outcome(b) }, before: a, after: b };
}

if (!isMainThread) {
  parentPort.on("message", async job => {
    try { parentPort.postMessage({ result: await compare(job) }); }
    catch (e) { parentPort.postMessage({ error: String(e?.stack ?? e) }); }
  });
} else if (import.meta.main) {
  const { body, variation, control, trace, source } = JSON.parse(process.argv[2]);
  const { trialsOf } = await import("./rises.mjs");
  const [{ before, after }] = trialsOf({ body, variation, control, isolated: true });
  mkdirSync(trace.dir, { recursive: true });
  const [play] = await workerJobs([{ source, trace, before, after }], {
    lanes: 1, create: signal => simulationWorker(new URL(import.meta.url), { signal }),
  });
  writeFileSync(join(trace.dir, "trace.json"), JSON.stringify({ source, trace, ...play }));
  console.log(JSON.stringify({ trace }));
}
