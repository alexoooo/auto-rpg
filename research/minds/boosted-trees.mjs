/**
 * **Boosted trees**, as the state value is fitted (`research/minds/state-value.mjs`) and kept (`Trees`, `src/minds/option/predictions/value/boosted-trees.ts`): each
 * feature binned at its quantiles, then trees grown on a loss's gradients.
 */
import { Worker } from "node:worker_threads";
import { availableParallelism } from "node:os";
import { workerJobs } from "../worker-jobs.mjs";

/** Each feature's bin edges: up to `bins - 1` thresholds at its quantiles over a sample of the rows. */
export function binsOf(X, n, F, bins = 64, sample = 200000) {
  const edges = [], step = Math.max(1, Math.floor(n / sample));
  for (let f = 0; f < F; f++) {
    const v = []; for (let i = 0; i < n; i += step) v.push(X[i * F + f]);
    v.sort((a, b) => a - b);
    const e = []; for (let q = 1; q < bins; q++) { const t = v[Math.floor(q * v.length / bins)]; if (!e.length || t > e[e.length - 1]) e.push(t); }
    edges.push(Float32Array.from(e));
  }
  return edges;
}

/** Each row's bin of each feature: bin b where the value is at most edge b, the last above every edge; shared between threads. */
export function binned(X, n, F, edges) {
  const B = sharedArray(Uint8Array, n * F);
  for (let i = 0; i < n; i++) for (let f = 0; f < F; f++) {
    const e = edges[f], x = X[i * F + f]; let lo = 0, hi = e.length;
    while (lo < hi) { const m = (lo + hi) >> 1; if (x <= e[m]) hi = m; else lo = m + 1; }
    B[i * F + f] = lo;
  }
  return B;
}

/** How many chunks a level's sums are taken by, each on its own and then added in order: a fit is the same on any number of threads. */
export const CHUNKS = 64;

/**
 * **One chunk's share of a level's pass** (`boost`), on whatever thread takes it, over the shared
 * arrays `s` (`size`: the features drawn, the level's nodes): op 0, each sampled row at a node of the level adds its gradient, hessian and one to
 * that node's own sums and to its bin of each feature drawn; op 1, each row at a node of the level
 * goes to the child its split sends it to, or, at a leaf, adds the leaf's worth to its sum and
 * leaves the tree.
 */
export function pass(s, op, c) {
  const { B, F, n, NB, NODES, g, h, pred, at, mask, hist, sums, cols, split, child, worth, size } = s;
  const from = Math.floor(c * n / CHUNKS), to = Math.floor((c + 1) * n / CHUNKS), ncols = size[0];
  if (op === 0) {
    const live = size[1], H = hist.subarray(c * NODES * F * NB * 3, (c * NODES + live) * F * NB * 3), S = sums.subarray(c * NODES * 3, (c * NODES + live) * 3);
    H.fill(0); S.fill(0);
    for (let i = from; i < to; i++) {
      const k = at[i];
      if (k < 0 || !mask[i]) continue;
      const gi = g[i], hi = h[i], o = i * F, top = k * F;
      S[k * 3] += gi; S[k * 3 + 1] += hi; S[k * 3 + 2]++;
      for (let j = 0; j < ncols; j++) { const f = cols[j], q = ((top + f) * NB + B[o + f]) * 3; H[q] += gi; H[q + 1] += hi; H[q + 2]++; }
    }
    return;
  }
  for (let i = from; i < to; i++) {
    const k = at[i];
    if (k < 0) continue;
    const f = split[k * 2];
    if (f < 0) { pred[i] += worth[k]; at[i] = -1; }
    else at[i] = child[k * 2 + (B[i * F + f] <= split[k * 2 + 1] ? 0 : 1)];
  }
}

/** A typed array of `type` and `length` on shared memory, holding `from` where given. */
export const sharedArray = (type, length, from) => { const a = new type(new SharedArrayBuffer(length * type.BYTES_PER_ELEMENT)); if (from) a.set(from); return a; };

