/**
 * **Moments of the Crypt**: starts played with `moments` (`POST /tasks/rootbound`), each saved as it plays, and a save kept from
 * a little before each moment of the kind asked: `steps`, each walk's step that lifts the foot which has just landed, and a few
 * ordinary ones; `kicks`, each time he sets out to a low kick at a foe that is down. It is no part of what a kept start goes by
 * (`DRIVER`, `crypt-starts.mjs`): it plays the same start and reads more of it. The moments a log kept are played again with
 * `moments: <that log>`, by the same fighter or another, on the code as it stands; kicks with each change beside without.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { deserialize, serialize } from "node:v8";
import { gunzipSync, gzipSync } from "node:zlib";
import { changed, game, kickWalks, seconds, swingSteps, walkToKick, WATCHED } from "./crypt-play.mjs";
import { NUDGE } from "./drills.mjs";
import { driving, fakes as faked } from "./fakes.mjs";
import { nudged } from "./nudged.mjs";

const { createDungeonRun, DEFAULT_ENGINE, loadEngine, referenceChamber } = game;

/** How often a run is saved, how long before a step's lift its moment begins, how soon after a landing a step is the next one, how
 * long after the lift a fall is counted to it, for how long the walks asked are held, and from when on an ordinary step of a run is kept, s. */
const EVERY = .25, LEAD = 1.5, NEXT = .25, FELL = 2, ASKED = 2, ORDINARY = [20, 60, 100];

/** How far apart his feet are at the start of a step told as wide, m; how long he stands with a walk asked for it to be told, and
 * for his stand to be kept as a long one, s; and how long after that what followed is read, s. */
const WIDE = .35, STOOD = .5, LONG = .75, AFTER = 2;

/** How long before he sets out to a kick a save is looked for that has no place beside the fallen foe picked yet, how far apart two
 * such moments of a start are at least, and for how long one is played on, s. */
const UNPICKED = 3, APART = 4, PLAYED = 8;

