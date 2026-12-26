/**
 * **Moments of the Crypt**: starts played with `moments: true` (`POST /tasks/rootbound`), each saved as it plays, and a save
 * kept from a little before each walk's step that lifts the foot which has just landed, and before a few ordinary ones. It is
 * no part of what a kept start goes by (`DRIVER`, `crypt-starts.mjs`): it plays the same start and reads more of it. The
 * moments a log kept are played again with `moments: <that log>`, by the same fighter or another, on the code as it stands.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { deserialize, serialize } from "node:v8";
import { gunzipSync, gzipSync } from "node:zlib";
import { game, seconds, swingSteps, WATCHED } from "./crypt-play.mjs";
import { NUDGE } from "./drills.mjs";
import { nudged } from "./nudged.mjs";

const { createDungeonRun, DEFAULT_ENGINE, loadEngine, referenceChamber } = game;

/** How often a run is saved, how long before a step's lift its moment begins, how soon after a landing a step is the next one,
 * how long after the lift a fall is counted to it, and from when on an ordinary step of a run is kept, s. */
const EVERY = .25, LEAD = 1.5, NEXT = .25, FELL = 2, ORDINARY = [20, 60, 100];

/** The run of start `seed` with the fighter given, not yet stepped. */
export async function enter({ seed, mind, skills, party }) {
  const run = createDungeonRun({ engine: await loadEngine(DEFAULT_ENGINE), layout: referenceChamber(seed), seed,
    ...mind && { mind: actor => actor.id === "hero" ? mind : null }, ...skills && { skills: actor => actor.id === "hero" ? skills : null }, ...party && { party } });
  if (run.refused) throw new Error(run.refused);
  return run;
}

/** Whether the balance's plan rests ahead of a body at rest, as `heldOff` (`src/control/balance/step.ts`) tests it, by its `HELD_OFF`. */
const heldBack = ({ plan: { at, velocity }, reading }) => Math.hypot(velocity.x, velocity.z) < .02 && Math.hypot(reading.velocity.x, reading.velocity.z) < .02
  && Math.hypot(at.x - reading.centre.x, at.z - reading.centre.z) > .04;

/**
 * **Whose turn it is to step, as the balance holds it** (`StepState.stride`), read after each step of the world: each shift of
 * the balance's own put `off` before its foot lifted, and each time a walk's turn was `forgot`, with when, the foot, every reason
 * that holds, the first the one to go by and none of them known where the list is empty, the walk asked and the one planned.
 */
function turns({ minded }) {
  const motor = () => minded.state.mind.layers.motor, kept = [];
  const read = () => {
    const { balance } = motor(), { step } = balance, { underway } = step, { swing } = underway;
    return { held: !swing?.transfer && !swing?.handover && heldBack(balance), phase: underway.phase, whose: underway.whose, foot: swing?.foot ?? null, stride: step.stride, striding: step.striding && [...step.striding] };
  };
  let was = read();
  return { kept, read(time) {
    const goal = motor().standing, now = read();
    // What the goal leaves the balance to do of itself (`stepsOfItself`).
    const asked = !goal ? "no goal" : goal.pose ? "a pose" : goal.swing ? "a swing asked" : goal.feet.length < 2 && "one foot asked";
    const recovers = (was.whose === "recovery" || now.whose === "recovery") && "a recovery";
    const turned = !!goal?.walk && !!was.striding && goal.walk[0] * was.striding[0] + goal.walk[1] * was.striding[1] <= 0;
    const said = { at: seconds(time), foot: was.foot, walk: goal?.walk ? [...goal.walk].map(seconds) : null, planned: was.striding?.map(seconds) ?? null };
    if (was.phase === "shift" && was.whose !== "asked" && !(now.foot === was.foot && now.phase !== "stand"))
      kept.push({ ...said, off: [asked, recovers, goal?.halt && "halted", turned && "turned", (was.held || now.held) && "held off"].filter(Boolean) });
    else if (was.stride !== null && now.stride === null)
      kept.push({ ...said, forgot: [asked, recovers, goal && !goal.walk && "no walk asked"].filter(Boolean) });
    was = now;
  } };
}

/** The hero's feet, read after each step of the world: his walks' steps as they lift, but in a kick, each with whether it is of
 * the foot that has `again` just landed; whose turn it was (`turns`); and when he went down. */
