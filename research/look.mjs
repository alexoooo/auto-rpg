/**
 * **A look at a skill's movement** ([the skill recipe](../docs/recipes/skill.md#the-procedure)): a
 * body's skill, as one of its variations, played on its table cell's research trials (its drill's
 * training twin; `--cell` names the table's skill where it is not the skill's own, `punch` for
 * `straight-punch`; `--trials`, how many of them, spread over them, else its cell's `lookTrials`, each played its cell's `lookDraws` times (`DRAW_NUDGE`),
 * else 32), how many landed (or reached what the drill asks), went down, and ended where the skill says it leaves its body (`AsSkill.ends`), each rung's apart with its mean value, and a
 * strip of frames of a few of them, the first of each way a trial came out among them (or those its
 * cell names, `Cell.lookStrips`, in turn by the values it names, and where it names a stride, one
 * stride of each, `strideStrip`, and where it names spans, a strip through each, `spanStrip`; beside one that went down, a strip of its fall, `fallStrip`), drawn from
 * the side at each change of the skill's stage and every 0.1 s while it acts, with the path of what its hands hold (`look-image.mjs`): the
 * actor and its foe in a bout, the riser alone on a fall; a trial never in its window, where the
 * skill never acts, drawn whole, its approach. Such trials are counted by the first term of their
 * window they missed as they ended (`outside`: `near`, `far`, `aside`, `facing`, `fast`; the
 * drill's last reason, `WindowMiss`); those whose limb touched and not as its drill asks (`elsewhere`, `guarded`) by the place of
 * the target it wounded most (`met`), those that landed by the segment of it they wounded most (`struck`), the mean value of the trials of each outcome that count (`values`: what a landed trial is worth there and what a guarded or a missed one costs) and what that value is made of (`trades`: the life such a trial took from its target and the life its striker lost, hp, and its cycle, s, each its mean: a rung that trades at a loss says whether its blows deal little or its striker takes much) and how its blows met the mark (`hits`: over the outcome's trials whose limb touched the mark, how many, and the mean of the strike point's speed, m/s, of the cosine between its travel and the surface's normal and between it and the arm's line, of the elbow's bend from straight and the chest's lean, rad, of the touch's closing speed, m/s, and energy, J, and of the effective mass on each side, kg (`hitOf`, `drill-trials.mjs`): whether a soft blow came slow, glancing or at the arm's end), and those thrown that touched nothing (`missed`) by how near the limb came to its aim (`nearest`, its quartiles, m). A trial counts where its cell values it (its judge, `JUDGES`: a strike offered, a fall with an
 * attempt at its way up). It is kept in `research/looks/<body>/<variation>/<code>/`,
 * `<code>` the hash of the skill's code and records (`lookCode`, `look-gate.mjs`): `look.json` (the counts and each
 * strip's frames, their time and stage, where its drill names its gates, how many trials fell short of each: `short`, and where its cell is a walk or a run, its motion's shape against a person's: `shape`, `src/evaluation/shape.ts`; where its actor's feet went, each reading over its trials: `feet`, `src/evaluation/feet.ts`) and `strip-<k>.png`, which Git does not keep: this redraws it. Beside them, `verdict.md`, written by
 * whoever reads the strips, says whether the movement looks like the motion; whether it works some
 * of the time is the count, the trials that reached what the drill asks. A skill that runs a
 * learned actor (`hasActor`, or a tuning that names one) is played alone, its actor off (`alone` in
 * `look.json`), so both say what its authored part does; `--actor` plays the same trials with its
 * actor and writes their counts beside them (`actor.json`), which an install reads
 * (`installShares`). A search or a training run reads them before it starts
 * (`requireLook`), and a change to the skill's code is a new `<code>` with no verdict. `--dir` keeps it in another folder: a look of a working tree not committed (the hub's probes), which is no look of the code that stands, `<code>` naming only the skill's own code. `--tuning` gives a strike's settings over its record (its `network`, an actor not yet written), or a move drill's
 * the move's (`moveValue`: its legs, its gaits' tuning, its balance), or, naming none of those, the
 * skill's own settings on each of its gaits (a record being written). `--hz` plays it at another rate than the game's, a look of its own
 * (its code names the rate) that no search reads; `--trace` traces the trials a file names tick by tick, each in its first draw or the one the file names for it; `--down` draws the strips of trials that went
 * down, to read a fall. `--with` names variations its bodies hold beside it, each of another skill:
 * balance read on a walk its cell does not hold (on `walk/staggered`). `--draw-set` plays another set of its trials' draws (`DRAW_NUDGE`),
 * set k's starting where set k - 1's end, so no two sets share a draw: its falls read over more plays than one set's (the hub's probes, `sets`); kept in a folder named (`--dir`), no look of the code that stands.
 *
 *   npm run look -- <body> <skill/variation> [--cell <the table's skill>] [--with <skill/variation>,...] [--loadout left,right] [--tuning settings.json] [--actor] [--trials 32] [--strips 4] [--hz 480] [--down] [--dir <folder>] [--draw-set 1]
 */
