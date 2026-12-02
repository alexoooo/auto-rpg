/**
 * **Boosted trees** (`research/minds/boosted-trees.mjs`), as the fitted value keeps them
 * (`FittedValue`): what they read at none, and each tree, flat: a node
 * `[worth]` ends it, `[feature, threshold, below, above]` goes to the node at `below` where the
 * feature is at most the threshold, else at `above`.
 */
export interface Trees { readonly base: number; readonly trees: readonly (readonly (readonly number[])[])[] }

/** Whether `t` is boosted trees. */
export const validTrees = (t: Trees | undefined): boolean => !!t && Number.isFinite(t.base) && Array.isArray(t.trees);

/** Nonnegative references name split nodes; the bitwise complement of a leaf's index names
 * that leaf. Both children and roots use the same reference, so a walk can stop on arrival. */
interface Laid {
  readonly roots: Int32Array;
  readonly feature: Int32Array;
  readonly threshold: Float64Array;
  readonly children: Int32Array;
  readonly leaves: Float64Array;
}

/** Each kept model's layout, made the first time it is walked: its trees are frozen data, so it never changes. */
const LAID = new WeakMap<Trees, Laid>();

/** `model`'s trees laid out to walk (`Laid`). */
function laid(model: Trees): Laid {
  const known = LAID.get(model);
  if (known) return known;
  const made = layout(model.trees);
  LAID.set(model, made);
  return made;
}

function layout(trees: Trees["trees"]): Laid {
  let splits = 0, ends = 0;
  const refs = trees.map(nodes => Int32Array.from(nodes, node => node.length > 1 ? splits++ : ~ends++));
  const roots = new Int32Array(trees.length), feature = new Int32Array(splits), threshold = new Float64Array(splits);
  const children = new Int32Array(2 * splits), leaves = new Float64Array(ends);
  trees.forEach((nodes, t) => {
    const ref = refs[t]!;
    roots[t] = ref[0]!;
    nodes.forEach((node, i) => {
      const k = ref[i]!;
      if (k < 0) { leaves[~k] = node[0]!; return; }
      feature[k] = node[0]!; threshold[k] = node[1]!;
      children[2 * k] = ref[node[2]!]!; children[2 * k + 1] = ref[node[3]!]!;
    });
  });
  return { roots, feature, threshold, children, leaves };
}

/** Trees' worth at features `x`: what they read at none, and each tree's end in turn. */
export function treesAt(model: Trees, x: readonly number[]): number {
  return sumTrees(model, laid(model), x);
}

function sumTrees(model: Trees, { roots, feature, threshold, children, leaves }: Laid, x: readonly number[]): number {
  let worth = model.base;
  for (let t = 0; t < roots.length; t++) {
    let k = roots[t]!;
    while (k >= 0) k = children[k * 2 + (x[feature[k]!]! <= threshold[k]! ? 0 : 1)]!;
    worth += leaves[~k]!;
  }
  return worth;
}

/** Forests that read the same feature vector. Give each distinct split test one result, then
 * walk only the requested forests, accumulating their leaves in the original order. */
export function sharedTrees(models: readonly Trees[]) {
  const byFeature = new Map<number, Map<number, number>>(), features: number[] = [], thresholds: number[] = [];
  const forests = models.map(model => {
    const { roots, children, leaves, feature, threshold } = laid(model);
    const tests = feature.map((f, k) => {
      let cuts = byFeature.get(f);
      if (!cuts) byFeature.set(f, cuts = new Map());
      const value = threshold[k]!, known = cuts.get(value);
      if (known !== undefined) return known;
      const index = features.length;
      features.push(f); thresholds.push(value); cuts.set(value, index);
      return index;
    });
    return { base: model.base, roots, children, leaves, tests };
  });
  const upper = new Uint8Array(features.length);
  return (x: readonly number[], first: number, end: number) => {
    for (let i = 0; i < upper.length; i++) upper[i] = x[features[i]!]! <= thresholds[i]! ? 0 : 1;
    const values: number[] = [];
    for (let index = first; index < end; index++) {
      const { base, roots, children, leaves, tests } = forests[index]!;
      let worth = base;
      for (let t = 0; t < roots.length; t++) {
        let k = roots[t]!;
        while (k >= 0) k = children[2 * k + upper[tests[k]!]!]!;
        worth += leaves[~k]!;
      }
      values.push(worth);
    }
    return values;
  };
}

