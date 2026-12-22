/**
 * **The measured pressure** (`PressureModel`, `src/minds/option/predictions/exchange/pressure-model.ts`;
 * `assets/minds/foe-pressure.json`): what a foe's fighting took from a body in the hub's rated bouts, as one model of every
 * pair of bodies they hold, so a pair never fought together is read from the bouts each body fought. Its moments are the
 * record's (`rowMomentsOf`, `rows.mjs`): how the two stood and moved, what the foe was doing, and the life lost by each of
 * `PRESSURE_HORIZONS` s after.
 *
 * The model is a forest a phase, reading the horizon as a feature (`fitPressure`): a phase's of its
 * moments, and `any` of all of them (the foe doing anything), so the Mind reads either; a phase of
 * fewer than `FEWEST` moments is not fitted, and the Mind prices it by its strikes' rate.
 */
import { scoreOf } from "./score.mjs";
import { COMPACT, keyed, keyedSquared, nearAll } from "./compact.mjs";
import { PRESSURE_HORIZONS } from "./rows.mjs";
import { PRESSURE_FEATURES, pressureFeatures } from "../../src/minds/option/predictions/exchange/pressure-model.ts";

/** The fewest moments a phase is fitted from. */
const FEWEST = 200;
/** The trees: as many, as deep, at least so many moments a leaf, so shrunk, each on a share of the moments, each feature cut in up to so many bins. */
const TREES = Object.freeze({ ...COMPACT, minLeaf: 100, lambda: 50, subsample: .5, colsample: 1, bins: 255 });

/**
 * **What a measured pressure already made reads of `moments` held out** (`phases`, as the asset
 * keeps them; `at(trees, x)` reads one, `treesAt`): each phase's held-out mean squared error and R²
 * a horizon, said through `say` as `fitPressure` says its own, so the two are read on the same moments.
 * It gives its `score` (`scoreOf`): its squared error over every held-out moment and horizon, each
 * read by its phase's model or else `any`'s, against a constant's, each horizon's held-out mean; and
 * the moments it read (`rows`).
 */
export function readPressure(phases, moments, at, say = console.log) {
  const held = moments.filter((one) => one.held), modelOf = (one) => phases[one.phase] ?? phases.any;
  let model = 0, naive = 0;
  PRESSURE_HORIZONS.forEach((_, k) => {
    const mean = held.reduce((sum, one) => sum + one.lost[k], 0) / held.length;
    for (const one of held) {
      const made = modelOf(one), read = made ? at(made.models[k], pressureFeatures(one.striker, one.struck, one.range, one.velocity)) : mean;
      model += (read - one.lost[k]) ** 2; naive += (mean - one.lost[k]) ** 2;
    }
  });
  for (const [phase, made] of Object.entries(phases)) {
    const rows = (phase === "any" ? moments : moments.filter((one) => one.phase === phase)).filter((one) => one.held);
    if (!rows.length) { say(`${phase}: none held out`); continue; }
    const idx = rows.map((_, i) => i), x = rows.map((one) => pressureFeatures(one.striker, one.struck, one.range, one.velocity));
    say(`${phase}: ${rows.length} held out; a horizon, mean squared error (R²): ${PRESSURE_HORIZONS.map((h, k) => {
      const pred = x.map((one) => at(made.models[k], one)), y = rows.map((one) => one.lost[k]);
      return `${h} s ${mse(idx, pred, y).toExponential(2)} (${r2(idx, pred, y).toFixed(3)})`;
    }).join(", ")}`);
  }
  return { score: scoreOf(model, naive), rows: held.length };
}

/**
 * **Fit every phase at once** of `moments` (`rowMomentsOf`): each phase of at least `FEWEST`, and
 * `any`, of them all (a moment counted under its phase and again under `any`), its place among
 * them a feature after the moment's (`PRESSURE_FEATURES`), and the horizon after that
 * (`keyedSquared`): one forest of the life lost by each horizon. Gives each phase's ranges and
 * place, the forest, and how many moments were fitted and held out.
 */