import "../tests/harness/preload-data.mjs";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { cellOf, drillTrials, endsOf, offered, playTrial, subjectOf, toldToTravel, toldWay, trialPool, withTuning } from "./drill-trials.mjs";
import { bodyShape, drawBodies, heldSweep, stripPng } from "./look-image.mjs";
import { belowNormal, defaultLanes } from "../scripts/lanes.mjs";
import { hasActor, holdsNetwork, lookCode, lookDir } from "./look-gate.mjs";
import { stockGaits } from "../src/skills/locomotion/move/gaits.ts";
import { moveValue } from "./skills/locomotion/move-drill.mjs";
import { partLookup } from "../src/app/catalog.ts";
import { JUDGES } from "../src/evaluation/table/judge.ts";
import { meanShape, SHAPES, shapeAgainst } from "../src/evaluation/shape.ts";
import { feetOver } from "../src/evaluation/feet.ts";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
/** The most panels a strip has; a strip with more keeps each change of stage and spaces the rest in runs (`RUN`). */
const PANELS = 14;
/**
 * How much further along x each draw of a trial after its first starts, m (`drawnFrom`, a cell's `lookDraws`): a play its
 * rounding decides, read over plays as far apart as nothing a body does can tell; its counts are over every draw, each
 * trial's values (`each`, `feet`) the mean of its draws', its strips its first draw's and its trace its first draw's or the one its trace names (`draws`); which
 * of its draws went down and what each counted is kept beside the means (`byDraw`). A later set of its draws (`--draw-set`)
 * goes on from where the set before it ends: set k's draw d starts k times its cell's draws and d of them along.
 */
const DRAW_NUDGE = 1e-6;
/** How often a frame is drawn while the skill acts, s, and after it ends. */
const EVERY = 0.1, AFTER = [0.3, 1];
/**
 * The frames a strip shows in a row where it spaces them: a frame alone shows a pose, frames in a
 * row its motion. Spaced one by one, strides' 0.5 m/s walk was drawn every 0.817 s against its
 * 0.70 s step, each frame 0.12 s later in the step than the last, the four covering half of one
 * step at the feet passing, and its looker saw "feet nearly together" whatever its stride.
 */
const RUN = 3;

/**
 * The subject's value of `trial` with `variationsOn`, the variation looked at first and those its bodies have beside it (a move drill's, its bodies having them: `withVariations`),
 * with `tuning` over its record where given (a move drill's, the move's settings, `moveValue`, or
 * the skill's own on each of its gaits where it names no legs, gaits or balance), and `alone`, its
 * learned actor off: a move drill's gaits of the skill each `alone`, a strike given a research tuning with no network, under which none steers it, and
 * not `steered`, so no learner waits on a trainer: its authored drive alone.
 */
/** Whether a subject's value is a Mind's config (a move drill's), not a value wrapping one with its variations. */
const isMind = (value) => !("variations" in value) && !("mind" in value);

/** `trial` with its bodies having `variationsOn` in place of their own of those skills, where its subject's value is a Mind's config, which names none. */
const withVariations = (trial, variationsOn) => isMind(subjectOf(trial).value) ? { ...trial, variations: variationsOn } : trial;

function valueOf(trial, variationsOn, tuning, alone) {
  const value = subjectOf(trial).value, skill = variationsOn[0].split("/")[0], skills = variationsOn.map((one) => one.split("/")[0]);
  // A subject that is a Mind's config (a move drill's) walks the skill's gaits; its bodies have the variations (`withVariations`).
  const own = stockGaits(partLookup).filter((gait) => gait.legs.kind === skill).map((gait) => gait.name);
  if (isMind(value) && own.length > 0) {
    const asMove = !tuning || ["legs", "gaits", "balance"].some((key) => key in tuning);
    if (asMove && !alone) return tuning ? moveValue(value, tuning) : value;
    const gaits = { ...(asMove ? tuning?.gaits : {}), ...Object.fromEntries(own.map((name) => [name, { ...(asMove ? tuning?.gaits?.[name] : tuning), ...(alone ? { alone: true } : {}) }])) };
    return moveValue(value, { ...(asMove ? tuning : {}), gaits });
  }
  // A skill under every gait (balance) the move drill's bodies have (`withVariations`); the Mind's config names none.
  if (isMind(value)) return tuning ? moveValue(value, tuning) : value;
  // A strike's subject throws the variation's skill, on whichever cell's trials it plays (`--cell`).
  const variations = (value.variations ?? []).filter((one) => !skills.includes(one.split("/")[0])).concat(variationsOn), { network: _network, ...settings } = tuning ?? {}, tuned = alone ? { ...settings, steered: false } : tuning;
  const holding = "skill" in value ? { ...value, skill, variations } : { ...value, variations };
  return tuned ? withTuning(holding, tuned) : holding;
}

