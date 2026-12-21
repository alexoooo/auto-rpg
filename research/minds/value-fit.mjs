/**
 * **The state value's fit** (`StateValueFit`, `src/minds/option/predictions/value/state-value.ts`),
 * shared by the tools that fit it (`research/minds/state-value.mjs`, `research/minds/measure.mjs`):
 * for each of `HORIZONS` s, boosted regression trees for the life a body dealt and the life it took
 * over that many seconds after a state, read as the fitted leaf reads one (`featuresOf`).
 */
import { scoreOf } from "./score.mjs";
import { COMPACT, keyed, keyedSquared, nearAll } from "./compact.mjs";
import { FEATURES } from "../../src/minds/option/predictions/value/state-value.ts";

/** The seconds after a state what followed is read over. */
export const HORIZONS = Object.freeze([3, 8, 20]);
/** The trees: as many, as deep, at least so many states a leaf, so shrunk, each on a share of the states and of the features. */
const TREES = Object.freeze({ ...COMPACT, minLeaf: 400, lambda: 50, subsample: .5, colsample: .7 });

/**
 * What `side` dealt and took by blows over `h` s from `t` (to the bout's `end`), by its lives at
 * each change (`lives`: [clock, left's, right's], each its bar less what the end rules drained):
 * each life's fall, less what `drained` (`drainOf`, the share of every side's full life the bout's
 * end rules drained by a clock) says was drained of both meanwhile, since the drain falls on both
 * alike and no choice brings it. None less than none.
 */
export function followed(lives, end, side, t, h, drained) {
  const at = (when) => { let lo = 0, hi = lives.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (lives[m][0] <= when + 1e-9) lo = m; else hi = m - 1; } return lives[lo]; };
  const until = Math.min(t + h, end), [, l0, r0] = at(t), [, l1, r1] = at(until), both = drained(until) - drained(t);
  const [own, foe] = side === "left" ? [l0 - l1, r0 - r1] : [r0 - r1, l0 - l1];
  return { dealt: Math.max(0, foe - both), taken: Math.max(0, own - both) };
}

/**
 * **Fit every horizon at once** to `states`, each `{ x, held, weight, after }`: its features
 * (`featuresOf`), whether it is held out of the fit, how much it counts (1 for a row of the newest
 * play), and what followed it over each horizon (`followed`). One forest of the life dealt and one
 * of the life taken, each reading the horizon as a feature after the state's (`keyedSquared`).
 * Gives the two forests and the counts.
 */
export async function fitValue(states, featureCount, say = console.log, grow = {}) {
  const F = featureCount, n = states.length, X = new Float64Array(n * F);
  states.forEach((s, i) => X.set(s.x, i * F));
  const train = [], test = [];
  states.forEach((s, i) => (s.held ? test : train).push(i));
  if (train.length === 0 || test.length === 0) throw new Error(`a fit needs states both fitted and held out: ${train.length} and ${test.length}`);
  const outputs = ["dealt", "taken"].map((field) => (k, i) => states[i].after[k][field]);
  const [dealt, taken] = await keyedSquared(X, F, train, HORIZONS, outputs, (_, i) => states[i].weight, { ...TREES, ...grow });
  say(`${train.length} states fitted, ${test.length} held out: a forest of the life dealt and one of the life taken, over ${HORIZONS.join(", ")} s`);
  return { dealt, taken, fitted: train.length, held: test.length };
}

/**
 * **The state value's asset of `count` trees a forest** (`StateValueFit`) of a fit (`fitValue`'s
 * forests), with its `origin`, the `bodies` its bouts played and the state `features` it read (`stateSetOf`).
 */
export const valueAsset = ({ dealt, taken }, origin, bodies, features = FEATURES) => (count) => ({
  origin, bodies: nearAll(bodies), features, horizons: HORIZONS,
  models: { dealt: keyed(dealt, features.length, HORIZONS, count), taken: keyed(taken, features.length, HORIZONS, count) },
});

/**
 * **What a state value already made reads of `states` held out** (`models`, as an asset keeps
 * them; `at(trees, x)` reads one, `treesAt`): each horizon's R² for dealt, taken and 2 dealt less
 * taken, said through `say` as `fitValue` says its own, so the two are read on the same states. It
 * gives its `score` (`scoreOf`): its squared error of 2 dealt less taken, every horizon's summed,
 * against a constant's, each horizon's held-out mean; and the states it read (`rows`).
 */
export function readValue(models, states, at, say = console.log) {
  const test = states.flatMap((s, i) => s.held ? [i] : []);
  let model = 0, naive = 0;
  for (const [k, h] of HORIZONS.entries()) {
    const dealtY = states.map((s) => s.after[k].dealt), takenY = states.map((s) => s.after[k].taken), dealt = states.map((s) => s.held ? at(models[k].dealt, s.x) : 0), taken = states.map((s) => s.held ? at(models[k].taken, s.x) : 0);
    const tradedY = dealtY.map((d, i) => 2 * d - takenY[i]), traded = dealt.map((d, i) => 2 * d - taken[i]);
    say(`over ${h} s, R² held out: dealt ${r2(test, dealt, dealtY).toFixed(3)}, taken ${r2(test, taken, takenY).toFixed(3)}; 2 dealt less taken ${r2(test, traded, tradedY).toFixed(3)}`);
    const m = mean(test, tradedY);
    for (const i of test) { model += (traded[i] - tradedY[i]) ** 2; naive += (m - tradedY[i]) ** 2; }
  }
  return { score: scoreOf(model, naive), rows: test.length };
}

/** The mean of `y` over the states `idx`. */
function mean(idx, y) { return idx.reduce((s, i) => s + y[i], 0) / idx.length; }
/** The share of `y`'s spread over the states `idx` that `pred` reads. */
function r2(idx, pred, y) { const m = mean(idx, y); let se = 0, st = 0; for (const i of idx) { se += (pred[i] - y[i]) ** 2; st += (y[i] - m) ** 2; } return 1 - se / st; }