/**
 * **Boosted trees on a loss** over the rows `train` (binned `B`), from `base`: each round
 * `gradients(pred, g, h)` writes each fitted row's gradient and hessian at the trees' sum so far
 * (`pred`), and one tree grows level by level on a `subsample` of the rows and a `colsample` of the
 * features, split where the gain is most with at least `minLeaf` rows a side, its leaves the
 * Newton step shrunk by `lambda` and `rate`. Squared error's hessian is 1 (`squared`); where a
 * row's hessian is its weight (a fit weighing rows by their seconds squared, say), `lambdaPerRow`
 * counts `lambda` in rows, times the round's mean hessian, so it shrinks a leaf of short rows no more
 * than one of long ones. Each tree
 * flat as the assets keep it (`Trees`), its root first and each level after the one above. The
 * draws are seeded, and each level's sums are taken by `CHUNKS` chunks of the rows added in order
 * on `threads` threads (`pass`): a fit of the same rows is the same, on any number of them.
 * `after(round, pred)`, where given, reads the sum after each round.
 */
export function boost(B, F, edges, n, train, gradients, { rounds, rate, depth, minLeaf, lambda: shrink, lambdaPerRow = false, subsample, colsample, base }, after, { threads = defaultThreads() } = {}) {
  const NB = Math.max(1, ...edges.map((e) => e.length + 1)), NODES = 2 ** depth;
  const s = { B: B.buffer instanceof SharedArrayBuffer ? B : sharedArray(Uint8Array, n * F, B), F, n, NB, NODES,
    g: sharedArray(Float64Array, n), h: sharedArray(Float64Array, n), pred: sharedArray(Float64Array, n).fill(base), at: sharedArray(Int32Array, n), mask: sharedArray(Uint8Array, n),
    hist: sharedArray(Float64Array, CHUNKS * NODES * F * NB * 3), sums: sharedArray(Float64Array, CHUNKS * NODES * 3), cols: sharedArray(Int32Array, F),
    split: sharedArray(Int32Array, NODES * 2), child: sharedArray(Int32Array, NODES * 2), worth: sharedArray(Float64Array, NODES), size: sharedArray(Int32Array, 2) };
  const { g, h, pred, mask } = s, trees = [], H = new Float64Array(NODES * F * NB * 3), S = new Float64Array(NODES * 3), run = passes(s, threads);
  let seed = 7; const draw = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  try {
    for (let round = 0; round < rounds; round++) {
      gradients(pred, g, h);
      let lambda = shrink;
      if (lambdaPerRow) { let sum = 0; for (const i of train) sum += h[i]; lambda = shrink * sum / train.length; }
      mask.fill(0); for (const i of train) if (draw() < subsample) mask[i] = 1;
      const cols = []; for (let f = 0; f < F; f++) if (draw() < colsample) cols.push(f);
      s.cols.set(cols); s.at.fill(0);
      // The tree's nodes; the level in hand's, each by its place in the tree.
      const nodes = [null];
      for (let level = 0, live = [0]; live.length; level++) {
        // The deepest level's nodes are leaves: their sums alone.
        s.size[0] = level < depth ? cols.length : 0; s.size[1] = live.length;
        run(0);
        const span = live.length * F * NB * 3;
        H.fill(0, 0, span); S.fill(0, 0, live.length * 3);
        for (let c = 0; c < CHUNKS; c++) {
          const h0 = c * NODES * F * NB * 3, s0 = c * NODES * 3;
          for (let q = 0; q < span; q++) H[q] += s.hist[h0 + q];
          for (let q = 0; q < live.length * 3; q++) S[q] += s.sums[s0 + q];
        }
        const next = [];
        live.forEach((at, k) => {
          const G = S[k * 3], Hs = S[k * 3 + 1], count = S[k * 3 + 2];
          const leaf = () => { nodes[at] = [-G / (Hs + lambda) * rate]; s.split[k * 2] = -1; s.worth[k] = nodes[at][0]; };
          if (level >= depth || count < 2 * minLeaf) return leaf();
          const parent = G * G / (Hs + lambda);
          let best = 1e-9, bf = -1, bb = -1;
          for (const f of cols) {
            let gl = 0, hl = 0, nl = 0;
            for (let b = 0; b < edges[f].length; b++) {
              const q = ((k * F + f) * NB + b) * 3; gl += H[q]; hl += H[q + 1]; nl += H[q + 2];
              if (nl < minLeaf) continue; if (count - nl < minLeaf) break;
              const gr = G - gl, hr = Hs - hl, gain = gl * gl / (hl + lambda) + gr * gr / (hr + lambda) - parent;
              if (gain > best) { best = gain; bf = f; bb = b; }
            }
          }
          if (bf < 0) return leaf();
          const below = nodes.push(null) - 1, above = nodes.push(null) - 1;
          nodes[at] = [bf, edges[bf][bb], below, above];
          s.split[k * 2] = bf; s.split[k * 2 + 1] = bb; s.child[k * 2] = next.push(below) - 1; s.child[k * 2 + 1] = next.push(above) - 1;
        });
        run(1);
        live = next;
      }
      trees.push(nodes);
      after?.(round, pred);
    }
  } finally { run.close(); }
  return { trees, pred };
}

