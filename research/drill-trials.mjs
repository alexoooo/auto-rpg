/**
 * **A skill's drill trials, for research** ([the skill recipe](../docs/recipes/skill.md#research-scores-on-its-drill):
 * research scores on its drill). A table cell's trials (`cell`) or those of its readings' training
 * twins (`twin`, `Cases.twin`): the conditions the drill's own admission gives the cell's subject on
 * the cell's body and loadout (`casesOf`, `casesOn`), each a plain record a worker can take. A trial
 * is played with a subject's value given whole (the cell's subject with a candidate's settings in
 * it), at the game's rate or a finer one, and valued as the cell values it (its judge's, `JUDGES`, a fall at
 * `FALL_PRICE`), its reading beside the value; a search scores it by `searchScore`, the value
 * graded. A search works a body's row (`rowOf`), its trials played on worker threads (`trialPool`,
 * `scoreOn`), and its record is kept on the row's confirmation (`confirmRow`).
 *
 *   import { cellOf, drillTrials, playTrial, subjectOf, confirm } from "../drill-trials.mjs";
 *   const cell = cellOf({ body: "man", skill: "low-swing", loadout: "empty,empty" });
 *   const trials = drillTrials(cell, "twin");           // research's; "cell" for the held-out cases
 *   const one = await playTrial(trials[0], valueWith(subjectOf(trials[0])), { hz: 120 });
 *   const kept = await confirm(cell, (trial) => valueWith(subjectOf(trial)));   // 120 and 480 Hz, the worse counting
 */
import { fileURLToPath } from "node:url";
import { isMainThread, parentPort, workerData } from "node:worker_threads";
import "../tests/harness/preload-data.mjs";
import { workerPool } from "./cma.mjs";
import { graded, SHORT } from "../src/evaluation/strike/score.ts";
import { strikeTrade } from "../src/evaluation/strike/read.ts";
import { ATTEMPT_CAP } from "../src/evaluation/way-up/read.ts";
import { isRefused } from "../src/core/refusal.ts";
import { DEFAULT_ENGINE } from "../src/core/physics/engines.ts";
import { levelDefinition } from "../src/game/arena/levels.ts";
import { loadoutKey } from "../src/core/bodies/items/carried.ts";
import { withVariations } from "../src/core/bodies/spec/body.ts";
import { EVALUATIONS, playCase, TABLE_SKILLS, tableCells } from "../src/app/node/evaluation.ts";
import { partLookup } from "../src/app/catalog.ts";
import { stockGaits } from "../src/skills/locomotion/move/gaits.ts";
import { SHAPES, shapeReader } from "../src/evaluation/shape.ts";
import { feetBrief, FeetReader } from "../src/evaluation/feet.ts";
import { standingOf } from "../src/evaluation/standing-goal.ts";
import { optionsOf } from "../src/minds/option/assembly/config.ts";
import { casesOf } from "../src/evaluation/run.ts";
import { keysOf, traceCell, valueAt } from "./trace-paths.mjs";
import { caseName } from "../src/evaluation/results.ts";
import { casesOn, FALL_PRICE, JUDGES } from "../src/evaluation/table/judge.ts";

/**
 * **What doing nothing scores**, by judge: what a trial whose actor ends outside its skill's ends
 * (`AsSkill.ends`) is held to, no better. A strike not thrown is worth nothing, graded as low as
 * `SHORT` below it (`searchScore`); a way up not made is an attempt at `ATTEMPT_CAP`. A walk's
 * orders and a cover price where the body ends in their own values (its seconds down, the rise).
 */
const NOTHING = Object.freeze({ strike: -SHORT, "way-up": ATTEMPT_CAP });

/**
 * Where `skill` leaves its body (`AsSkill.ends`): a part's, or a gait's (a table row's "run") its
 * part's (`stockGaits`); a thrown error where it is neither, as a skill that names none has no floor.
 */
export function endsOf(skill) {
  const legs = stockGaits(partLookup).find((gait) => gait.name === skill)?.legs ?? { kind: skill };
  const ends = partLookup.any(legs)?.asSkill?.ends;
  if (!ends) throw new Error(`${skill} names no ends (AsSkill, src/parts/parts.ts): a drill cannot tell where its trials must end`);
  return ends;
}

/** Where a body is: standing while it is not down, else what bears it (`Position`). */
const positionOf = (view) => !view.down ? "standing" : view.ground?.position ?? "between";