function feet(run) {
  const { fighter } = run.hero, walked = swingSteps(fighter.body.built), turn = turns(fighter), falls = [], all = { walk: 0, again: 0 };
  let down = fighter.body.down, seen = 0;
  return { falls, all, read() {
    const time = run.clock;
    turn.read(time);
    walked.read(fighter, time, run.world.dt);
    if (fighter.body.down && !down) falls.push(seconds(time));
    down = fighter.body.down;
    if (walked.steps.length === seen) return null;
    seen = walked.steps.length;
    const step = walked.steps.at(-1), last = walked.steps.at(-2);
    if (step.whose !== "walk" || fighter.minded.report.actions?.some(({ action }) => action === "low-kick")) return null;
    const ended = last ? last.at + last.ticks.length * run.world.dt : -Infinity, again = time - ended < NEXT && last.foot === step.foot;
    all.walk++;
    if (again) all.again++;
    return { lift: seconds(time), again, foot: step.foot, wide: step.from[0], first: last?.whose ?? null, gap: last ? seconds(time - ended) : null,
      doing: step.doing, turn: turn.kept.filter(({ at }) => at > ended - .3) };
  } };
}

/** Start `seed` played whole, the moments it came to kept in `folder`: of each, its file, when it was saved and the step's
 * lift, whether the foot that had just landed stepped `again`, how wide it began, what the turn went by, and when he fell. */
export async function moments({ folder, ...start }) {
  const run = await enter(start), moments = [], held = [], ordinary = [...ORDINARY];
  try {
    const his = feet(run);
    mkdirSync(folder, { recursive: true });
    while (run.status === "playing" && run.clock < WATCHED) {
      if (!held.length || run.clock - held.at(-1).at >= EVERY - 1e-9) {
        held.push({ at: run.clock, saved: run.save() });
        while (held[1]?.at < run.clock - LEAD) held.shift();
      }
      run.step();
      const step = his.read();
      if (!step || !step.again && !(step.lift >= ordinary[0])) continue;
      if (!step.again) ordinary.shift();
      const file = `${start.seed}-${step.lift}.moment`;
      writeFileSync(join(folder, file), gzipSync(serialize(held[0].saved)));
      moments.push({ file, from: seconds(held[0].at), ...step });
    }
    for (const moment of moments) moment.fell = his.falls.find(at => at > moment.lift && at <= moment.lift + FELL) ?? null;
    return { observations: [], result: { status: run.status, observed: seconds(run.clock), hero: run.hero.vitality, steps: his.all, down: his.falls, moments } };
  } finally { run.dispose(); }
}

/** The moments that log `log` in `folder` kept of the starts `seeds`, each to be played once as it was or, of more `draws`, nudged as many ways round. */
export const momentsIn = (folder, log, seeds, draws) => readFileSync(join(folder, `${log}.log`), "utf8").split("\n").filter(line => line.startsWith("{\"result\":")).flatMap(line => {
  const { result, seed } = JSON.parse(line);
  return (seeds.includes(seed) ? result.moments : []).flatMap(({ file, lift }) => Array.from({ length: draws }, (_, draw) => ({ seed, moment: `${log}/${file}`, lift, ...draws > 1 && { angle: seconds(2 * Math.PI * draw / draws) } })));
});

/** One moment played on from its save in `folder` to `FELL` s past its step's lift, nudged as it loads where it has an `angle`:
 * when he fell, his walks' steps and those of the foot that had just landed, and how far he went, m. */
export async function moment({ folder, moment, lift, angle, ...start }) {
  const run = await enter(start), { hero } = run;
  try {
    run.load(deserialize(gunzipSync(readFileSync(join(folder, moment)))));
    if (angle !== undefined) nudged(hero.fighter.body.built, { speed: NUDGE, angle });
    const his = feet(run), { x, z } = hero.feet(), steps = [];
    while (run.status === "playing" && run.clock < lift + FELL) {
      run.step();
      const step = his.read();
      if (step) steps.push(step);
    }
    const to = hero.feet();
    return { observations: [], result: { fell: his.falls[0] ?? null, steps: his.all, again: steps.filter(step => step.again), went: seconds(Math.hypot(to.x - x, to.z - z)) } };
  } finally { run.dispose(); }
}
