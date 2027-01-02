/**
 * **The skills' predictors, fitted from forks of fights** (`Predictor`,
 * `src/skills/framework/predictor/predictor.ts`): of each table the game reads (the strikes', the
 * back step's and the ways up's, `PREDICTOR_TABLES`), one predictor a skill, fitted on the forks of
 * the banks of `PREDICTOR_BANKS` (`bank.mjs`, `fork-bank.mjs`): each fork of an Option that is an
 * act of the skill a row (`forkRowsOf`), held to the end of its run. A skill a bank forks that its
 * table lacks enters it; a skill no bank forked keeps its predictor as the table holds it, and the
 * table says so (`kept`).
 *
 *   node research/skills/predictors.mjs [--write] [--entrant <entrant>]
 *
 * A hub task forks its own entrant's bank. With --entrant, fit only from that matchup,
 * preserving predictors it never forked and leaving tables it did not change untouched.
 *
 * Each outcome (`QUANTITIES`, and each end's share) is fitted by least squares on its rows'
 * columns (`columnsOf`), centred, its weights shrunk toward none (`ridge`): a number's column,
 * standardized, by a penalty of `PENALTIES`, a share of the rows; a category level's, in its own
 * units, by one of `LEVELS`, counted in rows, so a level few rows began at is read nearly as the
 * rest are rather than along a curve of its own through them. The two are chosen by the least
 * error over `FOLDS` folds, each a state's forks together (`fold`), the weights read back in the
 * columns' own units and written at `DIGITS` significant digits. `--write` writes each table, past
 * the gate on the look at each skill whose predictor it changes, on each body that threw its forks
 * (`requireLooks`).
 */
import { readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { readData, writeData } from "../../scripts/data-file.mjs";
import { sizeOf } from "../minds/compact.mjs";

const ROOT = fileURLToPath(new URL("../..", import.meta.url));
const hypot = Math.hypot;

await import("../../tests/harness/preload-data.mjs");
const { CATEGORIES, END, holdsOf, numbersOf, NUMBERS, QUANTITIES } = await import("../../src/skills/framework/predictor/predictor.ts");
const { measuredBody } = await import("../../src/skills/framework/profile/measured-body.ts");
const { asWritten, startVelocity, trialExit } = await import("../../src/skills/framework/profile/numbers.ts");
const { skillsOf } = await import("../../src/minds/option/assembly/skills.ts");
const { optionsOf } = await import("../../src/minds/option/assembly/config.ts");
const { partLookup } = await import("../../src/app/catalog.ts");
const { limbAction } = await import("../../src/minds/option/options/strike-kinds.ts");
const { strikeSkill, techniqueSkill } = await import("../../src/skills/framework/profile/lookup.ts");
const { BACK_STEP_PART } = await import("../../src/skills/locomotion/back-step/index.ts");
const { bankFor, gameOf } = await import("../minds/record.mjs");
const { EVALUATIONS } = await import("../../src/app/node/evaluation.ts");
const { asMeasured, frontOf, senseMeasured } = await import("../../src/core/bodies/front.ts");
const { characterSkills, modelHoldingChecked } = await import("../../src/core/bodies/models.ts");
const { COMMAND_DELAY, PHYSICS_HZ } = await import("../../src/core/world/world.ts");

/** Each table of predictors the game reads, and its asset. */
export const PREDICTOR_TABLES = Object.freeze([
  { table: "strikes", to: "assets/skills/strikes/strike-predictors.bin" },
  { table: "steps", to: "assets/skills/locomotion/step-predictors.bin" },
  { table: "edges", to: "assets/skills/recovery/edge-predictors.bin" },
]);

/** The penalties tried, each a share of the trials' count: how far the weights are shrunk toward none. */
const PENALTIES = Object.freeze([1e-7, 1e-6, 1e-5, 1e-4, 1e-3, 1e-2, 1e-1, 1, 10, 100]);
/** The penalties tried on a category level's columns, in trials: a level of that many trials is shrunk about halfway toward the rest. */
const LEVELS = Object.freeze([1, 3, 10, 30, 100, 300]);
/** How many folds a penalty is chosen over: each row is in the fold of its state (`fold`), modulo this. */
const FOLDS = 5;
/** The significant digits a weight is written at. */
const DIGITS = 7;
/** The columns that vary through a reading (`VARYING`), and the two a category's level bends. */
const START = Object.freeze(["rho", "rho2", "closing", "across"]), BENT = Object.freeze(["rho", "rho2"]);

/** The kinds of Option that run a ground technique and read its predictor (`groundWay`). */
const GROUND = new Set(["way-up", "flattening", "brace-tumbling"]);
/** The lies a body comes to rest on, flat: where a flatten is done (`FLATTEN`). */
const LIES = Object.freeze(["back", "front", "left", "right"]);

/**
 * **What each Option of a Mind of `mind` on a body of `spec` is an act of**, by the Option's name
 * as a fork names it (`fork-bank.mjs`): the table its predictor is in, the skill it asks for, the
 * limb it is thrown with, as it was measured (`asMeasured`, `OutcomeModel.act`) and the settings it asks at, of the Mind's
 * `settings` (`Settings`); and whether a run of it was done; null for an Option no predictor
 * reads. A strike is named for its action and limb (`straight-punch hand.right`, its support after
 * it), its skill as the body holds it (`strikeSkill`), done where it dealt any life; the back step
 * for its skill as the body holds it (`BACK_STEP_PART`, `techniqueSkill`), done where it ended up: an action that aims at nothing is no strike. A ground technique's Option is asked at the
 * world's rate (`edgeExpected`), done where its Option ended of itself: a way up, named for its technique, where the body is then
 * where its edge from where it began goes; a flatten, where it lies flat; a brace while tumbling,
 * there. Its skill is the technique as the body holds it (`techniqueSkill`).
 */
export function actsOf(spec, mind, settings) {
  const { executors, actions } = skillsOf(partLookup, spec, optionsOf(mind, partLookup)), acts = new Map();
  const aims = (action) => partLookup.of("executor", executors.find((one) => one.name === action.executor)).aims;
  for (const action of actions.filter(aims)) for (const limb of action.effectors)
    acts.set(`${action.name} ${limb}`, { table: "strikes", skill: strikeSkill(spec, executors, limbAction(action, limb)), limb: asMeasured(frontOf(spec), limb), settings, done: (run) => run.dealt > 0 });
  acts.set("back step", { table: "steps", skill: techniqueSkill(spec, BACK_STEP_PART.defaults), limb: null, settings, done: (run) => run.to !== null && !downAt(run.to.posture) });
  const { rate: _, ...ground } = settings, over = (run) => run.ended === "over" && run.to !== null;
  for (const option of optionsOf(mind, partLookup)) {
    const technique = GROUND.has(option.kind) ? option.skill : null, part = technique && partLookup.of("technique", technique);
    if (!part?.edges) continue;
    const act = (name, done) => acts.set(name, { table: "edges", skill: techniqueSkill(spec, technique), limb: null, settings: ground, done: (run) => over(run) && done(run) });
    if (option.kind === "way-up") act(technique.kind, (run) => part.edges.some((edge) => edge.from === run.from.posture && edge.to === run.to.posture));
    else if (option.kind === "flattening") act(technique.kind, (run) => LIES.includes(run.to.posture));
    else if (option.kind === "brace-tumbling") act("brace while tumbling", () => true);
  }
  return (name) => acts.get(name.replace(/ \(.*$/, "")) ?? null;
}

/** A body's posture as a fork's run writes where it stands (`run.to.posture`): none but standing is down. */
const downAt = (posture) => posture !== "standing";

/**
 * **A bank's forks of `skill` as rows**: each fork of an Option that is an act of it
 * (`actOf`, by the Option's name, `actsOf`), held to the end of its run (`fork-bank.mjs`,
 * `rollout`'s `run`), once a state, nudge and Option; between the body of its line's side and its
 * foe's (`sideOf`, `boutSides`; each `BodySpec` on the row, `own` and `foe`), at the settings its act
 * is asked at. A line forked with a skill added (`added`) gives only that skill's forks. A row is
 * its inputs (`numbersOf`: the striker's numbers, the body struck's, the settings), where its start
 * is (`rho`, the range over the striker's stature, and its velocity), its categories
 * (`CATEGORIES`), and its outcomes by name, each absent where its run recorded none. A striker with its right foot ahead gives
 * its row as the mirror image it is read as (`asMeasured`).
 *
 * Its start is where the run began (`run.from`): the range centre to centre as a Mind asks a strike
 * at (`apart`), the velocity closing and across (`startVelocity`), the phase, the body's posture and
 * the foe's (as its Mind read it, `predicted.reading`); a ground technique's, as its Option asks
 * (`groundStart`), only where the body lay, no foe and no range. Its outcomes are what the run did:
 * the life it dealt and took, in hit points (a run's shares of each body's life); its seconds,
 * decision to decision, as its Mind runs it; whether it ended down; where it left the two
 * (`trialExit`: the range head to head, whether they stood as far apart, else by how much further;
 * and of a step, how much further by its own steps alone, the foe kept
 * where it began, `own`, and whether the foe was striking); whether it was done (`actsOf`), and,
 * a ground technique not done, the posture it ended in (`end`). A run cut at the fork's end or the bout's verdict ends
 * nowhere: it has no exit, no end and is not read as down. A fork does not see its limb come back
 * after its run (`recovers`): what its Option runs is its run, and what runs after is the next
 * Option's. Each row is in the fold its state is in (`fold`), so a state's nudges are held out
 * together, and says whether its Mind took it there (`picked`).
 */
export function forkRowsOf(lines, skill, sideOf = boutSides()) {
  const seen = new Set(), rows = [];
  for (const line of lines) for (const fork of line.forks) {
    const { actOf, own, foe } = sideOf(line), act = actOf(fork.name), run = fork.run, key = `${line.file} ${fork.trial} ${fork.name}`;
    if (!act || act.skill !== skill || !run || line.added && line.added !== act.skill || seen.has(key)) continue;
    seen.add(key);
    const striker = measuredBody(own), target = measuredBody(foe), from = run.from, to = run.to, at = from.foe, lying = act.table === "edges", struck = lying ? null : target, settings = act.settings;
    const front = lying ? "left" : frontOf(own), [closing, turned] = at && !lying ? startVelocity({ x: at.x - from.x, z: at.z - from.z }, { x: from.vx - at.vx, z: from.vz - at.vz }) : [0, 0], across = senseMeasured(front) * turned;
    const sway = act.table === "steps" && to ? { ...at ? { own: asWritten(hypot(to.x - at.x, to.z - at.z) - hypot(from.x - at.x, from.z - at.z)) } : {}, striking: +(to.phase === "striking") } : {};
    const exit = to && !lying ? { ...trialExit({ range: to.range, apart: to.apart }, from.apart), ...sway } : {};
    const done = act.done(run), rho = lying ? 0 : from.apart / striker.stature;
    rows.push({ striker, struck, own, foe, settings, end: lying && !done && to ? to.posture : null, fold: drawn(line.file), picked: !!line.pick && line.pick[2] === fork.name,
      values: { rho, rho2: rho * rho, closing, across, ...numbersOf(striker, struck, settings) },
      levels: lying ? { phase: "clear", own: from.posture, target: "none", limb: null, holds: holdsOf(striker.held) }
        : { phase: from.phase, own: from.posture, target: asMeasured(front, fork.predicted?.reading?.foePosture ?? "standing"), limb: act.limb, holds: holdsOf(striker.held) },
      outcomes: { done: +done, dealt: run.dealt * foe.wounds.hp.value, taken: run.taken * own.wounds.hp.value, seconds: run.seconds,
        ...to ? { down: +downAt(to.posture) } : {}, ...Object.fromEntries(Object.entries(exit).map(([name, value]) => [`exit.${name}`, value])) } });
  }
  return rows;
}

/**
 * **Each side of a bank's line as its bout played it** (`{ actOf, own, foe }`): the acts of the
 * side's Mind on its body (`actsOf`, at the Mind's settings: the world's rate and command delay,
 * its looks a second), and its body and its foe's (`BodySpec`, holding any variations it names,
 * `+skill/variation`), each entrant as the tournament makes it from the bout's key
 * (`<protocol>/<index>/<left> v <right>`), once.
 */
export function boutSides() {
  const made = new Map();
  const entrant = (id) => {
    if (!made.has(id)) {
      const subject = EVALUATIONS.tournament.subjects([id])[0], { model, loadout, mind } = subject.value, spec = modelHoldingChecked(model, loadout, undefined, characterSkills(model, subject.variations));
      if (spec.refused) throw new Error(`${id}: ${spec.refused}`);
      made.set(id, { spec, actOf: actsOf(spec, mind, { hz: PHYSICS_HZ.value, reaction: null, rate: mind.rate ?? PHYSICS_HZ.value, delay: COMMAND_DELAY.value }) });
    }
    return made.get(id);
  };
  return (line) => {
    const [left, right] = line.key.split("/").slice(2).join("/").split(" v "), own = entrant(line.side === "left" ? left : right), foe = entrant(line.side === "left" ? right : left);
    return { actOf: own.actOf, own: own.spec, foe: foe.spec };
  };
}

/** A number drawn from `name`: the same for the same name (FNV-1a), as `fork-bank.mjs` orders its states. */
const drawn = (name) => { let h = 2166136261; for (const c of name) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return h; };

/**
 * **A bank's forked lines** (`fork-bank.mjs`'s `runs.jsonl` in `folder`), those forked on one game
 * alone (`gameOf`): `game`, else the last line's, the newest the bank was forked on.
 */
export function forkLinesIn(folder, game = null) {
  const commit = basename(folder), lines = readFileSync(join(folder, "runs.jsonl"), "utf8").split("\n").filter(Boolean).map((text) => JSON.parse(text));
  const on = game ?? (lines.length ? gameOf(lines.at(-1), commit) : null);
  return lines.filter((line) => gameOf(line, commit) === on);
}

/**
 * **The columns `rows` are fitted on**, by name (`factorsOf`): the constant, where the start is,
 * each number and its slope and bend in `rho` where it varies, each level of a category the rows
 * hold more than one of, and each such level's
 * slope and bend in `rho` and its slope in each number that varies (`by`, the number it is a slope
 * in; `level` and `is`, the level's own column's name and value); each with its value on each row. A column the
 * same on every row says nothing the constant does not, and is left out.
 */
function columnsOf(rows) {
  const varies = (of) => rows.some((row) => of(row) !== of(rows[0]));
  const columns = [{ name: "", of: () => 1 }], numbers = NUMBERS.filter((name) => varies((row) => row.values[name]));
  for (const name of [...START, ...NUMBERS]) columns.push({ name, of: (row) => row.values[name] });
  for (const name of numbers) for (const bent of BENT) columns.push({ name: `${bent} ${name}`, of: (row) => row.values[bent] * row.values[name] });
  for (const category of CATEGORIES) {
    const levels = [...new Set(rows.map((row) => row.levels[category]).filter((level) => level !== null))].sort();
    if (levels.length < 2) continue;
    for (const level of levels) {
      const is = (row) => row.levels[category] === level ? 1 : 0, own = `${category}=${level}`;
      columns.push({ name: own, of: is });
      for (const bent of BENT) columns.push({ name: `${bent} ${own}`, of: (row) => row.values[bent] * is(row) });
      for (const by of numbers) columns.push({ name: `${by} ${own}`, of: (row) => row.values[by] * is(row), by, level: own, is });
    }
  }
  return columns.filter((column, k) => k === 0 || varies(column.of));
}

/** `a` x = `b` for a symmetric positive definite `a` (p by p, row-major), by Cholesky. */
function solve(a, b, p) {
  const l = new Float64Array(p * p);
  for (let i = 0; i < p; i++) for (let j = 0; j <= i; j++) {
    let sum = a[i * p + j];
    for (let k = 0; k < j; k++) sum -= l[i * p + k] * l[j * p + k];
    l[i * p + j] = i === j ? Math.sqrt(Math.max(sum, 1e-300)) : sum / l[j * p + j];
  }
  const y = new Float64Array(p), x = new Float64Array(p);
  for (let i = 0; i < p; i++) { let sum = b[i]; for (let k = 0; k < i; k++) sum -= l[i * p + k] * y[k]; y[i] = sum / l[i * p + i]; }
  for (let i = p - 1; i >= 0; i--) { let sum = y[i]; for (let k = i + 1; k < p; k++) sum -= l[k * p + i] * x[k]; x[i] = sum / l[i * p + i]; }
  return x;
}

/**
 * **The weights of `ys` on `xs`** (centred rows, the constant first; a number's column
 * standardized, a level's, as `level` marks it, in its own units), shrunk by the pair of penalties
 * of `PENALTIES` and `LEVELS` that errs least over `FOLDS` folds (each row in the fold `at` says,
 * modulo `FOLDS`), then fitted on every row at them; and that pair, in words.
 */
function ridge(xs, ys, p, level, at) {
  const n = xs.length, folds = Array.from({ length: FOLDS }, () => ({ a: new Float64Array(p * p), b: new Float64Array(p), rows: [] }));
  xs.forEach((x, i) => {
    const fold = folds[at[i] % FOLDS];
    fold.rows.push(i);
    for (let r = 0; r < p; r++) { fold.b[r] += x[r] * ys[i]; for (let c = 0; c < p; c++) fold.a[r * p + c] += x[r] * x[c]; }
  });
  const whole = { a: new Float64Array(p * p), b: new Float64Array(p) };
  for (const fold of folds) { for (let k = 0; k < p * p; k++) whole.a[k] += fold.a[k]; for (let k = 0; k < p; k++) whole.b[k] += fold.b[k]; }
  const fit = (a, b, { penalty, levels }, count) => { const shrunk = Float64Array.from(a); for (let k = 1; k < p; k++) shrunk[k * p + k] += level[k] ? levels : penalty * count; return solve(shrunk, b, p); };
  let best = null;
  for (const penalty of PENALTIES) for (const levels of level.includes(true) ? LEVELS : LEVELS.slice(0, 1)) {
    let error = 0;
    for (const fold of folds) {
      if (!fold.rows.length) continue;
      const a = whole.a.map((v, k) => v - fold.a[k]), b = whole.b.map((v, k) => v - fold.b[k]), w = fit(a, b, { penalty, levels }, n - fold.rows.length);
      for (const i of fold.rows) { let at = 0; for (let k = 0; k < p; k++) at += w[k] * xs[i][k]; error += (at - ys[i]) ** 2; }
    }
    if (!best || error < best.error) best = { penalty, levels, error };
  }
  return { weights: fit(whole.a, whole.b, best, n), penalty: level.includes(true) ? `${best.penalty}/${best.levels}` : `${best.penalty}` };
}

/** `x` at `DIGITS` significant digits, a negative zero as none. */
const written = (x) => Number(x.toPrecision(DIGITS)) || 0;

/** Distinct values by their JSON, in the order first met. */
const distinct = (values) => [...new Map(values.map((value) => [JSON.stringify(value), value])).values()];

/**
 * **The predictor of `skill` fitted on `rows`** in `table` (`Predictor`, `forkRowsOf`'s): its columns over every row (`columnsOf`), each outcome its rows record fitted
 * on the rows that record it (`ridge`), and each end its rows came to rest at not done, as a share
 * of every row. Its limbs, bodies and settings are those its rows were played with.
 */
export function fitRows(table, skill, rows) {
  const columns = columnsOf(rows), p = columns.length;
  // A level's slope in a number is fitted as the number's own standard score on its level's rows (`slopes`), so it is shrunk as a level is, and moves the level's own column back in its units.
  const level = columns.map((column) => column.name.includes("=")), slopes = columns.map((column) => {
    if (!column.by) return null;
    const values = rows.map((row) => row.values[column.by]), centre = values.reduce((sum, x) => sum + x, 0) / values.length;
    return { centre, spread: Math.sqrt(values.reduce((sum, x) => sum + (x - centre) ** 2, 0) / values.length) || 1, level: columns.findIndex((one) => one.name === column.level) };
  });
  const raw = rows.map((row) => Float64Array.from(columns, (column, k) => { const slope = slopes[k]; return slope ? (row.values[column.by] - slope.centre) / slope.spread * column.is(row) : column.of(row); }));
  const mean = new Float64Array(p), sd = new Float64Array(p).fill(1);
  for (let k = 1; k < p; k++) {
    let sum = 0; for (const x of raw) sum += x[k]; mean[k] = sum / raw.length;
    if (level[k]) continue;
    let squares = 0; for (const x of raw) squares += (x[k] - mean[k]) ** 2; sd[k] = Math.sqrt(squares / raw.length) || 1;
  }
  const standard = raw.map((x) => Float64Array.from(x, (v, k) => k === 0 ? 1 : (v - mean[k]) / sd[k]));
  const ends = [...new Set(rows.map((row) => row.end).filter((end) => end !== null))].sort();
  const outcomes = [...QUANTITIES.filter((name) => rows.some((row) => row.outcomes[name] !== undefined)), ...ends.map((end) => `${END}${end}`)];
  const weights = {}, penalties = {};
  for (const name of outcomes) {
    const having = rows.flatMap((row, i) => (name.startsWith(END) ? true : row.outcomes[name] !== undefined) ? [i] : []);
    if (having.length < 2) continue;
    const ys = having.map((i) => name.startsWith(END) ? +(rows[i].end === name.slice(END.length)) : rows[i].outcomes[name]);
    const { weights: w, penalty } = ridge(having.map((i) => standard[i]), ys, p, level, having.map((i) => rows[i].fold));
    // In the columns' own units: each weight over its column's spread, the constant less what the means bring; a level's slope over its number's spread, its level less what the number's centre brings.
    const own = Float64Array.from(w, (v, k) => k === 0 ? v : v / sd[k]);
    for (let k = 1; k < p; k++) own[0] -= own[k] * mean[k];
    for (let k = 1; k < p; k++) { const slope = slopes[k]; if (slope) { own[slope.level] -= own[k] * slope.centre / slope.spread; own[k] /= slope.spread; } }
    weights[name] = Array.from(own, written); penalties[name] = penalty;
  }
  const extent = (key) => { const values = rows.map((row) => row.values[key]); return [written(Math.min(...values)), written(Math.max(...values))]; };
  const mean2 = (key) => written(rows.reduce((sum, row) => sum + row.values[key], 0) / rows.length);
  const postures = new Map();
  for (const row of rows) { const key = `${row.levels.own} ${row.levels.target}`; postures.set(key, (postures.get(key) ?? 0) + 1); }
  return {
    predictor: { skill, table, limbs: [...new Set(rows.map((row) => row.levels.limb).filter((limb) => limb !== null))].sort(),
      bodies: distinct(rows.map((row) => row.striker)), struck: distinct(rows.flatMap((row) => row.struck ? [row.struck] : [])),
      settings: distinct(rows.map(({ settings: { hz, reaction, rate, delay } }) => ({ hz, reaction, ...(rate === undefined ? {} : { rate }), ...(delay === undefined ? {} : { delay }) }))),
      postures: [...postures].map(([key, count]) => [...key.split(" "), count]),
      span: { rho: extent("rho"), closing: extent("closing"), across: extent("across"), mean: [mean2("closing"), mean2("across")] },
      columns: columns.map((column) => column.name), weights, trials: rows.length },
    penalties,
  };
}

/**
 * **The matchups whose banks' forks the predictors are fitted on** (`bank.mjs`, `fork-bank.mjs`),
 * each its entrants (one for a mirror): its newest bank's, on the newest game it was forked on
 * (`forkLinesIn`).
 */
export const PREDICTOR_BANKS = Object.freeze([
  ["option-tuned/man/empty,empty"],
  ["option-tuned/man/empty,empty+straight-punch/head"],
  ["option-tuned/man/empty,empty+low-kick/swing"],
  ["option-tuned/man/empty,empty+back-step/retreat"],
  ["option-tuned/man/empty,sword+sword/slash"],
  ["option-tuned/man/empty,sword+sword/over"],
  ["option-tuned/man/empty,sword+sword/arc"],
]);

/** **The skills of `table` the forks of `lines` hold**, each a fork of an act of it (`actsOf`) that ran, in the order first forked. */
function forkedSkills(lines, table, sideOf) {
  const skills = new Set();
  for (const line of lines) for (const fork of line.forks) { const act = fork.run && sideOf(line).actOf(fork.name); if (act?.table === table && (!line.added || line.added === act.skill)) skills.add(act.skill); }
  return [...skills];
}

/**
 * **Each table's predictors** (`Predictors`, `fitRows`): of each skill the table in place holds, in
 * its order, then each the banks fork that it lacks (`forkedSkills`), the forks of every bank of
 * `PREDICTOR_BANKS` (`forkRowsOf`), pooled; a skill no bank forked kept as the table holds it. Where they came from: each bank, its commit and the game its
 * forks were on; and the skills kept, with where they were fitted from.
 */
export function fitTables(entrant) {
  const matchups = entrant === undefined ? PREDICTOR_BANKS : PREDICTOR_BANKS.filter((bank) => bank.includes(entrant));
  if (!matchups.length) throw new Error(`no predictor bank for ${entrant}`);
  const banks = matchups.map((entrants) => {
    const ids = EVALUATIONS.tournament.subjects(entrants).map((one) => one.id), folder = bankFor([ids[0], ids[1] ?? ids[0]]), lines = forkLinesIn(folder);
    return { matchup: ids.join(" v "), bodies: entrants.map((id) => id.split("/")[1]), bank: basename(folder), game: lines.length ? gameOf(lines.at(-1), basename(folder)) : null, lines };
  });
  const sideOf = boutSides(), from = banks.map(({ matchup, bank, game }) => ({ matchup, bank, game }));
  return PREDICTOR_TABLES.map(({ table, to }) => {
    const held = readData(join(ROOT, to));
    const inPlace = new Map(held.predictors.map((one) => [one.skill, one]));
    const skills = [...new Set([...inPlace.keys(), ...banks.flatMap(({ lines }) => forkedSkills(lines, table, sideOf))])];
    const changed = [], fits = skills.flatMap((skill) => {
      const forked = banks.map((bank) => ({ bank, rows: forkRowsOf(bank.lines, skill, sideOf) })).filter(({ rows }) => rows.length), rows = forked.flatMap(({ rows }) => rows);
      if (rows.length < 2) return inPlace.has(skill) ? [{ predictor: inPlace.get(skill), penalties: null }] : [];
      const fit = fitRows(table, skill, rows);
      // A predictor fitted again to what is in place prices nothing new: only a changed one needs its look.
      if (JSON.stringify(fit.predictor) !== JSON.stringify(inPlace.get(skill))) for (const { bank } of forked) for (const body of bank.bodies) changed.push({ body, skill });
      return [fit];
    });
    const kept = fits.filter((fit) => fit.penalties === null).map((fit) => fit.predictor.skill);
    // Preserve the provenance of the last fit too when its skills are kept for the first time.
    const previous = kept.every((skill) => held.from.kept?.skills.includes(skill)) ? held.from.kept?.from : held.from;
    return { table, to, banks: from, changed, kept: kept.length ? { skills: kept, from: previous } : null, predictors: fits.map((fit) => fit.predictor), penalties: fits.map((fit) => fit.penalties) };
  });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const { values: { write, entrant } } = parseArgs({ options: { write: { type: "boolean" }, entrant: { type: "string" } } });
  const { requireLooks } = await import("../look-gate.mjs");
  const { commitOf } = await import("../../scripts/build-identity.mjs");
  const date = new Date().toISOString().slice(0, 10);
  const tables = fitTables(entrant);
  if (entrant !== undefined && !tables.some((table) => table.penalties.some(Boolean))) throw new Error(`no fit from ${entrant}'s forks`);
  for (const asked of tables) {
    if (entrant !== undefined && !asked.changed.length) continue;
    const { predictors, penalties } = asked;
    const made = { from: { commit: commitOf(), date, banks: asked.banks, ...asked.kept ? { kept: asked.kept } : {} }, predictors };
    console.log(`${asked.table}: ${predictors.length} predictors, ${sizeOf(made)} bytes${asked.kept ? `; kept as they were: ${asked.kept.skills.join(", ")}` : ""}`);
    predictors.forEach((one, k) => penalties[k] && console.log(`  ${one.skill}: ${one.trials} forks, ${one.columns.length} columns, penalties ${Object.entries(penalties[k]).map(([name, penalty]) => `${name} ${penalty}`).join(", ")}`));
    if (write) requireLooks(asked.changed);
    if (write) writeData(join(ROOT, asked.to), made);
  }
}
