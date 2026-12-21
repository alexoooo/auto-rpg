/**
 * **The search-order prior's fit** (`SearchOrderPriorFit`, `src/minds/option/predictions/search-order-prior.ts`), as the
 * measuring command fits it from the fight record (`research/minds/measure.mjs`): for each target
 * (`PRIOR_TARGETS`), boosted trees scoring each Option a search weighed at a root (`priorFeatures`,
 * which read no Option's kind), fitted so the softmax of a root's scores is its target's shares.
 * Its readings are the nats a root held out, against uniform chances and against a softmax of the
 * price (its temperature fitted), by how many Options were on offer.
 */
import { binned, binsOf, boost, sharedArray } from "./boosted-trees.mjs";
import { scoreOf } from "./score.mjs";
import { COMPACT } from "./compact.mjs";

/** The trees: as many, as deep, at least so many Options a leaf, so shrunk, each on a share of the Options and of the features. */
const TREES = Object.freeze({ ...COMPACT, minLeaf: 200, lambda: 1, subsample: .5, colsample: .8, base: 0 });
/** The bands of how many Options were on offer a reading is said by: each up to its number. */
const BANDS = Object.freeze([4, 10, 20, 30, Infinity]);
/** The temperatures a softmax of the price is tried at. */
const TEMPERATURES = Object.freeze([0.3, 1, 3, 10, 30, 100, 300, 1000]);

/** Where a recorded root's line holds each thing (`LINE`, `record.mjs`). */
const AT = Object.freeze({ option: 0, target: 1, open: 3, seconds: 4, dealt: 5, taken: 6, price: 7, runs: 8, x: 10, z: 11 });

/**
 * **A row's roots as the prior is fitted to them**: each root that weighed two Options or more, its
 * lines' features one run (`x`, `features` the game's `priorFeatures`, `readingOf` the record's), how
 * many it weighed (`sizes`), and each line's share of each target (`targets`, by `PRIOR_TARGETS`'
 * name): the line the selection took, the Mind's own pick where an exploring play drew another
 * (`chose`); a root whose target says nothing (the selection took none of its lines) has it NaN
 * throughout.
 */
export function priorRootsOf(row, features, readingOf) {
  const x = [], sizes = [], took = [];
  for (const root of row.roots) {
    if (root.lines.length < 2) continue;
    const lines = root.lines.map((line) => ({ open: line[AT.open] === 1, seconds: line[AT.seconds], dealt: line[AT.dealt], taken: line[AT.taken], price: line[AT.price],
      where: line[AT.x] == null || line[AT.z] == null ? null : { x: line[AT.x], z: line[AT.z] } }));
    for (const one of features(readingOf(root), lines)) x.push(...one);
    sizes.push(lines.length);
    const picked = (root.chose ?? root.ran) ? root.lines.findIndex((line) => line[AT.option] === (root.chose ?? root.ran)[0] && line[AT.target] === (root.chose ?? root.ran)[1]) : -1;
    for (let k = 0; k < lines.length; k++) took.push(picked < 0 ? NaN : k === picked ? 1 : 0);
  }
  return { x: Float32Array.from(x), sizes: Int32Array.from(sizes), targets: { took: Float32Array.from(took) } };
}

/**
 * **The most bytes a block of a prior's lines holds** (`priorLaid`): a shared array posted to a
 * worker past 4 GB arrives cut short, its length taken modulo 2^32 bytes, and no error said (Node
 * 24); the prior's lines, 23 million of 46 features, are past it, so they are kept in blocks.
 */
const BLOCK = 1 << 30;

/**
 * **`rows`' roots (`priorRootsOf`, each with `held` and `weight`) laid out as one**, typed and
 * shared between threads, so one fit's rows serve many at once: every line's `F` features in
 * blocks of `per` lines (`X`, each under `BLOCK`; a line read by `lineOf`), binned once (`B` by
 * `edges`), roots' starts, weights, held, and each of `targets`' shares.
 */
