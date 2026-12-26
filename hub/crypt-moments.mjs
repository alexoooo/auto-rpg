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

/** How often a run is saved, how long before a step's lift its moment begins, how soon after a landing a step is the next one, how
 * long after the lift a fall is counted to it, for how long the walks asked are held, and from when on an ordinary step of a run is kept, s. */
const EVERY = .25, LEAD = 1.5, NEXT = .25, FELL = 2, ASKED = 2, ORDINARY = [20, 60, 100];

/** How far apart his feet are at the start of a step told as wide, m; how long he stands with a walk asked for it to be told, and
 * for his stand to be kept as a long one, s; and how long after that what followed is read, s. */
const WIDE = .35, STOOD = .5, LONG = .75, AFTER = 2;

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
 * that holds, the first the one to go by and none of them known where the list is empty, the walk asked and the one planned; of one
 * `turned`, the walks asked last along the one planned and next after it, each with when, whom he was at and what he was doing.
 * Each read returns the reasons that hold.
 */
function turns({ minded }) {
  const motor = () => minded.state.mind.layers.motor, kept = [], asks = [];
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
    const along = walk => walk[0] * was.striding[0] + walk[1] * was.striding[1] > 0;
    if (goal?.walk) asks.push([seconds(time), minded.report.engagement?.focus ?? null, minded.report.engagement?.phase ?? null, goal.walk.map(seconds)]);
    while (asks[0]?.[0] < time - ASKED) asks.shift();
    const turned = !!goal?.walk && !!was.striding && !along(goal.walk), last = turned ? asks.findLastIndex(([, , , walk]) => along(walk)) : -1;
    const reasons = [asked, recovers, goal?.halt && "halted", turned && "turned", (was.held || now.held) && "held off"].filter(Boolean);
    const said = { at: seconds(time), foot: was.foot, walk: goal?.walk ? [...goal.walk].map(seconds) : null, planned: was.striding?.map(seconds) ?? null };
    if (was.phase === "shift" && was.whose !== "asked" && !(now.foot === was.foot && now.phase !== "stand"))
      kept.push({ ...said, off: reasons, ...last >= 0 && { round: asks.slice(last, last + 2) } });
    else if (was.stride !== null && now.stride === null)
      kept.push({ ...said, forgot: [asked, recovers, goal && !goal.walk && "no walk asked"].filter(Boolean) });
    was = now;
    return reasons;
  } };
}

/**
 * **His long stands**: each time he was up on both feet with a walk asked for `LONG` s, with when it began, how it `ended`, and what the
 * balance had in hand over it, in turn: each shift, one begun again apart, and each time with none. Of a shift: the foot, what its lift
 * waits for (`by`), whose turn it was to step (`stride`), how long it `ran`, how far his weight, as it goes, was from the middle of the
 * foot to bear him as it was last read (`short`), and the reasons that held as it was put `off`.
 */
function stands({ minded }) {
  const kept = [];
  let since = null, had = [], last = null;
  return { kept, read(time, dt, ended, reasons) {
    const { step: { underway, stride }, reading } = minded.state.mind.layers.motor.balance, { swing } = underway;
    const same = last && (underway === last || underway.phase === "stand" && last.phase === "stand");
    if (!same && had.length && last.phase === "shift" && underway.phase !== "swing") had.at(-1).off = reasons;
    last = underway;
    if (ended) {
      if (since !== null && kept.at(-1)?.from === seconds(since)) kept.at(-1).ended = ended;
      since = null;
      had = [];
      return;
    }
    since ??= time;
    if (!same || !had.length) had.push({ at: seconds(time), phase: underway.phase, foot: underway.phase === "stand" ? null : swing.foot, whose: underway.whose, stride, ran: 0,
      by: underway.phase === "stand" ? null : swing.transfer ? "its time" : swing.handover ? "its handover" : "his weight" });
    const now = had.at(-1);
    now.ran = seconds(now.ran + dt);
    if (now.foot) {
      const { middle } = Object.entries(reading.ends).find(([name]) => name !== now.foot)[1], { centre, velocity } = reading, w = Math.sqrt(9.81 / (centre.y - middle.y));
      now.short = seconds(Math.hypot(centre.x + velocity.x / w - middle.x, centre.z + velocity.z / w - middle.z));
    }
    if (time - since >= LONG && kept.at(-1)?.from !== seconds(since)) kept.push({ from: seconds(since), ended: null, had });
  } };
}

/** The hero's feet, read after each step of the world: his walks' steps as they lift, but in a kick, each with whether it is of
 * the foot that has `again` just landed; whose turn it was (`turns`); when he went down; the longest he `stood`, s, up on both
 * feet with a walk asked; how far he went `along` the walks asked, m; and for how long he went `against` them, s; his `long` stands
 * (`stands`), and when he was `hurt`. */