/** The bin ending at the first threshold at least x. Equality takes the lower branch. */
export function interval(thresholds: readonly number[], x: number): number {
  let low = 0, high = thresholds.length;
  while (low < high) {
    const mid = (low + high) >>> 1;
    if (x <= thresholds[mid]!) high = mid;
    else low = mid + 1;
  }
  return low;
}

/** Read forests on the same move. Each distinct feature/threshold test has one byte shared
 * by all its occurrences. The first `shared` features stay fixed while the situation owns x. */
export function moveTrees(models: readonly [Trees, Trees], shared: number): (x: readonly number[]) => readonly [number, number];
export function moveTrees(models: readonly [Trees], shared: number): (x: readonly number[]) => readonly [number];
export function moveTrees(models: readonly Trees[], shared: number): (x: readonly number[]) => readonly number[] {
  const { roots, feature: test, threshold: value, children, leaves } = layout(models.flatMap(model => model.trees));
  let end = 0;
  const runs = models.map(model => {
    const from = end;
    end += model.trees.length;
    return { base: model.base, from, end };
  });
  const cuts: Set<number>[] = [];
  for (let k = 0; k < test.length; k++) {
    const feature = test[k]!, threshold = value[k]!;
    if (feature >= 0 && !Number.isNaN(threshold)) (cuts[feature] ??= new Set()).add(threshold);
  }

  // Byte zero takes the upper branch for a NaN threshold. The other bytes are in feature order.
  let size = 1;
  const fields = cuts.flatMap((cuts, feature) => {
    const thresholds = [...cuts].sort((a, b) => a - b), offset = size;
    size += thresholds.length;
    return [{ feature, thresholds, offset, bin: -1 }];
  });
  const byFeature = new Map(fields.map(field => [field.feature, field]));
  const moving = fields.filter(field => field.feature >= shared), fixed = fields.filter(field => field.feature < shared);
  const firstMove = moving[0]?.offset ?? size;
  const upper = new Uint8Array(size);
  upper[0] = 1;
  for (let k = 0; k < test.length; k++) {
    const field = byFeature.get(test[k]!), threshold = value[k]!;
    test[k] = Number.isNaN(threshold) ? 0 : field!.offset + interval(field!.thresholds, threshold);
  }

  /** Change only the branch tests between the old bin and the new one. */
  function classify(field: typeof fields[number], x: readonly number[]): boolean {
    const { thresholds, offset } = field, bin = interval(thresholds, x[field.feature]!);
    if (bin === field.bin) return false;
    const last = Math.max(0, field.bin);
    upper.fill(bin > last ? 1 : 0, offset + Math.min(last, bin), offset + Math.max(last, bin));
    field.bin = bin;
    return true;
  }
  // Moves with identical bins take identical branches. Use a numeric key only where it is exact.
  const repeats = Number.isSafeInteger(moving.reduce((n, field) => n * (field.thresholds.length + 1), 1))
    ? new Map<number, readonly number[]>() : undefined;
  const starts = new Int32Array(roots.length);
  function sum(base: number, from: number, end: number) {
    let worth = base;
    for (let t = from; t < end; t++) {
      let k = starts[t]!;
      while (k >= 0) k = children[k * 2 + upper[test[k]!]!]!;
      worth += leaves[~k]!;
    }
    return worth;
  }
  let previous: readonly number[] | null = null;
  return (x) => {
    if (x !== previous) {
      repeats?.clear();
      let changed = previous === null;
      for (const field of fixed) if (classify(field, x)) changed = true;
      if (changed) {
        for (let t = 0; t < roots.length; t++) {
          let k = roots[t]!;
          while (k >= 0 && test[k]! < firstMove) k = children[k * 2 + upper[test[k]!]!]!;
          starts[t] = k;
        }
      }
      previous = x;
    }
    let key = 0;
    for (const field of moving) { classify(field, x); key = key * (field.thresholds.length + 1) + field.bin; }
    const known = repeats?.get(key);
    if (known) return known;
    const worth = runs.map(run => sum(run.base, run.from, run.end));
    repeats?.set(key, worth);
    return worth;
  };
}