/** The actor of a played case, the one its drill drills: a bout's left side, a fall's riser, a lone body. */
/** The actor's body as the physics reads it: a bout's left side, a lone body. */
const actorOf = (built) => (built.duel?.duelists.left ?? built.combatant ?? built.body)?.built ?? null;
const actorBody = (built) => built.duel?.duelists.left.body ?? built.combatant?.body ?? built.body?.body ?? null;
const actorView = (built) => actorBody(built)?.commanded?.view ?? null;
/** The walk a lone body's script orders now, world (x, z), m/s: a way at a pace; null, none or a place. */
const orderedOf = (built) => {
  const move = built.state?.script?.orders?.move, pace = built.state?.script?.orders?.pace ?? 0;
  return move?.kind === "direct" ? [move.direction.x * pace, move.direction.z * pace] : null;
};
/** What the actor's feet show this step (`FeetSeen`, `src/evaluation/feet.ts`), null where it has no balance. */
const feetSeen = (built) => {
  const body = actorBody(built), view = body?.commanded?.view;
  return view?.balance ? { body: actorOf(built), balance: view.balance, rotation: view.root.rotation, goal: standingOf(body.state), ordered: orderedOf(built), down: view.down, doing: null, muscles: body.commanded.muscles } : null;
};

/** The rates a confirmation plays the cell's cases at, Hz: the game's and a finer one, the worse counting. */
export const CONFIRM_RATES = Object.freeze([120, 480]);

/**
 * The table's cell of `body`, `skill` and `loadout` (`left,right`, empty hands where not given); for
 * a skill its body's character does not hold but may (a variation picked), the cell it would have,
 * its skill's readings (`TABLE_SKILLS`), whose subject throws it holding a variation of it.
 */
export function cellOf({ body, skill, loadout = "empty,empty" }) {
  const cell = tableCells().find((one) => one.body === body && one.skill === skill && loadoutKey(one.loadout) === loadout);
  if (cell) return cell;
  const own = TABLE_SKILLS.find((one) => one.name === skill), held = Object.fromEntries(["left", "right"].map((side, k) => [side, loadout.split(",")[k]]));
  if (!own) throw new Error(`the table has no cell ${body} ${loadout} ${skill}`);
  return { body, loadout: held, skill, value: own.value, readings: own.readings(body, held) };
}

/** The protocol `reading` plays as `held`: its own (`cell`) or its training twin (`twin`), which every protocol a cell reads names. */
function protocolOf(reading, held) {
  if (held === "cell") return reading.protocol;
  if (held !== "twin") throw new Error(`a cell's trials are its own (cell) or its twin's (twin), not ${held}`);
  const twin = EVALUATIONS[reading.drill].protocols[reading.protocol]?.twin;
  if (!twin) throw new Error(`${reading.drill}/${reading.protocol} names no training twin (Cases.twin)`);
  return twin;
}

/**
 * **`cell`'s trials as `held`** (`twin`, research's; `cell`, held out): for each of its readings,
 * every condition its subject is admitted to on the cell's body and loadout, its bodies holding
 * `variation` where given (`<subject>+<skill/variation>`), so a variation is offered the trials it
 * strikes at, not only its cell's subject's; each a plain record of where it is played and how it
 * is judged.
 */
export function drillTrials(cell, held, variation = null) {
  return cell.readings.flatMap((reading) => {
    const evaluation = EVALUATIONS[reading.drill], protocol = protocolOf(reading, held), cases = evaluation.protocols[protocol];
    const [base, ...heldSkills] = reading.subject.split("+");
    const named = variation === null ? reading.subject : [base, ...withVariations(heldSkills, [variation])].join("+");
    const [subject] = evaluation.subjects([named]);
    const scheduled = casesOf(evaluation, protocol, [subject], { engine: cases.engine ?? DEFAULT_ENGINE });
    if (isRefused(scheduled)) throw new Error(`${reading.drill}/${protocol}: ${scheduled.refused}`);
    // The skill drilled: the subject's, else the variation's (balance on the walk cell, whose Mind names no skill), else the cell's.
    const skill = subject.value?.skill ?? variation?.slice(0, variation.indexOf("/")) ?? cell.skill;
    return casesOn(cell, reading, scheduled.units.flat()).map(({ condition }) => ({ drill: reading.drill, protocol, subject: reading.subject, skill,
      judge: { judge: reading.judge, ...(reading.hit === undefined ? {} : { hit: reading.hit }) }, condition, name: caseName(condition) }));
  });
}