function feet(run) {
  const { fighter } = run.hero, walked = swingSteps(fighter.body.built), turn = turns(fighter), long = stands(fighter), falls = [], hurt = [], all = { walk: 0, again: 0, stood: 0, along: 0, against: 0 };
  let down = fighter.body.down, seen = 0, since = run.clock, life = run.hero.vitality;
  return { falls, hurt, long: long.kept, all, read() {
    const time = run.clock, reasons = turn.read(time);
    if (run.hero.vitality < life) hurt.push(seconds(time));
    life = run.hero.vitality;
    walked.read(fighter, time, run.world.dt);
    if (fighter.body.down && !down) falls.push(seconds(time));
    down = fighter.body.down;
    const { balance, standing } = fighter.minded.state.mind.layers.motor, { underway } = balance.step;
    const ended = down ? "down" : !standing?.walk ? "no walk asked" : underway.phase === "swing" && underway.lifted && "lifted";
    if (ended) since = time;
    long.read(time, run.world.dt, ended, reasons);
    const { velocity } = fighter.body.commanded.view.legs, [x, z] = !down && standing?.walk || [0, 0], asked = Math.hypot(x, z);
    if (asked > 0) {
      const went = (velocity.x * x + velocity.z * z) / asked * run.world.dt;
      all.along += went;
      if (went < 0) all.against += run.world.dt;
    }
    all.stood = Math.max(all.stood, seconds(time - since));
    if (walked.steps.length === seen) return null;
    seen = walked.steps.length;
    const step = walked.steps.at(-1), last = walked.steps.at(-2);
    if (step.whose !== "walk" || fighter.minded.report.actions?.some(({ action }) => action === "low-kick")) return null;
    const landed = last ? last.at + last.ticks.length * run.world.dt : -Infinity, again = time - landed < NEXT && last.foot === step.foot;
    all.walk++;
    if (again) all.again++;
    return { lift: seconds(time), again, foot: step.foot, wide: step.from[0], first: last?.whose ?? null, gap: last ? seconds(time - landed) : null,
      doing: step.doing, turn: turn.kept.filter(({ at }) => at > landed - .3) };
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
export function momentsIn(folder, log, seeds, draws) {
  const lines = readFileSync(join(folder, `${log}.log`), "utf8").split("\n"), answered = lines.find(line => line.startsWith("{\"kept\":"));
  // A start the set was answered from another log has its saves in that one's folder.
  const from = new Map((answered ? JSON.parse(answered).kept : []).map(({ seed, log }) => [seed, log.replace(/\.log$/, "")]));
  return lines.filter(line => line.startsWith("{\"result\":")).flatMap(line => {
    const { result, seed } = JSON.parse(line);
    return (seeds.includes(seed) ? result.moments : []).flatMap(({ file, lift, again, wide }) => Array.from({ length: draws }, (_, draw) => ({ seed, moment: `${from.get(seed) ?? log}/${file}`, lift, before: !again ? "ordinary" : wide < WIDE ? "narrow" : "wide", ...draws > 1 && { angle: seconds(2 * Math.PI * draw / draws) } })));
  });
}

/** What moments played on came to, by the step each was kept `before`: how many were played, how many came to a step of the foot that
 * had just landed, and to one from `WIDE`, how many fell, and in how many he stood `STOOD` s or more with a walk asked; and
 * how far on the mean he went along the walks asked, m, and for how long against them, s. */
export const readMoments = rows => ["wide", "narrow", "ordinary"].map(before => {
  const of = rows.filter(row => row.before === before), count = is => of.filter(is).length, mean = key => of.length ? seconds(of.reduce((sum, { steps }) => sum + steps[key], 0) / of.length) : null;
  return { before, played: of.length, again: count(row => row.steps.again), wide: count(row => row.again.some(({ wide }) => wide >= WIDE)), fell: count(row => row.fell !== null), stood: count(row => row.steps.stood >= STOOD), along: mean("along"), against: mean("against") };
});

/** One moment played on from its save in `folder` to `FELL` s past its step's lift, nudged as it loads where it has an `angle`:
 * when he fell, his walks' steps and those of the foot that had just landed, how far he went, m, when he was hurt, and his long
 * stands, each with whether he was `hurt` and whether he `fell` within `AFTER` s of its being long, played on for as long as that takes. */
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
    const to = hero.feet(), result = structuredClone({ fell: his.falls[0] ?? null, steps: his.all, again: steps.filter(step => step.again), went: seconds(Math.hypot(to.x - x, to.z - z)), hurt: his.hurt, long: his.long });
    const until = Math.max(...result.long.map(({ from }) => from + LONG + AFTER));
    while (run.status === "playing" && run.clock < until) {
      run.step();
      his.read();
    }
    for (const stand of result.long) {
      const after = times => times.some(at => at > stand.from + LONG && at <= stand.from + LONG + AFTER);
      Object.assign(stand, { hurt: after(his.hurt), fell: after(his.falls) });
    }
    return { observations: [], result };
  } finally { run.dispose(); }
}
