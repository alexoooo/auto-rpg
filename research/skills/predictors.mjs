/**
 * **The skills' predictors, fitted** (`Predictor`, `src/skills/framework/predictor/predictor.ts`):
 * of each table of profiles the drills write (the strikes', the back step's and the ways up's),
 * one predictor a skill, fitted over every body, limb and setting its trials were played at.
 *
 *   node research/skills/predictors.mjs [--write]
 *
 * Each outcome (`QUANTITIES`, and each end's share) is fitted by least squares on its trials'
 * columns (`columnsOf`), centred, its weights shrunk toward none (`ridge`): a number's column,
 * standardized, by a penalty of `PENALTIES`, a share of the trials; a category level's, in its own
 * units, by one of `LEVELS`, counted in trials, so a level few trials began at is read nearly as
 * the rest are rather than along a curve of its own through them. The two are chosen by the least
 * error over `FOLDS` folds of its trials, the weights read back in the columns' own units and
 * written at `DIGITS` significant digits. Its trials are taken in the
 * order their table holds them, so a fit again gives the same weights (`tests/skills/predictors.test.mjs`).
 * `--write` writes each table's predictors beside its profiles (`PREDICTOR_TABLES`).
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("../..", import.meta.url));

await import("../../tests/harness/preload-data.mjs");
const { CATEGORIES, END, holdsOf, numbersOf, NUMBERS, QUANTITIES } = await import("../../src/skills/framework/predictor/predictor.ts");
const { asWritten, struckNumbers } = await import("../../src/skills/framework/profile/numbers.ts");
const { modelSpec } = await import("../../src/core/bodies/models.ts");

/** Each table of profiles a predictor table is fitted from, and where its predictors are written: beside it. */
export const PREDICTOR_TABLES = Object.freeze([
  { table: "strikes", from: "assets/skills/strikes/strike-profiles/strike-profiles.json", to: "assets/skills/strikes/strike-predictors.json" },
  { table: "steps", from: "assets/skills/locomotion/step-profiles.json", to: "assets/skills/locomotion/step-predictors.json" },
  { table: "edges", from: "assets/skills/recovery/edge-profiles.json", to: "assets/skills/recovery/edge-predictors.json" },
]);

/** The penalties tried, each a share of the trials' count: how far the weights are shrunk toward none. */
const PENALTIES = Object.freeze([1e-7, 1e-6, 1e-5, 1e-4, 1e-3, 1e-2, 1e-1, 1, 10, 100]);
/** The penalties tried on a category level's columns, in trials: a level of that many trials is shrunk about halfway toward the rest. */
const LEVELS = Object.freeze([1, 3, 10, 30, 100, 300]);
/** How many folds a penalty is chosen over: each trial is in fold its place in its table, modulo this. */
const FOLDS = 5;
/** The significant digits a weight is written at. */
const DIGITS = 7;
/** The columns that vary through a reading (`VARYING`), and the two a category's level bends. */
const START = Object.freeze(["rho", "rho2", "closing", "across"]), BENT = Object.freeze(["rho", "rho2"]);

/** A body's mass, kg, as a trial writes it (`struckNumbers`), by its model's name: a profile names the body that threw it, a predictor reads its numbers. */
const massOf = (() => { const masses = new Map(); return (model) => masses.get(model) ?? masses.set(model, struckNumbers(modelSpec(model)).mass).get(model); })();

/**
 * **A profile's trials as rows**: each its inputs (`numbersOf`: the striker's stature as its
 * profile records it and mass as its model's, what it held; the body struck and what that held;
 * the profile's settings), where the start is (`rho`, the range over the striker's stature, and
 * its velocity), its categories (`CATEGORIES`), and its outcomes by name, each absent where the
 * trial records none.
 */