/** The threads a fit's passes run on unless told: the machine's, one left for the rest. */
export const defaultThreads = () => Math.max(1, availableParallelism() - 1);

/**
 * **What runs a level's pass** (`pass`) over `s`'s chunks: on this thread where `threads` is 1,
 * else on that many worker threads (`boosted-trees-worker.mjs`), each taking every chunk its
 * place names, this thread waiting on them; `close` ends them.
 */
function passes(s, threads) {
  const of = Math.min(threads, CHUNKS);
  if (of <= 1) { const run = (op) => { for (let c = 0; c < CHUNKS; c++) pass(s, op, c); }; run.close = () => {}; return run; }
  // The control: the pass's generation, its op (-1 to end), and how many threads are done with it.
  const control = sharedArray(Int32Array, 3), workers = Array.from({ length: of }, (_, w) =>
    new Worker(new URL("./boosted-trees-worker.mjs", import.meta.url), { workerData: { s, control, w, of } }));
  const run = (op) => {
    Atomics.store(control, 2, 0); Atomics.store(control, 1, op); Atomics.add(control, 0, 1); Atomics.notify(control, 0);
    for (let done; (done = Atomics.load(control, 2)) < of;) Atomics.wait(control, 2, done);
  };
  run.close = () => { Atomics.store(control, 1, -1); Atomics.add(control, 0, 1); Atomics.notify(control, 0); for (const worker of workers) worker.unref(); };
  return run;
}

/**
 * **Trees on weighted squared error toward `y`** (`boost`) over the rows `train` (binned `B`, each
 * weighing `weight`), from its weighted mean over them, its passes on `threads` threads: the
 * `base`, the `trees` and what they read of every row (`pred`).
 */
export function weightedSquared(B, F, edges, n, train, weight, y, options, threads) {
  let sum = 0, mass = 0; for (const i of train) { sum += weight[i] * y[i]; mass += weight[i]; }
  const base = sum / mass, gradients = (pred, g, h) => { for (const i of train) { g[i] = weight[i] * (pred[i] - y[i]); h[i] = weight[i]; } };
  const { trees, pred } = boost(B, F, edges, n, train, gradients, { ...options, base }, undefined, { threads });
  return { base, trees, pred };
}

/**
 * **`weightedSquared` toward each of `ys` at once**, on the same rows: each in a worker of its own
 * (`boost-worker.mjs`), as many at once as the machine spares, its threads shared among them, the
 * rows shared, not copied. Each fit is as one alone makes it (`boost`: its draws seeded, its sums
 * the same on any number of threads). Gives each one's `{ base, trees, pred }`, in the order of `ys`.
 */
export function weightedSquaredEach(B, F, edges, n, train, weight, ys, options) {
  const lanes = Math.min(ys.length, defaultThreads()), threads = Math.max(1, Math.floor(defaultThreads() / lanes));
  const rows = { B: sharedArray(Uint8Array, n * F, B), train: sharedArray(Int32Array, train.length, train), weight: sharedArray(Float64Array, n, weight) };
  return workerJobs(ys.map((y) => ({ ...rows, F, edges, n, y, options, threads })), { lanes, create: () => new Worker(new URL("./boost-worker.mjs", import.meta.url)) });
}

/** Squared error's gradients toward `y` over the rows `train` (`boost`). */
export const squared = (train, y) => (pred, g, h) => { for (const i of train) { g[i] = pred[i] - y[i]; h[i] = 1; } };