/** The facing of `built`'s root about the vertical, as a unit (x, z). */
function facing(duelist) {
  const q = duelist.body.commanded.view.root.rotation, yaw = Math.atan2(2 * (q.x * q.z + q.w * q.y), 1 - 2 * (q.x * q.x + q.y * q.y));
  return [Math.sin(yaw), Math.cos(yaw)];
}

/** Whether a trial did what its drill asks: a blow landed, a way up reached where it goes. */
const reached = (one) => one.outcome === "landed" || one.outcome === "reached";

/** The bodies a case draws, its actor first: a bout's left side and its foe, or a fall's riser. */
const castOf = (built) => built.duel ? [built.duel.duelists.left, built.duel.duelists.right] : [built.combatant ?? built.body];

/**
 * **A strip of `trial`**: played with `value`, a frame at each change of the stage of the actor's first
 * action of the skill (`names`, the skill's and its cell's) and every `EVERY` s while it is under way,
 * and `AFTER` s after it ends; drawn about where the actor stood, and across its facing, as that
 * action began. A gait's (`whole`), which is no action, is the whole trial, each frame drawn about
 * where the body is then.
 */
async function strip(trial, value, names, hz, whole) {
  const frames = [];
  let seen = "", first = null, ended = null, nextAt = 0, shapes = null, sweep = null, view = null;
  await playTrial(trial, value, { hz,
    watch: (built) => {
      const cast = castOf(built), me = cast[0], time = built.world.time;
      shapes ??= cast.map((one) => ({ built: one.built, shape: bodyShape(one.built.spec) }));
      (sweep ??= heldSweep(shapes)).step(time);
      // A gait is no action: it acts the whole trial. Its stage says whether it is down, or on its feet
      // told to travel or told to stand, so a looker knows which frames are its travel (the hub's `showsOf`).
      const actions = me.minded.skills?.report.actions ?? [], own = whole ? { id: "whole", action: names[1], stage: me.body.commanded.view.down ? "down" : toldToTravel(built) ? "travelling" : "told to stand" } : actions.find((a) => names.includes(a.action));
      if (first === null && own) { first = own.id; const c = me.body.commanded.view.balance.centre; view = { origin: [c.x, c.z], heading: facing(me) }; }
      const action = first === null || ended !== null ? undefined : whole ? own : actions.find((a) => a.id === first), acts = action ? `${action.action}:${action.stage ?? action.phase}` : "";
      if (first !== null && !action && ended === null) ended = time;
      const changed = acts !== seen && acts !== "", timed = acts && time >= nextAt, after = ended !== null && AFTER.some((a) => time >= ended + a && time - 1 / (hz ?? 120) < ended + a);
      if (first !== null && (changed || timed || after)) {
        // A gait carries its body off: its frames follow it, across the facing it set off on.
        if (whole) { const c = me.body.commanded.view.balance.centre; view = { origin: [c.x, c.z], heading: view.heading }; }
        frames.push({ time: +time.toFixed(3), stage: acts || (me.body.commanded.view.down ? "down" : "standing"), key: changed || after,
          drawn: drawBodies(shapes.map((s, k) => ({ ...s, colour: k === 0 ? [60, 110, 210] : [205, 70, 60] })), { ...view, told: toldWay(built), swept: sweep.now() }) });
        nextAt = time + EVERY;
      }
      seen = acts;
    },
  });
  if (frames.length <= PANELS) return frames;
  const keys = frames.filter((f) => f.key), rest = frames.filter((f) => !f.key), room = Math.max(0, PANELS - keys.length);
  const runs = Math.max(1, Math.floor(room / RUN)), gap = rest.length / runs;
  const spaced = room > 0 ? Array.from({ length: runs }, (_, r) => rest.slice(Math.floor(r * gap), Math.floor(r * gap) + RUN)).flat().slice(0, room) : [];
  return [...keys, ...spaced].sort((a, b) => a.time - b.time).slice(0, PANELS);
}

/**
 * **A strip of `trial` through `span`** (`Strips.spans`): played with `value`, `PANELS` frames spread
 * evenly over the `seconds` s from its order to travel, from its order to stop (where its script
 * begins or stops telling it to travel) or from its first order another way, past `after` s, each drawn about where the body is then, across the facing it had as the
 * span began. Its stage, a gait's whole strip's (`strip`). Cut where the trial ends first; none where it never stops.
 */