/** The subject `trial` reads as its evaluation resolves it: its value, the one a candidate's settings are written into. */
export const subjectOf = (trial) => EVALUATIONS[trial.drill].subjects([trial.subject])[0];

/**
 * `trial`'s subject with the value `value`: the variations it names are its bodies' (`variations`,
 * as a subject given whole has them), else those the trial names (a Mind's config holding none),
 * over its subject's own.
 */
const seatedOf = (trial, value) => { const own = subjectOf(trial), held = value?.variations ?? trial.variations; return held ? { ...own, variations: held } : own; };

/**
 * **Whether `trial` is a case of the subject's value `value`** (its protocol's `faults`, none): a
 * drill asks a skill only what it offers, so a variation that strikes at fewer marks than the
 * cell's subject is offered fewer of its trials.
 */
export const offered = (trial, value) => (EVALUATIONS[trial.drill].protocols[trial.protocol].faults?.(value, trial.condition, seatedOf(trial, value)) ?? []).length === 0;

/**
 * The motion of `SHAPES` that `orders` name: their gait, where it is one; else the motion whose
 * paces hold their pace; else, told no pace, the fastest motion's, as the body goes as fast as it
 * will. Null where they name none of them (a gait of another name, a pace between them).
 */
const motionOf = (orders) => {
  const motions = Object.keys(SHAPES);
  if (orders.gait !== undefined) return motions.includes(orders.gait) ? orders.gait : null;
  if (orders.pace !== undefined) return motions.find((name) => orders.pace >= SHAPES[name].pace[0] && orders.pace <= SHAPES[name].pace[1]) ?? null;
  return motions.reduce((a, b) => SHAPES[b].pace[1] > SHAPES[a].pace[1] ? b : a);
};
/** Whether a played case's body is told to travel: its script's orders move it, or it has no script and travels as it will. */
export const toldToTravel = (built) => !built.state?.script || !!built.state.script.orders?.move;
/** The way a played case's body is told to go, a unit (x, z); null where its script tells it none. */
export const toldWay = (built) => { const way = built.state?.script?.orders?.move?.direction; return way ? [way.x, way.z] : null; };

/**
 * The travel a played case's body is told, read as `shape` (a motion of `SHAPES`): a lone body's
 * script's orders that move it, by their kind, pace and gait (a turning way's is the same travel).
 * None where they do not move it (a standing or a stopped body's, a shove's), or where they name
 * another of those motions (`motionOf`): a walk cell's turn, told no pace, goes as fast as it will,
 * a run, and was read as a walk with a flight of 0.258. A body without a script travels as it will.
 */
const travelling = (built, shape) => {
  if (!built.state?.script) return "free";
  const orders = built.state.script.orders, motion = orders?.move ? motionOf(orders) : null;
  return orders?.move && (motion === null || motion === shape) ? `${orders.move.kind} ${orders.pace ?? ""} ${orders.gait ?? ""}` : null;
};

/**
 * **A draw of a case's world**: its actor's start moved `nudge` m along x, for a play whose outcome its rounding decides
 * (a cell's `lookDraws`): a lone body's (`LoneCase.nudge`), or a bout's left side's, by where it starts or, with no place
 * given, by the gap the two stand apart. A thrown error for a world of another kind.
 */
export function drawnFrom(world, nudge) {
  if (world.kind === "lone") return { ...world, lone: { ...world.lone, nudge } };
  if (world.kind !== "bout") throw new Error(`a draw moves where an actor starts, and a ${world.kind}'s is not known`);
  const { recipe } = world, { start } = recipe, at = start?.left?.at;
  const moved = at ? { start: { ...start, left: { ...start.left, at: [at[0] + nudge, at[1]] } } }
    : { gap: (recipe.gap ?? levelDefinition(recipe.level).gap.default) + nudge };
  return { ...world, recipe: { ...recipe, ...moved } };
}