export function priorLaid(rows, F, targets) {
  let n = 0, roots = 0; for (const row of rows) { n += row.x.length / F; roots += row.sizes.length; }
  const per = Math.max(1, Math.floor(BLOCK / (F * Float32Array.BYTES_PER_ELEMENT)));
  const X = Array.from({ length: Math.ceil(n / per) }, (_, b) => sharedArray(Float32Array, Math.min(per, n - b * per) * F));
  const start = sharedArray(Int32Array, roots + 1), weight = sharedArray(Float64Array, roots), held = sharedArray(Uint8Array, roots);
  const share = Object.fromEntries(targets.map((t) => [t, sharedArray(Float32Array, n)]));
  let i = 0, g = 0;
  for (const row of rows) {
    for (let k = 0; k < row.x.length / F; k++) X[Math.floor((i + k) / per)].set(row.x.subarray(k * F, (k + 1) * F), ((i + k) % per) * F);
    for (const t of targets) share[t].set(row.targets[t], i);
    for (const size of row.sizes) { start[g] = i; weight[g] = row.weight; held[g] = row.held ? 1 : 0; i += size; g++; }
  }
  start[roots] = i;
  // Each feature's edges over a sample of the lines, as `binsOf` samples them; each block binned.
  const step = Math.max(1, Math.floor(n / 200000)), m = Math.ceil(n / step), sample = new Float32Array(m * F);
  for (let k = 0; k < m; k++) sample.set(lineOf({ X, per, F }, k * step), k * F);
  const edges = binsOf(sample, m, F, 64, m), B = sharedArray(Uint8Array, n * F);
  X.forEach((block, b) => B.set(binned(block, block.length / F, F, edges), b * per * F));
  return { X, per, F, n, roots, start, weight, held, share, edges, B };
}

/** Line `i`'s features of a prior's lines laid out (`priorLaid`). */
const lineOf = ({ X, per, F }, i) => X[Math.floor(i / per)].subarray((i % per) * F, (i % per + 1) * F);

/** Write the softmax of `z` over root `g`'s lines into `p`. */
function softmax(z, p, start, g) {
  const a = start[g], b = start[g + 1]; let top = -Infinity, sum = 0;
  for (let i = a; i < b; i++) top = Math.max(top, z[i]);
  for (let i = a; i < b; i++) sum += p[i] = Math.exp(z[i] - top);
  for (let i = a; i < b; i++) p[i] /= sum;
}

/** **What scores `z` read of the roots `gs`**: their weighted mean nats to `y`'s shares, and how often the likeliest is the share's most; overall and by `BANDS`. */
function readOf(z, gs, { start, weight }, y) {
  const p = new Float64Array(z.length), bands = BANDS.map(() => ({ nats: 0, hits: 0, mass: 0, roots: 0 })), all = { nats: 0, hits: 0, mass: 0, roots: 0 };
  for (const g of gs) {
    softmax(z, p, start, g);
    let nats = 0, likeliest = start[g], most = start[g];
    for (let i = start[g]; i < start[g + 1]; i++) { if (y[i] > 0) nats -= y[i] * Math.log(Math.max(p[i], 1e-12)); if (p[i] > p[likeliest]) likeliest = i; if (y[i] > y[most]) most = i; }
    const size = start[g + 1] - start[g], w = weight[g];
    for (const into of [all, bands[BANDS.findIndex((top) => size <= top)]]) { into.nats += w * nats; into.hits += likeliest === most ? w : 0; into.mass += w; into.roots++; }
  }
  const said = (r) => r.roots ? `${(r.nats / r.mass).toFixed(3)} nats, ${(100 * r.hits / r.mass).toFixed(1)}% the likeliest` : "none";
  return { nats: all.nats / all.mass, text: said(all), bands: BANDS.map((top, k) => `${k === 0 ? 2 : BANDS[k - 1] + 1}${top === Infinity ? "+" : `–${top}`} (${bands[k].roots}): ${said(bands[k])}`) };
}

/** Say a reading (`readOf`) as `label`'s, with its bands. */
const sayRead = (say, label, read) => { say(`${label}: ${read.text}`); for (const band of read.bands) say(`    ${band}`); };