async function spanStrip(trial, value, hz, action, { from, seconds, after = 0 }) {
  const frames = [];
  let shapes = null, began = null, travelled = false, heading = null, way = null;
  await playTrial(trial, value, { hz,
    watch: (built) => {
      const me = castOf(built)[0], time = built.world.time, told = toldToTravel(built);
      shapes ??= [{ built: me.built, shape: bodyShape(me.built.spec) }];
      const now = toldWay(built), turned = way !== null && now !== null && way[0] * now[0] + way[1] * now[1] < 1 - 1e-6;
      way = now;
      if (began === null && time >= after && (from === "start" ? told : from === "stop" ? travelled && !told : turned)) began = time;
      travelled ||= told;
      if (began === null || frames.length === PANELS || time < began + frames.length * seconds / (PANELS - 1) - 1e-9) return;
      heading ??= facing(me);
      const c = me.body.commanded.view.balance.centre, down = me.body.commanded.view.down;
      frames.push({ time: +time.toFixed(3), stage: down ? "down" : `${action}:${told ? "travelling" : "told to stand"}`,
        drawn: drawBodies(shapes.map((s) => ({ ...s, colour: [60, 110, 210] })), { origin: [c.x, c.z], heading, told: toldWay(built) }) });
    },
  });
  return frames.length > 1 ? frames : [];
}

/**
 * **A strip of how `trial` fell** (`span` `fall`): played with `value`, the last `PANELS` frames, `EVERY` s apart, to the first frame
 * after its subject goes down, each drawn about where the body is then, across the facing it had as the trial began. None where it never
 * goes down from its feet. A fall can come long after the action a trial's strip shows: five retreats of 21 fell, each once its steps were done.
 */
async function fallStrip(trial, value, hz) {
  const frames = [];
  let shapes = null, sweep = null, heading = null, stood = false, nextAt = 0, fell = false;
  await playTrial(trial, value, { hz,
    watch: (built) => {
      const cast = castOf(built), me = cast[0], time = built.world.time, { down, balance: { centre: c } } = me.body.commanded.view;
      stood ||= !down;
      shapes ??= cast.map((one) => ({ built: one.built, shape: bodyShape(one.built.spec) }));
      (sweep ??= heldSweep(shapes)).step(time);
      if (fell || !stood || time < nextAt) return;
      heading ??= facing(me);
      nextAt = time + EVERY;
      fell = down;
      const actions = me.minded.skills?.report.actions ?? [];
      frames.push({ time: +time.toFixed(3), stage: down ? "down" : actions.map((a) => `${a.action}:${a.stage ?? a.phase}`).join(" ") || "standing",
        drawn: drawBodies(shapes.map((s, k) => ({ ...s, colour: k === 0 ? [60, 110, 210] : [205, 70, 60] })), { origin: [c.x, c.z], heading, told: toldWay(built), swept: sweep.now() }) });
      if (frames.length > PANELS) frames.shift();
    },
  });
  return fell ? frames : [];
}

/** How often a stride's frames are drawn, s, before the strip's are spread over them (`strideStrip`). */
const STRIDE_EVERY = 0.02;

/**
 * **A strip of one stride of `trial`** (`Strips.stride`): played with `value`, from the first
 * landing of a foot past `after` s to that foot's next, `frames` frames spread over
 * it, the first and the last its landings, each drawn about where the body is then, across the
 * facing it had as the stride began: side on, the stance a looker reads of the steps the feet reader
 * reads. A landing is the end of the legs' swing of that foot (`LegsState.phase` and `own`): its
 * sole's contact flickers as it rolls, and read off it a stride was a twentieth of a second. None
 * where the trial ends or falls first.
 */
async function strideStrip(trial, value, hz, { after, frames: count }) {
  const frames = [];
  let shapes = null, foot = null, swinging = null, began = null, done = false, heading = null, nextAt = 0;
  await playTrial(trial, value, { hz,
    watch: (built) => {
      if (done) return;
      const me = castOf(built)[0], time = built.world.time, view = me.body.commanded.view;
      shapes ??= castOf(built).map((one) => ({ built: one.built, shape: bodyShape(one.built.spec) }));
      if (time < after || view.down) { swinging = null; return; }
      const now = view.balance.phase === "swing" ? view.balance.own?.foot ?? null : null;
      const landed = swinging !== null && swinging !== now ? swinging : null;
      swinging = now;
      if (began === null && landed === null) return;
      if (began === null) { began = time; foot = landed; heading = facing(me); }
      else if (landed === foot) done = true;
      if (time >= nextAt || done || time === began) {
        const c = view.balance.centre;
        frames.push({ time: +time.toFixed(3), stage: `${trial.drill}:travelling`,
          drawn: drawBodies(shapes.map((s, k) => ({ ...s, colour: k === 0 ? [60, 110, 210] : [205, 70, 60] })), { origin: [c.x, c.z], heading, told: toldWay(built) }) });
        nextAt = time + STRIDE_EVERY;
      }
    },
  });
  if (!done || frames.length < 2) return [];
  return Array.from({ length: Math.min(count, frames.length) }, (_, k, all = Math.min(count, frames.length)) =>
    frames[Math.round(k * (frames.length - 1) / Math.max(all - 1, 1))]);
}

/**
 * `from` taken in turn from each group `key` puts them in, in their order: the strips of each
 * value a cell names (`Strips.of`), not of whichever its trials' order puts first.
 */
function inTurn(from, key) {
  const groups = [...Map.groupBy(from, (one) => JSON.stringify(key(one))).values()];
  return Array.from({ length: Math.max(...groups.map((group) => group.length)) }, (_, k) => groups.flatMap((group) => k < group.length ? [group[k]] : [])).flat();
}

