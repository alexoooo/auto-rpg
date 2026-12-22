/**
 * **Trees whose every leaf holds several answers, fitted** (`src/core/data/joint-trees.ts` reads
 * them): each round grows one tree on what every answer still misses, each over its own spread, so
 * the split that serves them all best is taken. Kept with one table of even cuts and a byte a leaf an
 * answer, a tree two levels deep takes 18 bytes for three answers.
 */
import { near } from "./compact.mjs";
import { cutAt, NO_SPLIT } from "../../src/core/data/joint-trees.ts";

/** The share of a feature's rows past each end of its cuts. */
const TAIL = .02;

/**
 * **A forest fitted by weighted squared error** to the answers `ys` of `n` rows of `X` (`F` features
 * a row): `rounds` trees of `depth` levels, each split leaving `minLeaf` rows a side, each leaf its
 * mean shrunk by `lambda` rows and by `rate`, over cuts at `steps` even steps of each feature.
 */
export function growJoint(X, n, F, weight, ys, { rounds, rate, depth, minLeaf, lambda, steps }) {
  const K = ys.length, splits = 2 ** depth - 1, N = steps + 1, rows = Array.from({ length: n }, (_, i) => i);
  const mass = rows.reduce((sum, i) => sum + weight[i], 0), w = Float64Array.from(rows, (i) => weight[i] * n / mass);
  const base = ys.map((y) => rows.reduce((sum, i) => sum + w[i] * y[i], 0) / n);
  const spread = ys.map((y, k) => Math.sqrt(rows.reduce((sum, i) => sum + w[i] * (y[i] - base[k]) ** 2, 0) / n) || 1);
  const low = [], high = [], B = new Uint8Array(n * F), left = new Float64Array(n * K);
  for (let f = 0; f < F; f++) {
    const sorted = Float64Array.from(rows, (i) => X[i * F + f]).sort();
    low.push(near(sorted[Math.floor(TAIL * (n - 1))]));
    high.push(near(sorted[Math.ceil((1 - TAIL) * (n - 1))]));
    const cuts = Array.from({ length: steps }, (_, c) => cutAt(low[f], high[f], c, steps));
    for (const i of rows) { let b = 0; while (b < steps && !(X[i * F + f] <= cuts[b])) b++; B[i * F + f] = b; }
  }
  for (const i of rows) for (let k = 0; k < K; k++) left[i * K + k] = (ys[k][i] - base[k]) / spread[k];
  const place = new Int32Array(n), S = 2 + K, trees = [];
  for (let round = 0; round < rounds; round++) {
    const tree = { splits: Array(splits).fill(null), leaves: new Float64Array((splits + 1) * K) };
    place.fill(0);
    for (let first = 0; first < splits; first = 2 * first + 1) {
      // Each node of the level's bins of each feature: their rows, their weight and what each answer misses there.
      const sums = new Float64Array((first + 1) * F * N * S);
      for (const i of rows) for (let f = 0; f < F; f++) {
        const q = (((place[i] - first) * F + f) * N + B[i * F + f]) * S;
        sums[q]++; sums[q + 1] += w[i];
        for (let k = 0; k < K; k++) sums[q + 2 + k] += w[i] * left[i * K + k];
      }
      for (let node = first; node <= 2 * first; node++) tree.splits[node] = splitOf(sums, (node - first) * F * N * S, { F, N, S, minLeaf, lambda });
      for (const i of rows) { const split = tree.splits[place[i]]; place[i] = 2 * place[i] + (!split || B[i * F + split[0]] <= split[1] ? 1 : 2); }
    }
    const held = new Float64Array(splits + 1);
    for (const i of rows) { const leaf = place[i] - splits; held[leaf] += w[i]; for (let k = 0; k < K; k++) tree.leaves[leaf * K + k] += w[i] * left[i * K + k]; }
    // A leaf no row reaches holds nothing.
    tree.leaves.forEach((sum, at) => { tree.leaves[at] = rate * sum / (held[Math.floor(at / K)] + lambda || 1); });
    for (const i of rows) for (let k = 0; k < K; k++) left[i * K + k] -= tree.leaves[(place[i] - splits) * K + k];
    for (let at = 0; at < tree.leaves.length; at++) tree.leaves[at] *= spread[at % K];
    trees.push(tree);
  }
  return { depth, steps, low, high, base, trees };
}

/** The split of the node whose bins' sums start at `from`: its feature and cut, of the most gain over every answer; null where none has any. */
function splitOf(sums, from, { F, N, S, minLeaf, lambda }) {
  let most = 1e-9, best = null;
  const whole = new Float64Array(S), below = new Float64Array(S);
  for (let b = 0; b < N; b++) for (let s = 0; s < S; s++) whole[s] += sums[from + b * S + s];
  for (let f = 0; f < F; f++) {
    below.fill(0);
    for (let b = 0; b < N - 1; b++) {
      for (let s = 0; s < S; s++) below[s] += sums[from + (f * N + b) * S + s];
      if (below[0] < minLeaf || whole[0] - below[0] < minLeaf) continue;
      let gain = 0;
      for (let s = 2; s < S; s++) gain += below[s] ** 2 / (below[1] + lambda) + (whole[s] - below[s]) ** 2 / (whole[1] - below[1] + lambda) - whole[s] ** 2 / (whole[1] + lambda);
      if (gain > most) { most = gain; best = [f, b]; }
    }
  }
  return best;
}

/** **The first `count` of `model`'s trees as an asset keeps them** (`JointBytes`). */
export function packedJoint({ depth, steps, low, high, base, trees }, count = trees.length) {
  const K = base.length, kept = trees.slice(0, count), splits = 2 ** depth - 1, span = 2 * splits + (splits + 1) * K, bytes = Buffer.alloc(kept.length * span);
  const scale = base.map((_, k) => near(Math.max(0, ...kept.flatMap(({ leaves }) => [...leaves].filter((_, at) => at % K === k).map(Math.abs))) / 127) || 1);
  kept.forEach((tree, t) => {
    tree.splits.forEach((split, k) => bytes.set(split ?? [NO_SPLIT, 0], t * span + 2 * k));
    tree.leaves.forEach((leaf, at) => bytes.writeInt8(Math.max(-127, Math.min(127, Math.round(leaf / scale[at % K]))), t * span + 2 * splits + at));
  });
  return { depth, steps, low, high, base: base.map(near), scale, bytes: bytes.toString("base64") };
}
