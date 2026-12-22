/**
 * **What a fitted asset may hold** (the owner: "at most the models should be a few KB"; "a tree should
 * be much less than 1KB"): `BUDGET` bytes of JSON as written, every phase, horizon and output in it.
 * A fit is made to fit it: one forest an output, a horizon, phase, gait or posture a feature its
 * trees split on (`keyedRows`, `keyed`); trees three levels deep (`COMPACT`) kept in heap order as
 * bytes, 30 a tree (`packed`); as many as read best held out within the budget (`heldOutBest`); numbers to three
 * significant figures (`near`); an origin of one short line (`originOf`). `fitOne` refuses an
 * asset past it.
 */
import { createHash } from "node:crypto";
import { binned, binsOf, weightedSquaredEach } from "./boosted-trees.mjs";
import { NO_FEATURE } from "../../src/core/data/heap-trees.ts";

/** The most bytes of JSON a fitted asset of trees holds, as written. */
export const BUDGET = 4096;

/**
 * The most bytes of JSON a fitted asset with no trees holds (a table, the ground's tries): a model
 * is a few KB (the owner), and a table grows with the record where nothing bounds it.
 */
export const TABLE_BUDGET = 8192;

/**
 * **How a fit's trees grow**: three levels, so a tree holds at most fifteen nodes; a rate high enough
 * that tens of trees learn what hundreds at a slower one would; at most `rounds`, of which a fit
 * keeps the first that read best held out within the budget (`heldOutBest`).
 */
export const COMPACT = Object.freeze({ depth: 3, rate: .3, rounds: 60 });

/** The bytes `asset` takes written (`fitOne` writes it so, a newline after). */
export const sizeOf = (asset) => Buffer.byteLength(JSON.stringify(asset)) + 1;

/** `x` to three significant figures, a whole number as it is (a count, a feature's place). */
export const near = (x) => typeof x === "number" && Number.isFinite(x) && !Number.isInteger(x) ? Number(x.toPrecision(3)) : x;

/** Every number of `value`, an object or array of them, to three significant figures (`near`). */
export const nearAll = (value) => JSON.parse(JSON.stringify(value, (_, v) => near(v)));

/** The levels of splits a tree of `nodes` (`Trees`' node lists) holds below its root, its root's one. */
const depthOf = (nodes, k = 0) => nodes[k].length === 1 ? 0 : 1 + Math.max(depthOf(nodes, nodes[k][2]), depthOf(nodes, nodes[k][3]));

/**
 * **The first `count` of `model`'s trees in heap order as bytes** (`Trees` to `ByteTrees`, `asBytes`),
 * each as deep as the deepest of them: each split its feature and its threshold's place among that
 * feature's cuts (every threshold of the trees kept, to three significant figures, `near`), an
 * unsplit place going on below; the base to three significant figures.
 */
export function packed({ base, trees }, count = trees.length) {
  const kept = trees.slice(0, count), depth = Math.max(1, ...kept.map((nodes) => depthOf(nodes))), splits = 2 ** depth - 1, seen = [];
  for (const nodes of kept) for (const node of nodes) if (node.length > 1) (seen[node[0]] ??= new Set()).add(near(node[1]));
  const cuts = Array.from({ length: seen.length }, (_, f) => [...seen[f] ?? []].sort((a, b) => a - b));
  const heap = kept.flatMap((nodes) => {
    const tree = Array.from({ length: 3 * splits + 1 }, (_, k) => k < 2 * splits && k % 2 === 0 ? -1 : 0);
    const place = (k, at) => {
      const node = nodes[k];
      if (node.length === 1) {
        let leaf = at;
        while (leaf < splits) leaf = 2 * leaf + 1;
        tree[2 * splits + leaf - splits] = node[0];
        return;
      }
      tree[2 * at] = node[0];
      tree[2 * at + 1] = cuts[node[0]].indexOf(near(node[1]));
      place(node[2], 2 * at + 1);
      place(node[3], 2 * at + 2);
    };
    place(0, 0);
    return tree;
  });
  return asBytes({ base: near(base), depth, cuts, heap });
}