/** Whether `condition` holds one of the values `of` names for each field it names (`Strips.of`). */
const stripOf = (of, condition) => Object.entries(of).every(([field, values]) => values.includes(condition?.[field]));

/**
 * **Each rung's own counts**, a cell reading more than one (the kick's middle and base): over the trials that count, how many passed, landed
 * and ended as the skill says it ends (`ends`), its mean value as its cell values a trial (`JUDGES`; null where none counts), and each of those
 * trials' value by its name (`each`), the look saying which way a value is better (`better`, its judge's `unit`): two codes' looks are set side
 * by side trial by trial (the hub's `drillSaid`), which tells a change a count of those passed cannot. How often it went down and where its
 * feet went are over every trial played, one of no value too: a back step no punch was thrown at has none, and stands or falls all the same.
 * `drawsOf` holds each of `trials`' plays, one a draw.
 */
function rungsOf(trials, drawsOf, ends) {
  const rungs = {};
  // A trial's readings over its draws: each one's mean over those that read it, null where none did.
  const meanOver = (some) => Object.fromEntries([...new Set(some.flatMap(Object.keys))].map((name) => {
    const read = some.map((x) => x[name]).filter((x) => typeof x === "number");
    return [name, read.length ? read.reduce((sum, x) => sum + x, 0) / read.length : null];
  }));
  drawsOf.forEach((some, k) => {
    const { name, protocol } = trials[k], counting = some.filter((one) => one.value !== null), [one] = counting, [first] = some;
    const rung = rungs[protocol] ??= { trials: 0, passed: 0, landed: 0, down: 0, endedAsItMust: 0, value: 0, each: {}, missed: {} };
    rung.down += some.filter((each) => each.down).length;
    for (const each of counting) { rung.trials++; rung.value += each.value; rung.passed += each.passed ? 1 : 0; rung.landed += reached(each) ? 1 : 0; rung.endedAsItMust += ends.includes(each.ended) ? 1 : 0; }
    if (one) rung.each[name] = +(counting.reduce((sum, each) => sum + each.value, 0) / counting.length).toFixed(4);
    // And each trial's gates it fell short of (a travel case's `short`), by its name: which trial misses on one thing only.
    if (one?.short?.length) rung.missed[name] = one.short;
    // And each trial's shape by its name (`shapes`), its readings rounded: which trials read a shape outside a person's, where the look's mean is of every travel mode its cell plays (its-way's lean of 16.6 against its runs' 12 to 13 alone).
    if (one?.shape) (rung.shapes ??= {})[name] = Object.fromEntries(Object.entries(one.shape).map(([term, value]) => [term, value === null ? null : +value.toFixed(3)]));
    if (!first.feet) return;
    // And where its actor's feet went (`feetBrief`, `src/evaluation/feet.ts`, read by the rules a bout's are), with whether it fell, by its name: the hub sets them beside its baseline's trial by trial (`feetSaid`).
    (rung.feet ??= {})[name] = meanOver(some.map((each) => ({ ...each.feet, falls: each.down ? 1 : 0 })));
    // And draw by draw, which the means do not say (`byDraw`, by its name): the draws it went down in (`downDraws`, each a draw of this set, which a trace names to read that fall),
    // and each draw's own counts of what tells a fall's kind (`falls`, 1 where it went down; `stopDown`; `unreached`).
    (rung.byDraw ??= {})[name] = { downDraws: some.flatMap((each, d) => each.down ? [d] : []), falls: some.map((each) => each.down ? 1 : 0),
      stopDown: some.map((each) => each.feet?.stopDown ?? null), unreached: some.map((each) => each.feet?.unreached ?? null) };
  });
  for (const rung of Object.values(rungs)) rung.value = rung.trials ? +(rung.value / rung.trials).toFixed(3) : null;
  return rungs;
}