/**
 * **`trial` played with the subject's value `value`**, at `hz` steps a second (the game's where not
 * given): its reading, what its judge keeps, its outcome, whether its drill passes it (`passed`, the
 * evaluation's own success: a strike landed, a travel case met, a rise done), its value as the cell
 * values it, and where its actor ended (`ended`, a `Position`). `prepare(built)`, where given,
 * sets the starting state before the reader is made. `watch(built)`, where given, sees
 * the case after each step (`look.mjs`). With `shape` (a motion of `SHAPES`: a walk, a run), it
 * also gives its actor's shape as it travelled at that motion's paces (`shapeReader`,
 * `src/evaluation/shape.ts`), null where its body reads none. With `feet`, where its actor's feet went
 * (`FeetReader`, `src/evaluation/feet.ts`, by the rules a bout's are read by), in brief (`feetBrief`).
 *
 * With `trace` (`{ paths, every }`), each `every`th step's value at each dotted path of the case's
 * state (`built.state`: its world, script, body, mind, senses; a strike's, its duel's), its time first (`rows`), and the
 * names that state holds (`keys`): what a gate or a goal did tick by tick, read by the hub's probe.
 *
 * With `nudge`, a draw of it: its actor's start moved that far, m (`drawnFrom`). With `recipe`, what its bout has in place
 * of the drill's own, from that recipe (`DuelRecipe`): its rules, another foe.
 */
export async function playTrial(trial, value, { hz, prepare, watch, shape, feet, trace, nudge, recipe } = {}) {
  let ended = null, shaped, ticks = 0;
  const footing = feet ? new FeetReader() : null;
  const traced = trace ? { paths: trace.paths, keys: null, rows: [] } : null;
  const seen = (built) => {
    if (traced) {
      const state = built.state ?? built.duel.state;
      traced.keys ??= keysOf(state, 6);
      if (ticks++ % (trace.every ?? 1) === 0) traced.rows.push([+built.world.time.toFixed(4), ...trace.paths.map((path) => traceCell(valueAt(state, path)))]);
    }
    const view = actorView(built); if (view) ended = positionOf(view);
    if (shape) { const actor = actorOf(built); shaped ??= actor ? shapeReader(actor, built.world.hz, SHAPES[shape].pace) : null; shaped?.step(built.world.time, travelling(built, shape)); }
    footing?.take(built.world.time, feetSeen(built));
    watch?.(built);
  };
  const evaluation = EVALUATIONS[trial.drill], cases = evaluation.protocols[trial.protocol], subject = seatedOf(trial, value);
  const made = cases.world([value], trial.condition, cases.engine ?? DEFAULT_ENGINE, [subject]);
  if (isRefused(made)) throw new Error(`${trial.drill}/${trial.protocol} ${trial.name}: ${made.refused}`);
  const given = recipe ? { ...made, recipe: { ...made.recipe, ...recipe(made.recipe) } } : made, world = nudge ? drawnFrom(given, nudge) : given;
  const played = await playCase(world, cases.seconds, (built) => {
    prepare?.(built);
    return cases.read(built, trial.condition);
  }, { ...(hz === undefined ? {} : { hz }), watch: seen });
  if (isRefused(played)) throw new Error(`${trial.drill}/${trial.protocol} ${trial.name}: ${played.refused}`);
  const judge = JUDGES[trial.judge.judge];
  const kept = judge.keep(played.reading, trial.judge.hit), judged = evaluation.outcome?.(played.reading), outcome = judged?.label ?? null, passed = judged?.passed ?? false;
  return { name: trial.name, reading: played.reading, kept, outcome, passed, ended, value: judge.value(kept, outcome, FALL_PRICE), ...(shape ? { shape: shaped?.values() ?? null } : {}), ...(footing ? { feet: feetBrief(footing.read()) } : {}), ...(traced ? { trace: traced } : {}) };
}

/** The mean value of `played` trials that count (a fall not made, a blow whose fixture did not reach its case, does not), null where none does. */
export function meanValue(played) {
  const counted = played.map((one) => one.value).filter((value) => value !== null);
  return counted.length === 0 ? null : counted.reduce((sum, value) => sum + value, 0) / counted.length;
}

/**
 * **The confirmation**: `cell`'s own cases, held out from research, played at each rate of `rates`
 * with `valueOf(trial)` (the subject's value with the candidate's settings), on `play` (`playTrial`
 * by default; a worker pool's in a script). Each rate's mean value, and the worse of them, the one a
 * record is kept on, so a fit to the engine's step at the game's rate is caught at the finer one.
 */
export async function confirm(cell, valueOf, { rates = CONFIRM_RATES, play = playTrial } = {}) {
  const trials = drillTrials(cell, "cell"), unit = JUDGES[cell.readings[0].judge].unit, byRate = {};
  for (const hz of rates) byRate[hz] = meanValue(await Promise.all(trials.map((trial) => play(trial, valueOf(trial), { hz }))));
  const values = Object.values(byRate);
  const worse = values.includes(null) ? null : unit.better === "higher" ? Math.min(...values) : Math.max(...values);
  return { byRate, worse, unit };
}