/**
 * **A forest in heap order as bytes** (`HeapTrees` to `ByteTrees`): each split a byte of its
 * feature (`NO_FEATURE` for none) and one of its cut's place, each leaf a signed 16-bit whole
 * number of the forest's `scale`, the largest leaf's 32767th.
 */
function asBytes({ base, depth, cuts, heap }) {
  const splits = 2 ** depth - 1, span = 3 * splits + 1, count = heap.length / span, bytes = Buffer.alloc(count * (4 * splits + 2));
  let most = 0;
  for (let t = 0; t < count; t++) for (let k = 0; k <= splits; k++) most = Math.max(most, Math.abs(heap[t * span + 2 * splits + k]));
  const scale = most > 0 ? Number((most / 32767).toPrecision(6)) : 1;
  for (let t = 0; t < count; t++) {
    const at = t * (4 * splits + 2);
    for (let k = 0; k < splits; k++) {
      const feature = heap[t * span + 2 * k], cut = heap[t * span + 2 * k + 1];
      if (feature >= NO_FEATURE || cut > 255) throw new Error(`a split past a byte: feature ${feature}, cut ${cut}`);
      bytes[at + 2 * k] = feature < 0 ? NO_FEATURE : feature;
      bytes[at + 2 * k + 1] = cut;
    }
    for (let k = 0; k <= splits; k++) bytes.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(heap[t * span + 2 * splits + k] / scale))), at + 2 * splits + 2 * k);
  }
  return { base, depth, cuts, scale, bytes: bytes.toString("base64") };
}

/**
 * **A forest of one tree reading `means`, one a key** of `keys` (rising) at the feature `feature`:
 * a keyed predictor's naive predictor, each key's mean alone (at most `2 ** depth` keys).
 */
export function keyMeans(feature, keys, means) {
  const nodes = [];
  const add = (low, high) => {
    if (high - low === 1) { nodes.push([means[low]]); return nodes.length - 1; }
    const mid = (low + high) >> 1, at = nodes.length;
    nodes.push(null);
    const below = add(low, mid);
    nodes[at] = [feature, (keys[mid - 1] + keys[mid]) / 2, below, add(mid, high)];
    return at;
  };
  add(0, keys.length);
  return packed({ base: 0, trees: [nodes] });
}

/** **The most trees `make(count)` holds within the budget**, `count` from none to `most`; an error where even none is past it. */
export function mostWithin(make, most) {
  const none = sizeOf(make(0));
  if (none > BUDGET) throw new Error(`${none} bytes with no tree, past the ${BUDGET} an asset holds`);
  let low = 0, high = most;
  while (low < high) {
    const mid = Math.ceil((low + high) / 2);
    if (sizeOf(make(mid)) <= BUDGET) low = mid; else high = mid - 1;
  }
  return low;
}

/** **The asset `make(count)` makes at the most trees a forest the budget holds** (`mostWithin`): a tool that holds nothing out. */
export const withinBudget = (make, most) => make(mostWithin(make, most));

/** How many trees apart the counts are that a fit's held-out score is read at (`heldOutBest`). */
export const STEP = 5;

/**
 * **The asset of the best held-out score** among `make(count)` for counts `STEP` apart from none to
 * the most the budget holds, and that most (`mostWithin`), each read by `scoreOf`: the rounds a
 * fit's forests stop at. Where `make` holds no trees (a table, the ground's tries), its one asset,
 * refused past `TABLE_BUDGET`. The asset, its count of trees and its score.
 */
export function heldOutBest(make, most, scoreOf) {
  const none = make(0), size = sizeOf(none);
  if (sizeOf(make(most)) === size) {
    if (size > TABLE_BUDGET) throw new Error(`a table of ${size} bytes, past the ${TABLE_BUDGET} an asset with no trees holds`);
    return { asset: none, count: 0, score: scoreOf(none) ?? -Infinity };
  }
  const top = mostWithin(make, most);
  const counts = [...new Set([...Array.from({ length: Math.floor(top / STEP) + 1 }, (_, k) => k * STEP), top])];
  let best = null;
  for (const count of counts) {
    const asset = make(count), score = scoreOf(asset) ?? -Infinity;
    if (!best || score > best.score) best = { asset, count, score };
  }
  return best;
}