export async function fitPressure(moments, say = console.log, grow = {}) {
  const F = PRESSURE_FEATURES.length, kinds = [...new Set(moments.map((one) => one.phase))].sort();
  const fitted = kinds.filter((phase) => {
    const n = moments.filter((one) => one.phase === phase).length;
    if (n < FEWEST) say(`${phase}: ${n} moments, fewer than ${FEWEST}: not fitted`);
    return n >= FEWEST;
  });
  const names = [...fitted, "any"], rows = moments.flatMap((one) => [...fitted.includes(one.phase) ? [{ ...one, as: one.phase }] : [], { ...one, as: "any" }]);
  const X = new Float64Array(rows.length * (F + 1));
  rows.forEach((one, i) => { X.set(pressureFeatures(one.striker, one.struck, one.range, one.velocity), i * (F + 1)); X[i * (F + 1) + F] = names.indexOf(one.as); });
  const train = rows.flatMap((one, i) => one.held ? [] : [i]);
  if (!train.length || train.length === rows.length) throw new Error(`the pressure's fit needs moments both fitted and held out: ${train.length} of ${rows.length}`);
  const [lost] = await keyedSquared(X, F + 1, train, PRESSURE_HORIZONS, [(k, i) => rows[i].lost[k]], () => 1, { ...TREES, ...grow });
  const phases = Object.fromEntries(names.map((phase, key) => {
    const of = rows.filter((one) => one.as === phase);
    return [phase, { ranges: of.reduce(([low, high], one) => [Math.min(low, round(one.range)), Math.max(high, round(one.range))], [Infinity, -Infinity]), key }];
  }));
  say(`${moments.filter((one) => !one.held).length} moments fitted, ${moments.filter((one) => one.held).length} held out, of ${names.join(", ")}: one forest`);
  return { phases, lost, fitted: moments.filter((one) => !one.held).length, held: moments.filter((one) => one.held).length };
}

/** **What a second down cost** by posture and in `any` (`PressureModel.down`), of the record's `exposures` (`exposuresOf`). */
export function downRates(exposures) {
  const by = {};
  for (const { posture, seconds, lost } of exposures) for (const key of [posture, "any"]) {
    const one = by[key] ??= { seconds: 0, lost: 0 };
    one.seconds += seconds;
    one.lost += lost;
  }
  return Object.fromEntries(Object.entries(by).map(([key, { seconds, lost }]) => [key, { seconds, lost, rate: lost / seconds }]));
}

/**
 * **The measured pressure's asset of `count` trees** (`PressureModel`) of a fit (`fitPressure`'s),
 * with its `origin`, the `bodies` its bouts played and what being `down` cost them (`downRates`): each
 * phase's ranges and place, and the forest, keyed by the horizons after the phase (`keyed`).
 */
export const pressureAsset = ({ phases, lost }, origin, bodies, down) => (count) => ({
  origin, bodies: nearAll(bodies), down: nearAll(down), horizons: PRESSURE_HORIZONS, features: PRESSURE_FEATURES, phases,
  lost: keyed(lost, PRESSURE_FEATURES.length + 1, PRESSURE_HORIZONS, count),
});

const round = (x) => Number(x.toFixed(3));
/** The mean squared error of `pred` against `y` over the rows `idx`. */
function mse(idx, pred, y) { let se = 0; for (const i of idx) se += (pred[i] - y[i]) ** 2; return se / idx.length; }
/** The share of `y`'s spread over the rows `idx` that `pred` reads. */
function r2(idx, pred, y) { let m = 0; for (const i of idx) m += y[i]; m /= idx.length; let se = 0, st = 0; for (const i of idx) { se += (pred[i] - y[i]) ** 2; st += (y[i] - m) ** 2; } return 1 - se / st; }
