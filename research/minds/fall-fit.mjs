/**
 * **The falls' fit** (`FallRateFit`, `src/minds/option/predictions/fall-rate.ts`), for the measuring command
 * (`measure.mjs`): of a record's rows, each try of an Option that walks or holds (`fallTriesOf`, `rows.mjs`),
 * and the rate a body falls unstruck while one runs, fitted to them by boosted trees on a Poisson
 * loss over each try's seconds (`fitFalls`); and of every fall, the posture it came to rest in
 * (`landingsOf`), with the share of them in each (`fitLandings`).
 *
 * A try begins at a root whose Option taken (`ran`) is of a kind in `KINDS` (its line's, where the
 * search weighed it), the body standing, and ends at the next root of its side that takes another
 * Option, or reads the body down. It fell where that root reads it down with no blow taken in the
 * `STRUCK` s before (a blow's fall is the foe's pressure's to price); its seconds are from its
 * beginning to its end. A try the bout's end cut ends there, unfallen.
 */
import { binned, binsOf, boost } from "./boosted-trees.mjs";
import { scoreOf } from "./score.mjs";
import { COMPACT } from "./compact.mjs";

/** The trees: as many, as deep, at least so many tries a leaf, so shrunk, each on a share of the tries and of the features. */
const TREES = Object.freeze({ ...COMPACT, minLeaf: 300, lambda: 10, subsample: .5, colsample: .8 });

/** **The share of `landings` (each `{ posture, held, weight }`) fitted that rested in each posture**, the likeliest first, said beside those held out. */
export function fitLandings(landings, say = console.log) {
  const shares = (some) => { const by = new Map(); let whole = 0; for (const one of some) { by.set(one.posture, (by.get(one.posture) ?? 0) + one.weight); whole += one.weight; } return [...by].sort((a, b) => b[1] - a[1]).map(([posture, w]) => [posture, w / whole]); };
  const fitted = landings.filter((one) => !one.held), held = landings.filter((one) => one.held);
  if (!fitted.length) throw new Error("the falls' fit needs falls that came to rest");
  const lands = shares(fitted), text = (list) => list.map(([posture, share]) => `${posture} ${(share * 100).toFixed(1)} %`).join(", ");
  say(`${fitted.length} falls fitted came to rest: ${text(lands)}`);
  if (held.length) say(`  ${held.length} held out: ${text(shares(held))}`);
  return lands;
}

/** The mean Poisson log-likelihood a try of `tries` (each `{ seconds, fell, weight }`) has at the rate `rateOf(k)` (falls a second), the expected falls and the falls. */
function readOf(tries, ks, rateOf) {
  let ll = 0, mass = 0, expected = 0, falls = 0;
  for (const k of ks) {
    const one = tries[k], mu = Math.max(rateOf(k) * one.seconds, 1e-12), y = one.fell ? 1 : 0;
    ll += one.weight * (y * Math.log(mu) - mu); mass += one.weight; expected += one.weight * mu; falls += one.weight * y;
  }
  return { ll: ll / mass, text: `${(ll / mass).toFixed(4)} a try, ${expected.toFixed(1)} falls expected against ${falls.toFixed(1)}` };
}

/**
 * **Fit the rate** to `tries` (`fallTriesOf`, each with `held` and `weight`; `F` features a try):
 * says, of the tries held out, the Poisson log-likelihood and the falls expected at one rate for
 * all, at the clinch's guess (`clinch`, its rate within its distance, none beyond: `apart` the
 * feature's place) and at the trees'. Gives the trees, and the counts.
 */
export function fitFalls(tries, F, { apart, clinch }, say = console.log, grow = {}) {
  const n = tries.length, X = new Float64Array(n * F);
  tries.forEach((one, i) => X.set(one.x, i * F));
  const train = [], test = [];
  tries.forEach((one, i) => (one.held ? test : train).push(i));
  if (!train.length || !test.length) throw new Error(`the falls' fit needs tries both fitted and held out: ${train.length} and ${test.length}`);
  let falls = 0, exposure = 0; for (const i of train) { falls += tries[i].weight * (tries[i].fell ? 1 : 0); exposure += tries[i].weight * tries[i].seconds; }
  const base = Math.log(Math.max(falls, 1e-3) / exposure), heldFalls = test.filter((i) => tries[i].fell).length;
  say(`${train.length} tries fitted (${Math.round(falls)} falls over ${exposure.toFixed(0)} s), ${test.length} held out (${heldFalls} falls)`);
  say(`  held out, one rate (${Math.exp(base).toFixed(4)} a second): ${readOf(tries, test, () => Math.exp(base)).text}`);
  say(`  held out, the clinch (${clinch.falls} a second within ${clinch.within} m): ${readOf(tries, test, (k) => tries[k].x[apart] < clinch.within ? clinch.falls : 0).text}`);
  const edges = binsOf(X, n, F), B = binned(X, n, F, edges);
  const gradients = (z, g, h) => { for (const i of train) { const one = tries[i], mu = Math.exp(z[i]) * one.seconds; g[i] = one.weight * (mu - (one.fell ? 1 : 0)); h[i] = Math.max(one.weight * mu, 1e-6); } };
  const model = boost(B, F, edges, n, train, gradients, { ...TREES, ...grow, base }, (round, z) => { if ((round + 1) % 50 === 0) say(`  the trees at ${round + 1} rounds, held out ${readOf(tries, test, (k) => Math.exp(z[k])).text}`); });
  return { rate: { base, trees: model.trees }, fitted: train.length, held: test.length };
}

/**
 * **What a fall model already made reads of `tries` held out** (`rate` as an asset keeps it; `at(trees, x)` reads one, `treesAt`), said as `fitFalls` says its own.
 * It gives its `score` (`scoreOf`): its Poisson deviance against one rate's, the held-out tries'
 * own falls over their seconds; and the tries it read (`rows`).
 */
export function readFalls(rate, tries, at, say = console.log) {
  const test = tries.flatMap((one, i) => one.held ? [i] : []), rateOf = (k) => Math.exp(at(rate, tries[k].x));
  say(`held out: ${readOf(tries, test, rateOf).text}`);
  let falls = 0, seconds = 0;
  for (const k of test) { falls += tries[k].weight * (tries[k].fell ? 1 : 0); seconds += tries[k].weight * tries[k].seconds; }
  return { score: scoreOf(devianceOf(tries, test, rateOf), devianceOf(tries, test, () => falls / seconds)), rows: test.length };
}

/** The Poisson deviance of the rate `rateOf(k)` over the tries `ks` of `tries`, each weighed: what it lost against each try's own count. */
function devianceOf(tries, ks, rateOf) {
  let sum = 0;
  for (const k of ks) {
    const one = tries[k], mu = Math.max(rateOf(k) * one.seconds, 1e-12), y = one.fell ? 1 : 0;
    sum += one.weight * 2 * ((y > 0 ? y * Math.log(y / mu) : 0) - (y - mu));
  }
  return sum;
}