/** The run of start `seed` with the fighter given, not yet stepped, `onBlow` told each of its blows. */
export async function enter({ seed, mind, skills, party, onBlow }) {
  const run = createDungeonRun({ engine: await loadEngine(DEFAULT_ENGINE), layout: referenceChamber(seed), seed,
    ...mind && { mind: actor => actor.id === "hero" ? mind : null }, ...skills && { skills: actor => actor.id === "hero" ? skills : null }, ...party && { party }, ...onBlow && { onBlow } });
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

/** Every time he sets out to a low kick at a foe that is down, `APART` s after the last kept: when, the foe, the kick, and since when
 * the places he had for it were picked (`HeldBeside`), so a save from before that leaves the place to be found. */
function setsOut(run) {
  const { hero } = run, falls = [];
  let was = null, last = -Infinity, down = false;
  return { falls, read() {
    const { fighter, target } = hero, time = run.clock, name = walkToKick(fighter, target?.fighter?.body.down), began = name && !was;
    if (fighter.body.down && !down) falls.push(seconds(time));
    down = fighter.body.down;
    was = name;
    if (!began || time - last < APART) return null;
    last = time;
    const picked = fighter.minded.state.mind.decision.options.flatMap(option => option?.sides ?? [])
      .filter(({ focus, beside }) => focus === target.id && beside.place.length).map(({ beside }) => beside.held.made);
    return { at: seconds(time), before: Math.max(time - UNPICKED, Math.min(time - EVERY, ...picked)), foe: target.id, kick: name, picked: picked.length ? seconds(Math.min(...picked)) : null };
  } };
}

/** What is kept of each kind of moment, `watch` of a run: how long its saves are held, s, what each step's `read` finds or null,
 * from `before` when its save is, and what is added to each and to the start once it is played. */
const KINDS = {
  steps(run) {
    const his = feet(run), ordinary = [...ORDINARY];
    return { lead: LEAD, read() {
      const step = his.read();
      if (!step || !step.again && !(step.lift >= ordinary[0])) return null;
      if (!step.again) ordinary.shift();
      return { ...step, before: step.lift - LEAD };
    }, end(moments) {
      for (const moment of moments) moment.fell = his.falls.find(at => at > moment.lift && at <= moment.lift + FELL) ?? null;
      return { steps: his.all, down: his.falls };
    } };
  },
  kicks(run) {
    const his = setsOut(run);
    return { lead: UNPICKED, read: his.read, end: () => ({ down: his.falls }) };
  },
};
/** The kinds of moment kept. */
export const KEPT = Object.keys(KINDS);

/** Start `seed` played whole, the moments of `kind` it came to kept in `folder`: of each, its file, when it was saved, and what it is. */
export async function moments({ folder, kind, ...start }) {
  const run = await enter(start), moments = [], held = [];
  try {
    const watch = KINDS[kind](run);
    mkdirSync(folder, { recursive: true });
    while (run.status === "playing" && run.clock < WATCHED) {
      if (!held.length || run.clock - held.at(-1).at >= EVERY - 1e-9) {
        held.push({ at: run.clock, saved: run.save() });
        while (held[1]?.at < run.clock - watch.lead) held.shift();
      }
      run.step();
      const found = watch.read();
      if (!found) continue;
      const { before, ...moment } = found, { at, saved } = held.findLast(({ at }) => at < before) ?? held[0];
      const file = `${start.seed}-${moment.lift ?? moment.at}.moment`;
      writeFileSync(join(folder, file), gzipSync(serialize(saved)));
      moments.push({ file, from: seconds(at), ...moment });
    }
    const ended = watch.end(moments);
    return { observations: [], result: { status: run.status, observed: seconds(run.clock), hero: run.hero.vitality, ...ended, moments } };
  } finally { run.dispose(); }
}

/** The kind of moment that log `log` in `folder` kept. */
export const kindIn = (folder, log) => JSON.parse(readFileSync(join(folder, `${log}.log`), "utf8").split("\n", 1)[0]).moments.kind ?? "steps";

/** The moments that log `log` in `folder` kept of the starts `seeds`, each to be played once as it was or, of more `draws`, nudged as many
 * ways round; and, a kick, with each fighter of `sides` (`sidesOf`). */
export function momentsIn(folder, log, seeds, draws, sides) {
  const lines = readFileSync(join(folder, `${log}.log`), "utf8").split("\n"), answered = lines.find(line => line.startsWith("{\"kept\":"));
  // A start the set was answered from another log has its saves in that one's folder.
  const from = new Map((answered ? JSON.parse(answered).kept : []).map(({ seed, log }) => [seed, log.replace(/\.log$/, "")]));
  return lines.filter(line => line.startsWith("{\"result\":")).flatMap(line => {
    const { result, seed } = JSON.parse(line);
    return (seeds.includes(seed) ? result.moments : []).flatMap(({ file, at, lift, again, wide }) => Array.from({ length: draws }, (_, draw) => (
      { seed, moment: `${from.get(seed) ?? log}/${file}`, ...draws > 1 && { angle: seconds(2 * Math.PI * draw / draws) }, ...lift === undefined ? { out: at } : { lift, before: !again ? "ordinary" : wide < WIDE ? "narrow" : "wide" } }))
      .flatMap(job => lift === undefined ? sides.map(({ on }) => ({ ...job, on })) : [job]));
  });
}

/** The fighters each kick is played with: as asked, and with each of `changes` alone. */
export const sidesOf = (fighter, changes) => [{ on: [], ...fighter }, ...changes.map(change => ({ on: [change.name], ...changed(fighter, [change]) }))];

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

/**
 * One kick played on from its save in `folder` to `PLAYED` s past his setting out to it, nudged as it loads where it has an `angle`: the
 * life he took of his foes and lost, in lives; his falls and kicks begun, how long to the `first`, s, or all of it where he began none, and the
 * part of a foe each kick met first; the walks to a kick, how many ended in none (`idle`), how often a walk's place `moved`, and the walks'
 * steps that lifted the foot which had just landed.
 */
export async function kick({ folder, moment, out, angle, fakes, ...start }) {
  const fake = fakes && faked(fakes, () => run), met = [];
  let driven = false;
  const run = await enter({ ...start, onBlow(blow) {
    fake?.blow(blow);
    const { hero } = run, side = blow.sides.find(({ fighter }) => fighter !== hero.id);
    if (driven || !side || !driving(hero.fighter.minded) || !blow.sides.some(({ fighter }) => fighter === hero.id)) return;
    driven = true;
    met.push(side.segment);
  } }), { hero, enemies } = run;
  try {
    run.load(deserialize(gunzipSync(readFileSync(join(folder, moment)))));
    if (angle !== undefined) nudged(hero.fighter.body.built, { speed: NUDGE, angle });
    const his = feet(run), walks = kickWalks(), life = () => enemies.reduce((sum, foe) => sum + foe.vitality, 0), left = life(), own = hero.vitality;
    let begun = 0, first = PLAYED, kicking = !!hero.fighter.minded.report.actions?.some(({ action }) => action === "low-kick");
    while (run.status === "playing" && run.clock < out + PLAYED) {
      fake?.step();
      run.step();
      his.read();
      walks.read(hero.fighter, run.clock, hero.target?.id, hero.target?.fighter?.body.down);
      const now = !!hero.fighter.minded.report.actions?.some(({ action }) => action === "low-kick");
      if (now && !kicking && !begun++) first = seconds(run.clock - out);
      if (!now) driven = false;
      kicking = now;
    }
    const idle = walks.walks.filter(({ next }) => !next?.startsWith("low-kick")).length;
    walks.read(hero.fighter, run.clock, null, false);
    const moved = walks.walks.reduce((sum, { moves }) => sum + moves, 0);
    return { observations: [], result: { status: run.status, seconds: seconds(run.clock - out), took: seconds(left - life()), lost: seconds(own - hero.vitality), fell: his.falls.length, kicks: begun, first, met, walks: walks.walks.length, idle, moved, again: his.all.again } };
  } finally { run.dispose(); }
}

/**
 * What kicks played on came to with each change of `names` beside without: of each measure, its mean a moment, with, without and the
 * difference, `from` and `to` its 95 in 100 interval, moments of one start taken as one draw; and of the kicks that met a foe, how many
 * met its trunk first.
 */
export function readKicks(names, rows) {
  const keyed = row => `${row.moment} ${row.angle ?? 0}`, plain = new Map(rows.filter(({ on }) => !on.length).map(row => [keyed(row), row]));
  const trunk = of => [of.flatMap(({ met }) => met).filter(part => /Trunk$/.test(part)).length, of.flatMap(({ met }) => met).length];
  return names.map(name => {
    const pairs = rows.filter(({ on }) => on[0] === name).map(row => [row, plain.get(keyed(row))]), n = pairs.length;
    const read = key => {
      const mean = k => pairs.reduce((sum, pair) => sum + pair[k][key], 0) / n, by = mean(0) - mean(1), starts = new Map();
      for (const [one, other] of pairs) starts.set(one.seed, (starts.get(one.seed) ?? 0) + one[key] - other[key] - by);
      const wide = 1.96 * Math.sqrt([...starts.values()].reduce((sum, off) => sum + off * off, 0) * starts.size / Math.max(1, starts.size - 1)) / n;
      return { on: seconds(mean(0)), off: seconds(mean(1)), by: seconds(by), from: seconds(by - wide), to: seconds(by + wide) };
    };
    return { name, played: n, starts: new Set(pairs.map(([{ seed }]) => seed)).size, ...Object.fromEntries(["took", "lost", "fell", "kicks", "first", "walks", "idle", "moved", "again"].map(key => [key, read(key)])),
      trunk: { on: trunk(pairs.map(([one]) => one)), off: trunk(pairs.map(([, one]) => one)) } };
  });
}
