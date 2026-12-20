/**
 * **Where foes went, fitted** (`FoeMovementFit`, `src/minds/option/predictions/foe-movement.ts`), for the measuring
 * command (`measure.mjs`): of a record's rows, each root of either side (`goesOf`) and where the
 * foe was, as that side saw him, at each of `GOES_HORIZONS` s on (at the side's own root nearest
 * then, within `NEAR` s), and boosted trees fitted to how far he had moved, along the line from
 * the body to him and across it, read from the state (`fitGoes`). Held out, it says each against
 * the foe standing and carried on his velocity for at most `carry` s, as a search moves him
 * otherwise (`Searched.carry`).
 */
import { binned, binsOf, boost } from "./boosted-trees.mjs";
import { scoreOf } from "./score.mjs";

/** The seconds on a foe's place is fitted at, and how near a root must be to that time to stand for it, s. */
export const GOES_HORIZONS = Object.freeze([0.25, 0.5, 1, 2, 3]);
const NEAR = 0.06;
/** The trees: as many, as deep, at least so many roots a leaf, so shrunk, each on a share of the roots and of the features. */
const TREES = Object.freeze({ rounds: 200, rate: .075, depth: 5, minLeaf: 400, lambda: 10, subsample: .5, colsample: .8 });

/** The root of `mine` (by time) nearest `t`, within `NEAR` s; none where none is. */
function rootAt(mine, t) {
  let lo = 0, hi = mine.length - 1;
  while (lo < hi) { const m = (lo + hi) >> 1; if (mine[m].t < t) lo = m + 1; else hi = m; }
  const best = [mine[lo - 1], mine[lo]].filter(Boolean).reduce((x, y) => Math.abs(y.t - t) < Math.abs(x.t - t) ? y : x);
  return Math.abs(best.t - t) <= NEAR ? best : null;
}

/**
 * **The roots of a record's `row`** that see a foe, each `{ x, velocity, to }`: its features
 * (`features`, the game's `foeMovementFeatures`, of the root as `readingOf` gives it back), the foe's
 * velocity along the line from the body to him and across it (`frame`), and how far he had moved
 * so, at each of `GOES_HORIZONS` s on (null where the side has no root then).
 */
export function goesOf(row, features, frame, readingOf) {
  const roots = [];
  for (const side of ["left", "right"]) {
    const mine = row.roots.filter((root) => root.side === side);
    for (const root of mine) {
      const reading = readingOf(root);
      if (!reading.foeAt) continue;
      const { into } = frame(reading);
      const to = GOES_HORIZONS.map((h) => { const then = rootAt(mine, root.t + h); return then?.reading.foeAt ? into(then.reading.foeAt[0] - reading.foeAt[0], then.reading.foeAt[1] - reading.foeAt[1]) : null; });
      roots.push({ x: features(reading), velocity: into(reading.foeVelocity[0], reading.foeVelocity[1]), to });
    }
  }
  return roots;
}

/** Each error's median, mean and 90th percentile, m, in words. */
function errorsOf(errors) {
  const e = [...errors].sort((a, b) => a - b), at = (p) => e[Math.min(e.length - 1, Math.floor(p * e.length))];
  return `median ${at(.5).toFixed(3)} m, mean ${(e.reduce((s, x) => s + x, 0) / e.length).toFixed(3)}, 90th ${at(.9).toFixed(3)}`;
}

/** Say, of the roots held out of `roots` at horizon `k`, the foe standing, carried on `carry` s, and `read(k, i)`'s place (along, across) against where he went. */
function sayAt(roots, k, carry, read, say) {
  const test = roots.flatMap((one, i) => one.held && one.to[k] ? [i] : []), h = GOES_HORIZONS[k], kept = Math.min(h, carry);
  say(`${h} s on, ${test.length} roots held out: standing ${errorsOf(test.map((i) => Math.hypot(...roots[i].to[k])))}`);
  say(`  carried on ${carry} s ${errorsOf(test.map((i) => { const one = roots[i]; return Math.hypot(one.to[k][0] - one.velocity[0] * kept, one.to[k][1] - one.velocity[1] * kept); }))}`);
  say(`  the trees ${errorsOf(test.map((i) => { const [a, c] = read(k, i); return Math.hypot(roots[i].to[k][0] - a, roots[i].to[k][1] - c); }))}`);
}

/**
 * **Fit the trees** to `roots` (`goesOf`, each with `held` and `weight`; `F` features a root): at
 * each horizon, how far the foe had moved along and across, by least squares, a root counting by
 * its weight. Says, of the roots held out, each against the foe standing and carried on `carry` s.
 * Gives the horizons, the trees of each, and the counts.
 */
export function fitGoes(roots, F, carry, say = console.log) {
  const n = roots.length, X = new Float64Array(n * F);
  roots.forEach((one, i) => X.set(one.x, i * F));
  const edges = binsOf(X, n, F), B = binned(X, n, F, edges), along = [], across = [], read = [];
  let fitted = 0, held = 0;
  GOES_HORIZONS.forEach((_, k) => {
    const train = roots.flatMap((one, i) => !one.held && one.to[k] ? [i] : []);
    if (!train.length || !roots.some((one) => one.held && one.to[k])) throw new Error(`where foes went needs roots both fitted and held out at ${GOES_HORIZONS[k]} s`);
    fitted = Math.max(fitted, train.length); held = Math.max(held, roots.filter((one) => one.held && one.to[k]).length);
    const each = [0, 1].map((c) => {
      let out;
      const gradients = (z, g, h) => { for (const i of train) { const w = roots[i].weight; g[i] = w * (z[i] - roots[i].to[k][c]); h[i] = w; } };
      const model = boost(B, F, edges, n, train, gradients, { ...TREES, base: 0 }, (round, z) => { if (round + 1 === TREES.rounds) out = Float64Array.from(z); });
      return { trees: { base: 0, trees: model.trees }, read: out };
    });
    along.push(each[0].trees); across.push(each[1].trees);
    read.push([each[0].read, each[1].read]);
  });
  say(`${fitted} roots fitted, ${held} held out; held out, how far the foe had moved:`);
  GOES_HORIZONS.forEach((_, k) => sayAt(roots, k, carry, (k, i) => [read[k][0][i], read[k][1][i]], (line) => say(`  ${line}`)));
  return { horizons: GOES_HORIZONS, along, across, fitted, held };
}

/**
 * **What a measured going already made reads of `roots` held out** (`value` as an asset keeps it; `at(trees, x)` reads one, `treesAt`), said as `fitGoes` says its own.
 * It gives its `score` (`scoreOf`): how far the foe went from where it read him, every horizon's
 * summed, against his standing still; and the roots it read (`rows`).
 */
export function readGoes(value, roots, carry, at, say = console.log) {
  if (JSON.stringify(value.horizons) !== JSON.stringify(GOES_HORIZONS)) { say(`  it reads other horizons (${value.horizons.join(", ")} s)`); return { score: null, rows: 0 }; }
  let model = 0, naive = 0;
  GOES_HORIZONS.forEach((_, k) => {
    const read = (k, i) => [at(value.along[k], roots[i].x), at(value.across[k], roots[i].x)];
    sayAt(roots, k, carry, read, (line) => say(`  ${line}`));
    for (const [i, one] of roots.entries()) if (one.held && one.to[k]) {
      const [a, c] = read(k, i);
      model += Math.hypot(one.to[k][0] - a, one.to[k][1] - c); naive += Math.hypot(...one.to[k]);
    }
  });
  return { score: scoreOf(model, naive), rows: roots.filter((one) => one.held && one.to.some(Boolean)).length };
}