/** The most rows a keyed forest is fitted to, every key's together: a forest of a few shallow trees learns no more from more. */
export const MOST_ROWS = 1_000_000;

/** **At most `most` of `rows`** (row indices), spread evenly through them in their order. */
export const spread = (rows, most) => rows.length <= most ? rows : Array.from({ length: most }, (_, j) => rows[Math.floor(j * rows.length / most)]);

/**
 * **The rows `rows` read at each of `keys`** (row indices into `X`, `F` features a row end to end):
 * each key's after the last, each row's features and then the key's value, for one forest of them
 * all (`keyed`). Row `k * rows.length + j` is row `rows[j]` at key `k`.
 */
export function keyedRows(X, F, rows, keys) {
  const m = rows.length, out = new Float64Array(m * keys.length * (F + 1));
  keys.forEach((key, k) => rows.forEach((i, j) => {
    const at = (k * m + j) * (F + 1);
    out.set(X.subarray(i * F, (i + 1) * F), at);
    out[at + F] = key;
  }));
  return out;
}

/**
 * **One forest a key-read output** (`KeyedTrees`), fitted by squared error to the rows `train`
 * of `X` (`F` features a row) read at each of `keys` (`keyedRows`, `spread` to `MOST_ROWS` in
 * all): each output `yOf(k, i)`, row `i`'s at the key at `k`, weighed `weightOf(k, i)` (none
 * where the row has nothing at that key; `weightedSquaredEach`, `options` its trees). Each forest
 * as `boost` gives it.
 */
export function keyedSquared(X, F, train, keys, outputs, weightOf, options) {
  const rows = spread(train, Math.floor(MOST_ROWS / keys.length)), m = rows.length, N = m * keys.length, G = F + 1;
  const stacked = keyedRows(X, F, rows, keys), edges = binsOf(stacked, N, G, options.bins), B = binned(stacked, N, G, edges);
  const weight = Float64Array.from({ length: N }, (_, r) => weightOf(Math.floor(r / m), rows[r % m]));
  const ys = outputs.map((yOf) => Float64Array.from({ length: N }, (_, r) => yOf(Math.floor(r / m), rows[r % m])));
  return weightedSquaredEach(B, G, edges, N, Array.from({ length: N }, (_, r) => r), weight, ys, options);
}

/** **A keyed forest** (`KeyedTrees`) of `model`'s first `count` trees in heap order (`packed`), its key the feature after the `F` the rows hold, read at `keys`. */
export const keyed = (model, F, keys, count) => ({ feature: F, keys, forest: packed(model, count) });

/**
 * **A fitted asset's origin**, one short line: what made it, how many of `what` it was fitted to and
 * held out, and how many matchups of the record, on which protocols, which rows (`rowSetOf`), at
 * the newest commit (`about`, `aboutOf`).
 */
export const originOf = (about, what, fitted, held) => `${fitted} ${what} fitted, ${held} held out, of ${about.matchups} matchups (${about.protocols.join(", ")})`
  + `${about.rows ? `, rows ${about.rows}` : ""} to ${about.commit?.slice(0, 9) ?? "no commit"}`;

/**
 * **The rows a reading read, named** (`statesOf`): a hash of each row's matchup, key and date, in
 * any order. The hub prunes its record past each group's budget, so two readings by the same time
 * may read different rows; two that name the same read the same.
 */
export const rowSetOf = (rows) => createHash("sha256").update(rows.map((row) => `${row.matchup}\0${row.key}\0${row.date}`).sort().join("\n")).digest("hex").slice(0, 8);

/**
 * **What an asset says of the record it is fitted to** (`statesOf`'s `record`): how many
 * matchups, their protocols, the rows read (`rowSetOf`), the last commit (`originOf`) and the
 * bodies its bouts played, each as numbers; plain, so a worker making assets needs no record.
 */
export const aboutOf = (record) => ({ matchups: record.matchups.length, protocols: record.protocols, rows: record.rowSet ?? null,
  commit: record.commits.at(-1) ?? null, bodies: nearAll([...record.bodies.values()]) });