/**
 * **A body's row of `skill`**: the table's cells of that body and skill, one a loadout the body
 * does it holding; the one cell of `loadout` where it is given.
 */
export function rowOf({ body, skill, loadout }) {
  if (loadout !== undefined) return [cellOf({ body, skill, loadout })];
  const cells = tableCells().filter((one) => one.body === body && one.skill === skill);
  if (cells.length === 0) throw new Error(`the table has no ${skill} on ${body}`);
  return cells;
}

/**
 * **A row confirmed**: each of `cells` confirmed (`confirm`) and the mean of their worse values, the
 * row's, which a record is kept on; null where a cell's is.
 */
export async function confirmRow(cells, valueOf, options = {}) {
  const each = [];
  for (const cell of cells) each.push({ loadout: loadoutKey(cell.loadout), ...await confirm(cell, valueOf, options) });
  const worse = each.some((one) => one.worse === null) ? null : each.reduce((sum, one) => sum + one.worse, 0) / each.length;
  return { cells: each, worse };
}

/**
 * **A subject's value with its skill so set**: a drill subject's mind with the Option of the skill
 * it drills (`value.skill`) given `tuning`, its research tuning over the body's record (the
 * record's network then unread), everything else the cell's: its other Options, its window's
 * settings where `tuning` names none, what it holds. Of several Options of the skill, the one
 * naming the variation its bodies hold (`value.variations`), else the one naming none.
 */
export function withTuning(value, tuning) {
  const held = value.variations?.find((one) => one.startsWith(`${value.skill}/`))?.slice(value.skill.length + 1);
  const options = optionsOf(value.mind, partLookup), ofSkill = options.filter((option) => option.skill?.kind === value.skill);
  const named = ofSkill.filter((option) => option.skill.variation === held), chosen = named.length > 0 ? named : ofSkill.filter((option) => option.skill.variation === undefined);
  if (chosen.length !== 1) throw new Error(`the subject's mind has ${chosen.length} Options of ${value.skill}${held ? ` running ${held}` : ""}, not one`);
  return { ...value, mind: { ...value.mind, options: options.map((option) => option === chosen[0] ? { ...option, skill: { ...option.skill, tuning } } : option) } };
}

/**
 * **A trial's score in a search**, the skill's value graded ([the skill recipe](../docs/recipes/skill.md#a-skills-value)):
 * its value as the cell values it (`playTrial`), a blow that did not land graded below it by how far
 * short of the drill's bar it came (`graded`, the strike drill's `value` term, which training is
 * rewarded by). Any other judge's, its value alone. Null where the trial does not count. Where the
 * trial's actor ended outside where its skill leaves its body (`endsOf`), it scores
 * no better than doing nothing (`NOTHING`): a kick that lands and leaves the kicker down is worth
 * less than one not thrown.
 */
export function searchScore(trial, { value, reading, outcome, ended }) {
  if (value === null) return null;
  const judge = trial.judge.judge, score = judge === "strike" ? graded(value, reading, "hand" in trial.condition ? trial.condition.hand : null, outcome === "landed") : value;
  const ends = endsOf(trial.skill), floor = NOTHING[judge];
  if (floor === undefined || ended === null || ends.includes(ended)) return score;
  return JUDGES[judge].unit.better === "higher" ? Math.min(score, floor) : Math.max(score, floor);
}

/** Whether a trial's `reading` went down: a blow's or a cover's `down`, a move's `fell`, a travel's or a stand's `fellAt`. */
const wentDown = (reading) => !!(reading?.down || reading?.fell) || (reading?.fellAt ?? null) !== null;

/** The place of its target a trial's `reading` says its blow wounded most (`StrikeReading.dealt`), or null where it reads none. */
const metOf = (reading) => Object.entries(reading?.dealt ?? {}).reduce((most, one) => most === null || one[1] > most[1] ? one : most, null)?.[0] ?? null;

/** What a blow's value is made of, from a trial's `reading` (`strikeTrade`): the life it took from its target and the life its striker lost, hp, and its cycle, s; null where the reading holds no blow's trade (another judge's, an action not begun). */
const tradeOf = (reading) => {
  const trade = reading?.dealt && typeof reading.taken === "number" && reading.recovers !== undefined ? strikeTrade(reading) : null;
  return trade ? { dealt: +(trade.net + reading.taken).toFixed(4), taken: +reading.taken.toFixed(4), cycle: +trade.cycle.toFixed(3) } : null;
};

