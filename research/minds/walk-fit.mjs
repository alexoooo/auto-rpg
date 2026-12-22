/**
 * **The walk times' fit** (`WalkArrivalTimeFit`, `src/minds/option/predictions/walk-arrival-time.ts`), for the
 * measuring command (`measure.mjs`): of a record's rows, each walk to a strike's window a side took
 * with both bodies standing, read from its roots (`walksOf`, `rows.mjs`), and for each gait boosted regression
 * trees for the seconds from each of its states to its arrival and the speed along its way it
 * arrived at (`fitWalks`), as a walk's model asks them (`walkFeatures`).
 *
 * A state is a root that takes a walk with both bodies standing and no strike on offer, where the
 * search weighed the walk taken and kept where it leaves the body (`LINE`'s `x`, `z`; a row played before they were kept has
 * none): the way from where the body stands to that spot, the body's and the focus's velocities
 * (`reading`), and the seconds to a strike's coming on offer and the body's speed along the state's way
 * there. A walk cut off before one waits as long again as its gait's walks do (`waited`).
 */
import { binned, binsOf, weightedSquaredEach } from "./boosted-trees.mjs";
import { scoreOf } from "./score.mjs";
import { forkedFirst } from "./spans.mjs";
import { COMPACT } from "./compact.mjs";

/** The trees: as many, as deep, at least so many states a leaf, so shrunk, each on a share of the states. */
const TREES = Object.freeze({ ...COMPACT, minLeaf: 40, lambda: 10, subsample: .7, colsample: 1 });


/**
 * **Fit every gait at once** to `forked` (`forkedWalksOf`), each `{ gait, x, seconds, speed, held,
 * weight }`, and of `recorded` (`walksOf`, as `forked` are) those outside the span the gait's own
 * forks not held out cover, where the forks have none. A fork holds its walk to its end, so it
 * times every walk it took; the record times only the walks the Mind held until they arrived, the
 * slower let go for another at a look before: read alone, the walks it prices are timed short (at
 * a bank of the man's mirror, walks held to their window ran 1.70 s where they were priced
 * 0.65 s). One forest of the seconds and one of the speed, each reading the gait (its place among
 * `gaits`, sorted) as a feature after the walk's; gives them, the gaits, the span of each feature
 * each gait's fitted states cover (`over`), each gait's mean seconds and speed fitted (`means`),
 * and the counts.
 */
export async function fitWalks(recorded, F, say = console.log, forked = [], grow = {}) {
  const { states, beyond } = forkedFirst(recorded, forked, F, gaitOf), gaits = [...new Set(states.map(gaitOf))].sort(), G = F + 1, n = states.length;
  say(`${forked.length} forked walks, ${beyond.length} of the record's beyond their span`);
  const X = new Float64Array(n * G), weight = Float64Array.from(states, (s) => s.weight);
  states.forEach((s, i) => { X.set(s.x, i * G); X[i * G + F] = gaits.indexOf(s.gait); });
  const train = states.flatMap((s, i) => s.held ? [] : [i]), held = n - train.length;
  if (train.length < 2 * TREES.minLeaf || held === 0) throw new Error(`the walks' fit needs walks both fitted and held out: ${train.length} and ${held}`);
  const edges = binsOf(X, n, G), B = binned(X, n, G, edges);
  const [seconds, speed] = await weightedSquaredEach(B, G, edges, n, train, weight, ["seconds", "speed"].map((field) => Float64Array.from(states, (s) => s[field])), { ...TREES, ...grow });
  const of = (gait) => train.filter((i) => states[i].gait === gait);
  const over = gaits.map((gait) => Array.from({ length: F }, (_, f) => of(gait).reduce(([lo, hi], i) => [Math.min(lo, X[i * G + f]), Math.max(hi, X[i * G + f])], [Infinity, -Infinity])));
  const means = gaits.map((gait) => ["seconds", "speed"].map((field) => {
    let sum = 0, mass = 0; for (const i of of(gait)) { sum += weight[i] * states[i][field]; mass += weight[i]; } return sum / mass;
  }));
  say(`${train.length} walks fitted, ${held} held out, of ${gaits.join(", ")}: a forest of the seconds and one of the speed`);
  return { gaits, over, means, seconds, speed, fitted: train.length, held };
}

/** A walk's gait, the group `forkedFirst` reads it by. */
export const gaitOf = (walk) => walk.gait;

/**
 * **A record's walks with those cut off counted** (`walksOf`'s, `arrived`): each of these waits,
 * past the seconds it ran, its gait's seconds walked over its arrivals, those of the walks fitted.
 */
export function waited(walks) {
  const sums = new Map();
  for (const w of walks) if (!w.held) {
    const sum = sums.get(w.gait) ?? { seconds: 0, arrived: 0 };
    sums.set(w.gait, { seconds: sum.seconds + w.seconds, arrived: sum.arrived + (w.arrived ? 1 : 0) });
  }
  return walks.flatMap((w) => {
    if (w.arrived) return [w];
    const sum = sums.get(w.gait);
    return sum?.arrived ? [{ ...w, seconds: w.seconds + sum.seconds / sum.arrived }] : [];
  });
}

/**
 * **What walk times already made read of `states` held out** (`gaits`, as an asset keeps them;
 * `at(trees, x)` reads one, `treesAt`): each gait's errors, said through `say` as `fitWalks` says its own.
 * It gives its `score` (`scoreOf`): its seconds' squared error against the walks', each weighed
 * by its `weight` (as `fitWalks` fits it) and summed, against a constant's, each gait's held-out
 * mean, weighed so (a gait it holds none of read as that); and the walks it read (`rows`).
 */
export function readWalks(gaits, states, at, say = console.log) {
  let model = 0, naive = 0, rows = 0;
  for (const gait of [...new Set(states.map((s) => s.gait))].sort()) {
    const of = states.filter((s) => s.gait === gait && s.held), made = gaits[gait];
    if (!of.length) { say(`${gait}: none held out`); continue; }
    const mean = of.reduce((sum, s) => sum + s.weight * s.seconds, 0) / of.reduce((sum, s) => sum + s.weight, 0);
    rows += of.length;
    for (const s of of) { model += s.weight * ((made ? at(made.seconds, s.x) : mean) - s.seconds) ** 2; naive += s.weight * (mean - s.seconds) ** 2; }
    if (!made) { say(`${gait}: not in the asset in place`); continue; }
    const idx = of.map((_, i) => i);
    say(`${gait}: ${of.length} held out; seconds ${errors(idx, of.map((s) => at(made.seconds, s.x)), of.map((s) => s.seconds))}, speed ${errors(idx, of.map((s) => at(made.speed, s.x)), of.map((s) => s.speed))}, m/s`);
  }
  return { score: scoreOf(model, naive), rows };
}

/**
 * The mean and the median of `pred`'s distance from `y` over the states `idx`, and how far its mean
 * is off theirs, as words; `aligned` where `pred` is by place in `idx`. A walk is priced by its
 * mean time, which a skewed spread puts above most walks: a reading of the median would beat it by
 * its distances, the mean's offset tells which prices it right.
 */
function errors(idx, pred, y, aligned = false) {
  const d = idx.map((i, k) => (aligned ? pred[k] : pred[i]) - y[i]), e = d.map(Math.abs).sort((a, b) => a - b);
  return `mean ${(e.reduce((s, x) => s + x, 0) / e.length).toFixed(3)}, median ${e[e.length >> 1].toFixed(3)}, off ${(d.reduce((s, x) => s + x, 0) / d.length).toFixed(3)}`;
}