async function main() {
  const args = process.argv.slice(2), flag = (name, fallback) => { const at = args.indexOf(`--${name}`); return at < 0 ? fallback : args[at + 1]; };
  const [body, variation] = args.filter((a, k) => !a.startsWith("--") && !args[k - 1]?.startsWith("--"));
  const beside = flag("with", null)?.split(",") ?? [], variationsOn = [variation, ...beside];
  if (!body || !variationsOn.every((one) => one?.includes("/")) || new Set(variationsOn.map((one) => one.split("/")[0])).size < variationsOn.length)
    throw new Error("npm run look -- <body> <skill/variation> [--cell <the table's skill>] [--with <skill/variation>,..., each of another skill] [--loadout left,right] [--tuning settings.json] [--trials 32] [--strips 4] [--hz 480] [--down] [--dir <folder>]");
  belowNormal();
  const tuningPath = flag("tuning", null), tuning = tuningPath ? JSON.parse(readFileSync(tuningPath, "utf8")) : null;
  const cell = cellOf({ body, skill: flag("cell", variation.split("/")[0]), loadout: flag("loadout", "empty,empty") });
  // A skill that runs a learned actor is looked at alone, its actor off: what its authored part does (the skill recipe's "authored first"); with `--actor`, the same trials with it.
  const learned = hasActor(body, variation) || holdsNetwork(tuning), withActor = args.includes("--actor"), alone = learned && !withActor;
  if (withActor && !learned) throw new Error(`${body}'s ${variation} runs no learned actor${tuning ? " at these settings" : ""}: --actor plays one`);
  const all = drillTrials(cell, "twin", variation).map((trial) => withVariations(trial, variationsOn)).filter((trial) => offered(trial, valueOf(trial, variationsOn, tuning, learned))), count = Math.min(all.length, Number(flag("trials", cell.lookTrials ?? 32)));
  /** At most `most` of `from`, spread evenly over it. */
  const spread = (from, most) => { const length = Math.min(from.length, most); return Array.from({ length }, (_, k) => from[Math.floor(k * from.length / length)]); };
  const trials = spread(all, count);
  const hz = flag("hz", null) === null ? undefined : Number(flag("hz")), code = lookCode(variation, { tuning, hz, beside }), dir = flag("dir", null) === null ? lookDir(body, variation, code) : resolve(flag("dir"));
  mkdirSync(dir, { recursive: true });
  const pool = trialPool(Math.min(defaultLanes(), trials.length));
  let played;
  // Where its cell is a motion a person's shape is known of (`SHAPES`: a walk, a run), each trial's shape as it travelled at that motion's paces.
  const shaping = cell.skill in SHAPES;
  // With `--trace <file>` (`{ trials, paths, every, draws }`), the trials it names are traced tick by tick (`playTrial`'s `trace`), kept in `trace.json` beside the look, or `actor-trace.json` played with its actor (`--actor`), as `look.json` and `actor.json` are apart: the run's actor's trace was read as its authored part's.
  // Each is traced in its first draw, or in the draw `draws` names for it (by its name, a draw of the set played): one draw of five fell, and the trace was of another.
  const tracing = flag("trace", null) === null ? null : JSON.parse(readFileSync(flag("trace"), "utf8"));
  const tracedDraw = (trial) => tracing.draws?.[trial.name] ?? 0;
  const traceOf = (trial, d) => tracing?.trials.includes(trial.name) && d === tracedDraw(trial) ? { trace: { paths: tracing.paths, every: tracing.every ?? 1 } } : {};
  const draws = cell.lookDraws ?? 1, drawSet = Number(flag("draw-set", 0));
  for (const [name, d] of Object.entries(tracing?.draws ?? {})) if (!(Number.isInteger(d) && d >= 0 && d < draws)) throw new Error(`--trace: draw ${d} of ${name}: its cell plays ${draws} of a trial, 0 to ${draws - 1}`);
  if (drawSet && flag("dir", null) === null) throw new Error("--draw-set is kept in a folder named (--dir): the skill's own folder holds its first set's look");
  let plays;
  try {
    plays = await Promise.all(trials.flatMap((trial) => Array.from({ length: draws }, (_, d) => pool.play(trial, valueOf(trial, variationsOn, tuning, alone),
      { hz, feet: true, ...(shaping ? { shape: cell.skill } : {}), ...traceOf(trial, d), ...(drawSet * draws + d ? { nudge: (drawSet * draws + d) * DRAW_NUDGE } : {}) }))));
  } finally { await pool.terminate().catch(() => {}); }
  // Each trial's draws, and its first: the play its strips show.
  const drawsOf = trials.map((_, k) => plays.slice(k * draws, (k + 1) * draws));
  played = drawsOf.map((some) => some[0]);
  if (tracing) {
    writeFileSync(join(dir, withActor ? "actor-trace.json" : "trace.json"), JSON.stringify(Object.fromEntries(plays.filter((one) => one.trace).map((one) => [one.name, one.trace]))) + "\n");
    for (const one of plays) delete one.trace;
  }
  // Its counts and strips are of the trials its cell values (`JUDGES`): a target outside what a strike strikes, a fall with no attempt at the way up, is no trial of it.
  const whole = partLookup.any({ kind: variation.split("/")[0] })?.role === "gait", names = [variation.split("/")[0], cell.skill], counted = played.map((one) => one.value !== null), shownOf = played.map((_, k) => k).filter((k) => counted[k] && (!args.includes("--down") || played[k].down));
  // Its strips: the first trial of each way a trial came out, so each failure is seen, then spread over the rest; a trial its skill never acted in (a target never in its window) is drawn whole, its approach.
  // Where its cell names which trials its strips show (`Strips`), those, spread over them, else the first of each way a trial came out.
  const named = cell.lookStrips?.of ? shownOf.filter((at) => stripOf(cell.lookStrips.of, trials[at].condition)) : null;
  const firsts = named ? [] : [...new Map(shownOf.map((at) => [played[at].outcome, at]).reverse()).values()];
  const strips = withActor ? 0 : Math.min((named ?? shownOf).length, Math.max(firsts.length, Number(flag("strips", 4)))), shown = [];
  if (!withActor && !strips) throw new Error(`none of its ${played.length} trials counts${args.includes("--down") ? " and went down" : ""}, so there is nothing to look at: they came out ${[...new Set(played.map((one) => one.outcome))].join(", ")}`);
  let drawnTrials = 0;
  const order = named ? inTurn(named, (at) => Object.keys(cell.lookStrips.of).map((field) => trials[at].condition?.[field]))
    : [...new Set([...firsts, ...spread(shownOf, strips), ...shownOf])];
  for (const at of order) {
    if (drawnTrials === strips) break;
    const drawn = whole || played[at].outcome === "outside", value = valueOf(trials[at], variationsOn, tuning, alone);
    // A skill that is no action of its own (balance, under every walk) never acts in a trial: drawn whole, as a gait is.
    const frames = cell.lookStrips?.stride ? await strideStrip(trials[at], value, hz, cell.lookStrips.stride)
      : await strip(trials[at], value, names, hz, drawn).then((some) => some.length || drawn ? some : strip(trials[at], value, names, hz, true));
    if (frames.length === 0) continue;
    drawnTrials++;
    // Beside it, a strip through each span its cell names (`Strips.spans`): its start, its stop.
    const spans = await Promise.all((cell.lookStrips?.spans ?? []).map(async (span) => ({ span, frames: await spanStrip(trials[at], value, hz, names[1], span) })));
    // And how it fell, where it went down.
    if (played[at].down) spans.push({ span: { from: "fall" }, frames: await fallStrip(trials[at], value, hz) });
    for (const { span, frames: these } of [{ span: null, frames }, ...spans.filter((one) => one.frames.length)]) {
      const name = `strip-${shown.length}.png`;
      writeFileSync(join(dir, name), stripPng(these.map((f) => f.drawn)));
      shown.push({ strip: name, trial: trials[at].name, rung: trials[at].protocol, drill: trials[at].drill, condition: trials[at].condition, outcome: played[at].outcome, down: played[at].down,
        ...(span ? { span } : {}), frames: these.map(({ time, stage }) => ({ time, stage })) });
    }
  }
  // How `results` came out, by outcome; those never in their window, by the first of its terms they missed as they ended (their drill's last reason, `WindowMiss`): which way to move the window, or the walk to it;
  // those whose limb touched and not as its drill asks, by the place it wounded most (`met`): what stood in the blow's line; those that landed, by the place they wounded most (`struck`): where on its target the blow arrives; each outcome's mean value over its trials that count (`values`), so a rung's value reads as what its landed trials made and its others lost, and beside it what the value is made of (`trades`: mean life dealt and taken, hp, and mean cycle, s, over the outcome's trials that hold a blow's trade); and those thrown that touched nothing, the quartiles of how near the limb came to its aim (`nearest`, m).
  const cameOut = (results) => {
    const outcomes = {}, outside = {}, met = {}, landedOn = {}, sums = {}, traded = {}, hitSums = {};
    for (const one of results) outcomes[one.outcome ?? "none"] = (outcomes[one.outcome ?? "none"] ?? 0) + 1;
    for (const one of results) if (one.outcome === "outside") { const miss = one.reason || "unread"; outside[miss] = (outside[miss] ?? 0) + 1; }
    for (const one of results) if ((one.outcome === "elsewhere" || one.outcome === "guarded") && one.met) met[one.met] = (met[one.met] ?? 0) + 1;
    for (const one of results) if (one.outcome === "landed" && one.met) landedOn[one.met] = (landedOn[one.met] ?? 0) + 1;
    for (const one of results) if (typeof one.value === "number") { const sum = sums[one.outcome ?? "none"] ??= [0, 0]; sum[0] += one.value; sum[1]++; }
    for (const one of results) if (typeof one.value === "number" && one.trade) { const sum = traded[one.outcome ?? "none"] ??= [0, 0, 0, 0]; sum[0] += one.trade.dealt; sum[1] += one.trade.taken; sum[2] += one.trade.cycle; sum[3]++; }
    const trades = Object.fromEntries(Object.entries(traded).map(([outcome, [dealt, taken, cycle, n]]) => [outcome, { dealt: +(dealt / n).toFixed(4), taken: +(taken / n).toFixed(4), cycle: +(cycle / n).toFixed(3) }]));
    for (const one of results) if (typeof one.value === "number" && one.hit) { const sum = hitSums[one.outcome ?? "none"] ??= { n: 0 }; sum.n++; for (const [name, value] of Object.entries(one.hit)) if (value !== null) { const of = sum[name] ??= [0, 0]; of[0] += value; of[1]++; } }
    const hits = Object.fromEntries(Object.entries(hitSums).map(([outcome, { n, ...rest }]) => [outcome, { n, ...Object.fromEntries(Object.entries(rest).map(([name, [sum, count]]) => [name, +(sum / count).toFixed(3)])) }]));
    const values = Object.fromEntries(Object.entries(sums).map(([outcome, [sum, n]]) => [outcome, +(sum / n).toFixed(3)]));
    const short = results.filter((one) => one.outcome === "missed" && typeof one.nearest === "number").map((one) => one.nearest).sort((a, b) => a - b);
    return { outcomes, ...(Object.keys(outside).length ? { outside } : {}), ...(Object.keys(met).length ? { met } : {}), ...(Object.keys(landedOn).length ? { struck: landedOn } : {}), ...(Object.keys(values).length ? { values } : {}), ...(Object.keys(trades).length ? { trades } : {}), ...(Object.keys(hits).length ? { hits } : {}),
      ...(short.length ? { nearest: [.25, .5, .75].map((q) => +short[Math.min(short.length - 1, Math.floor(q * short.length))].toFixed(3)) } : {}) };
  };
  const came = cameOut(plays), { outcomes } = came;
  const ends = endsOf(trials[0].skill);
  const rungs = rungsOf(trials, drawsOf, ends);
  const struck = plays.filter((one) => one.value !== null);
  // What gates its drill names (a travel case's `short`), each with how many trials fell short of it: which phase to work next.
  const shortOf = {};
  for (const one of struck) for (const gate of one.short ?? []) shortOf[gate] = (shortOf[gate] ?? 0) + 1;
  // Its shape over the trials that count and read one, each reading against a person's (`shapeAgainst`): what of its motion is broken at its root, which a search waits on (the hub's `tune`).
  const shapes = struck.map((one) => one.shape).filter(Boolean), shape = shaping && shapes.length ? shapeAgainst(cell.skill, meanShape(shapes)) : null;
  // Its feet over every trial played (`feetOver`): each reading's mean and error.
  const feet = feetOver(Object.values(rungs).flatMap((rung) => Object.values(rung.feet ?? {})));
  // Its tuning without a learned network's weights: `code` hashes them (`lookCode`), and a copy is megabytes a look.
  const { network: _weights, ...tuned } = tuning ?? {};
  const look = { body, variation, ...(beside.length ? { with: beside } : {}), code, tuning: tuning && tuned, alone, ...(draws > 1 ? { draws } : {}), ...(drawSet ? { drawSet } : {}), better: JUDGES[trials[0].judge.judge].unit.better, cell: `${cell.body} ${cell.skill} ${trials[0].drill}/${trials[0].protocol}`, trials: struck.length, played: plays.length,
    passed: struck.filter((one) => one.passed).length, landed: struck.filter(reached).length, down: plays.filter((one) => one.down).length,
    ends, endedAsItMust: struck.filter((one) => ends.includes(one.ended)).length, ...came, ...(Object.keys(shortOf).length ? { short: shortOf } : {}), ...(shape ? { shape } : {}), feet, rungs, strips: shown };
  writeFileSync(join(dir, withActor ? "actor.json" : "look.json"), JSON.stringify(look, null, 1) + "\n");
  const verdict = join(dir, "verdict.md");
  if (!withActor && !existsSync(verdict)) writeFileSync(verdict, [`# ${body}'s ${variation} at ${code}${alone ? ", its actor off" : ""}`, "", "Looks like the motion: no", "",
    "What the strips show, against how a person does it:"].join("\n") + "\n");
  console.log(`${relative(ROOT, dir)}: passed ${look.passed}/${look.trials} (its drill's own success), landed ${look.landed}/${look.trials}, down ${look.down}/${look.played}, ended ${ends.join(" or ")} ${look.endedAsItMust}/${look.trials}, ${JSON.stringify(outcomes)}${look.outside ? `, outside by the term it missed ${JSON.stringify(look.outside)}` : ""}${look.met ? `, touching elsewhere or a guard, by the place met ${JSON.stringify(look.met)}` : ""}${look.struck ? `, landing, by the place struck ${JSON.stringify(look.struck)}` : ""}${look.values ? `, each outcome's mean value ${JSON.stringify(look.values)}` : ""}${look.trades ? `, made of ${JSON.stringify(look.trades)}` : ""}${look.hits ? `, its blows meeting the mark ${JSON.stringify(look.hits)}` : ""}${look.nearest ? `, missing, as near its aim as ${look.nearest.join(" / ")} m (quartiles)` : ""}${look.short ? `, short of ${JSON.stringify(look.short)}` : ""}${Object.values(feet).some(Boolean) ? `, its feet ${Object.entries(feet).filter(([, x]) => x).map(([name, x]) => `${name} ${x.mean}`).join(", ")}` : ""}${look.shape ? `, its shape ${look.shape.map((one) => `${one.name} ${one.value}${one.met ? "" : ` (a person's ${one.within.join(" to ")})`}`).join(", ")}` : ""}, by rung ${JSON.stringify(rungs)}; strips ${shown.map((s) => s.strip).join(", ")}; its verdict ${relative(ROOT, verdict)}`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) await main();