export function rowsOf(profile) {
  const m = profile.measured, stature = asWritten(m.stature), settings = { hz: m.hz, reaction: m.reaction, rate: m.rate, delay: m.delay };
  return profile.trials.map((trial) => {
    const start = trial.start, struck = start.struck ? { stature: start.struck.stature, mass: start.struck.mass, ...(start.held?.target ? { held: start.held.target } : {}) } : null;
    const striker = { stature, mass: massOf(m.body), ...(start.held?.own ? { held: start.held.own } : {}) };
    const rho = start.range / stature, [closing, across] = start.velocity ?? [0, 0];
    const outcomes = { done: +trial.done, dealt: trial.dealt, taken: trial.taken, seconds: trial.seconds, down: +trial.down,
      ...(trial.recovers === null ? {} : { recovers: trial.recovers }),
      ...Object.fromEntries(Object.entries(trial.exit ?? {}).map(([key, value]) => [`exit.${key}`, value])) };
    return { striker, struck, settings, end: trial.end ?? null,
      values: { rho, rho2: rho * rho, closing, across, ...numbersOf(striker, struck, settings) },
      levels: { phase: start.phase, own: start.postures?.own ?? "standing", target: start.postures?.target ?? "standing", limb: m.limb ?? null, holds: holdsOf(striker.held) },
      outcomes };
  });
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
 * of `PENALTIES` and `LEVELS` that errs least over `FOLDS` folds, then fitted on every row at
 * them; and that pair, in words.
 */
function ridge(xs, ys, p, level) {
  const n = xs.length, folds = Array.from({ length: FOLDS }, () => ({ a: new Float64Array(p * p), b: new Float64Array(p), rows: [] }));
  xs.forEach((x, i) => {
    const fold = folds[i % FOLDS];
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
 * **The predictor of `skill`'s `profiles`** in `table` (`Predictor`): its columns over every
 * trial (`columnsOf`), each outcome its rows record fitted on the rows that record it
 * (`ridge`), and each end its not-done trials came to rest at, as a share of every trial.
 */
export function fitPredictor(table, skill, profiles) {
  const rows = profiles.flatMap(rowsOf), columns = columnsOf(rows), p = columns.length;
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
    const { weights: w, penalty } = ridge(having.map((i) => standard[i]), ys, p, level);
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
    predictor: { skill, table, limbs: [...new Set(profiles.map((profile) => profile.measured.limb).filter((limb) => limb !== undefined))].sort(),
      bodies: distinct(rows.map((row) => row.striker)), struck: distinct(rows.flatMap((row) => row.struck ? [row.struck] : [])),
      settings: distinct(profiles.map(({ measured: { hz, reaction, rate, delay } }) => ({ hz, reaction, ...(rate === undefined ? {} : { rate }), ...(delay === undefined ? {} : { delay }) }))),
      postures: [...postures].map(([key, count]) => [...key.split(" "), count]),
      span: { rho: extent("rho"), closing: extent("closing"), across: extent("across"), mean: [mean2("closing"), mean2("across")] },
      columns: columns.map((column) => column.name), weights, trials: rows.length },
    penalties,
  };
}

/** **A table's predictors** (`Predictors`) fitted from its profiles at `from`, one a skill in the order its profiles first name each; with each outcome's penalty, to say. */
export function fitTable({ table, from }) {
  const profiles = JSON.parse(readFileSync(join(ROOT, from), "utf8")).profiles, skills = [...new Set(profiles.map((profile) => profile.measured.skill))];
  const fits = skills.map((skill) => fitPredictor(table, skill, profiles.filter((profile) => profile.measured.skill === skill)));
  return { predictors: fits.map((fit) => fit.predictor), penalties: fits.map((fit) => fit.penalties) };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const write = process.argv.includes("--write");
  const { commitOf } = await import("../../scripts/build-identity.mjs");
  for (const asked of PREDICTOR_TABLES) {
    const { predictors, penalties } = fitTable(asked);
    const text = JSON.stringify({ from: { commit: commitOf(), date: new Date().toISOString().slice(0, 10), tables: [asked.from] }, predictors });
    console.log(`${asked.table}: ${predictors.length} predictors, ${text.length} bytes`);
    predictors.forEach((one, k) => console.log(`  ${one.skill}: ${one.trials} trials, ${one.columns.length} columns, penalties ${Object.entries(penalties[k]).map(([name, penalty]) => `${name} ${penalty}`).join(", ")}`));
    if (write) writeFileSync(join(ROOT, asked.to), `${text}\n`);
  }
}