/**
 * **Fit each target** to the roots `laid` (`priorLaid`; the price's feature at `price`), its passes
 * on `threads` threads: says each one's held-out nats for uniform chances, a softmax of the price
 * and the trees, by how many were on offer. Gives the trees by target, and the counts; `grow` over
 * the trees' own (`TREES`).
 */
export function fitPrior(laid, price, targets, say = console.log, grow = {}, threads = undefined) {
  const trees = { ...TREES, ...grow }, { F, n, roots, start, weight, held, edges, B } = laid, made = {};
  let fitted = 0, kept = 0;
  for (const target of targets) {
    const y = laid.share[target], train = [], test = [], trainLines = [];
    for (let g = 0; g < roots; g++) {
      if (Number.isNaN(y[start[g]])) continue;
      if (held[g]) test.push(g); else { train.push(g); for (let i = start[g]; i < start[g + 1]; i++) trainLines.push(i); }
    }
    if (!train.length || !test.length) throw new Error(`the prior's ${target} needs roots both fitted and held out: ${train.length} and ${test.length}`);
    say(`${target}: ${train.length} roots fitted, ${test.length} held out`);
    let floor = 0, mass = 0; for (const g of test) { for (let i = start[g]; i < start[g + 1]; i++) if (y[i] > 0) floor -= weight[g] * y[i] * Math.log(y[i]); mass += weight[g]; }
    say(`  held out, the shares' own entropy ${(floor / mass).toFixed(3)} nats`);
    sayRead(say, "  held out, uniform", readOf(new Float64Array(n), test, laid, y));
    const scaled = new Float64Array(n), priced = (t) => { for (let i = 0; i < n; i++) scaled[i] = t * lineOf(laid, i)[price]; return scaled; };
    const temperature = TEMPERATURES.reduce((best, t) => { const nats = readOf(priced(t), train, laid, y).nats; return nats < best.nats ? { t, nats } : best; }, { t: 0, nats: Infinity }).t;
    sayRead(say, `  held out, the price times ${temperature}`, readOf(priced(temperature), test, laid, y));
    const p = new Float64Array(n), gradients = (z, g, h) => {
      for (const r of train) { softmax(z, p, start, r); const w = weight[r]; for (let i = start[r]; i < start[r + 1]; i++) { g[i] = w * (p[i] - y[i]); h[i] = w * Math.max(p[i] * (1 - p[i]), 1e-6); } }
    };
    const model = boost(B, F, edges, n, trainLines, gradients, trees, (round, z) => { if ((round + 1) % 50 === 0) say(`  the trees at ${round + 1} rounds, held out ${readOf(z, test, laid, y).text}`); }, { threads });
    sayRead(say, "  held out, the trees", readOf(model.pred, test, laid, y));
    made[target] = { base: trees.base, trees: model.trees };
    fitted += train.length; kept += test.length;
  }
  return { targets: made, fitted, held: kept };
}

/**
 * **What a prior already made reads of the roots `laid` held out** (`priorLaid`; `made` its trees
 * by target, as an asset keeps them; `at(trees, x)` reads one, `treesAt`), said as `fitPrior` says its own.
 * It gives its `score` (`scoreOf`): its nats a root, every target's summed, against a uniform
 * prior's; and the roots it read (`rows`).
 */
export function readPrior(made, laid, targets, at, say = console.log) {
  const { n, roots, start, held } = laid;
  let model = 0, naive = 0, read = 0;
  for (const target of targets) {
    const y = laid.share[target], test = [], z = new Float64Array(n);
    for (let g = 0; g < roots; g++) if (held[g] && !Number.isNaN(y[start[g]])) { test.push(g); for (let i = start[g]; i < start[g + 1]; i++) z[i] = at(made[target], lineOf(laid, i)); }
    const it = readOf(z, test, laid, y);
    sayRead(say, `${target}, held out`, it);
    model += it.nats; naive += readOf(new Float64Array(n), test, laid, y).nats; read = Math.max(read, test.length);
  }
  return { score: scoreOf(model, naive), rows: read };
}