/** How a trial's blow met its mark, from its `reading`'s hit (`StrikeHit`): the strike point's speed, m/s, the cosine between its travel and the surface's normal (`straight`: 1 square on, less a glance), the cosine between that travel and the line from the shoulder to the strike point (`along`: 1 driven down the arm's line, less a sweep across it; a blow low on `straight` and high on `along` is driven straight at a place whose surface faces away, one low on both swings across), how far the elbow was from straight and the chest from upright, rad (`bend`, `lean`), and the touch's closing speed, m/s, its energy, J, and the effective mass on each side of it, kg (`kg` the limb's, `struck` the target's); null where nothing hit the mark. A number the hit does not read is null. */
const HIT = ["speed", "straight", "along", "bend", "lean", "closing", "energy", "kg", "struck"];
const hitOf = (reading) => reading?.hit ? Object.fromEntries(HIT.map((name) => [name, typeof reading.hit[name] === "number" ? +reading.hit[name].toFixed(3) : null])) : null;

/** A played trial as a worker sends it back: its name, outcome, whether its drill passes it and the gates it fell short of where its drill names them (`short`), why its drill last said it waited or was refused or out of its window (`reason`, `StrikeReading.reason`), the place of its target its blow wounded most (`met`, `metOf`) and its limb's nearest approach to its aim (`nearest`, `StrikeReading.nearest`, m), value, what that value is made of (`trade`, `tradeOf`), how its blow met its mark (`hit`, `hitOf`) and search score, where its actor ended (`Position`), and whether it went down (`wentDown`). */
const brief = (trial, played) => ({ name: played.name, outcome: played.outcome, passed: played.passed, short: Array.isArray(played.reading?.short) ? played.reading.short : null, reason: typeof played.reading?.reason === "string" ? played.reading.reason : "", met: metOf(played.reading), nearest: typeof played.reading?.nearest === "number" ? played.reading.nearest : null, value: played.value, trade: tradeOf(played.reading), hit: hitOf(played.reading), score: searchScore(trial, played), ended: played.ended,
  down: wentDown(played.reading), ...("shape" in played ? { shape: played.shape } : {}), ...("feet" in played ? { feet: played.feet } : {}), ...("trace" in played ? { trace: played.trace } : {}) });

/**
 * **Trials played on worker threads**, `count` of them: `play(trial, value, { hz })` as `playTrial`
 * plays it, resolved with its brief (its name, outcome, value, search score and fall), for a
 * search's candidates and `confirm` alike; `terminate` when done.
 */
export function trialPool(count) {
  const pool = workerPool(fileURLToPath(import.meta.url), { drillTrials: true }, count);
  return {
    play: async (trial, value, { hz, shape, feet, trace, nudge } = {}) => {
      const r = await pool.evaluate({ trial, value, hz, shape, feet, trace, nudge });
      if (r.error) throw new Error(`${trial.name}: ${r.error}`);
      return r;
    },
    terminate: () => pool.terminate(),
  };
}

/**
 * **A candidate scored on `trials`**: each played with `valueOf(trial)` at `hz` (the game's rate)
 * on `play` (a `trialPool`'s), the mean search score and value of those that count, how many
 * landed and fell, and each one's brief.
 */
export async function scoreOn(trials, valueOf, { play, hz = 120 }) {
  const each = await Promise.all(trials.map(async (trial) => {
    const played = await play(trial, valueOf(trial), { hz });
    return "score" in played ? played : brief(trial, played);
  }));
  const counted = each.filter((one) => one.score !== null);
  return { score: counted.length === 0 ? null : counted.reduce((sum, one) => sum + one.score, 0) / counted.length, value: meanValue(each),
    landed: each.filter((one) => one.outcome === "landed").length, falls: each.filter((one) => one.down).length, trials: each.length, each };
}

if (!isMainThread && workerData?.drillTrials) {
  parentPort.on("message", async ({ id, x: { trial, value, hz, shape, feet, trace, nudge } }) => {
    let r; try { r = brief(trial, await playTrial(trial, value, { ...(hz === undefined ? {} : { hz }), ...(shape ? { shape } : {}), ...(feet ? { feet } : {}), ...(trace ? { trace } : {}), ...(nudge ? { nudge } : {}) })); } catch (error) { r = { error: String(error?.stack ?? error) }; }
    parentPort.postMessage({ id, r });
  });
}
