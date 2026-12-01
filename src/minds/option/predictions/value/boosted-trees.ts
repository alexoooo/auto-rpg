/**
 * **Boosted trees** (`research/minds/boosted-trees.mjs`), as the fitted value keeps them
 * (`FittedValue`): what they read at none, and each tree, flat: a node
 * `[worth]` ends it, `[feature, threshold, below, above]` goes to the node at `below` where the
 * feature is at most the threshold, else at `above`.
 */
export interface Trees { readonly base: number; readonly trees: readonly (readonly (readonly number[])[])[] }

/** Whether `t` is boosted trees. */
export const validTrees = (t: Trees | undefined): boolean => !!t && Number.isFinite(t.base) && Array.isArray(t.trees);

/**
 * **Trees laid out to walk**: every tree's nodes in one run, each node's feature (-1 at an end), its
 * threshold or, at an end, its worth, and where below and above lead; and where each tree starts.
 * The same numbers as the trees, kept in typed arrays so a walk reads no nested arrays.
 */
interface Laid { readonly roots: Int32Array; readonly feature: Int32Array; readonly value: Float64Array; readonly children: Int32Array }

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
  const count = trees.reduce((sum, nodes) => sum + nodes.length, 0);
  const roots = new Int32Array(trees.length), feature = new Int32Array(count), value = new Float64Array(count), children = new Int32Array(count * 2);
  let at = 0;
  trees.forEach((nodes, t) => {
    roots[t] = at;
    nodes.forEach((node, i) => {
      const k = at + i;
      if (node.length > 1) { feature[k] = node[0]!; value[k] = node[1]!; children[k * 2] = at + node[2]!; children[k * 2 + 1] = at + node[3]!; }
      else { feature[k] = -1; value[k] = node[0]!; }
    });
    at += nodes.length;
  });
  return { roots, feature, value, children };
}

/** Trees' worth at features `x`: what they read at none, and each tree's end in turn. */
export function treesAt(model: Trees, x: readonly number[]): number {
  return sumTrees(model, laid(model), x);
}

function sumTrees(model: Trees, { roots, feature, value, children }: Laid, x: readonly number[]): number {
  let worth = model.base;
  for (let t = 0; t < roots.length; t++) {
    let k = roots[t]!;
    for (let f = feature[k]!; f >= 0; f = feature[k]!) k = children[k * 2 + (x[f]! <= value[k]! ? 0 : 1)]!;
    worth += value[k]!;
  }
  return worth;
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

/** Read two forests on the same move. Each distinct feature/threshold test has one byte shared
 * by all its occurrences. The first `shared` features stay fixed while the situation owns x. */
export function pairedMoveTrees(first: Trees, second: Trees, shared: number): (x: readonly number[]) => readonly [number, number] {
  const { roots, feature: test, value, children } = layout([...first.trees, ...second.trees]);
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
    return [{ feature, thresholds, offset }];
  });
  const byFeature = new Map(fields.map(field => [field.feature, field]));
  const moving = fields.filter(field => field.feature >= shared), fixed = fields.filter(field => field.feature < shared);
  const firstMove = moving[0]?.offset ?? size;
  const upper = new Uint8Array(size);
  upper[0] = 1;
  for (let k = 0; k < test.length; k++) {
    if (test[k]! < 0) continue;
    const field = byFeature.get(test[k]!), threshold = value[k]!;
    test[k] = Number.isNaN(threshold) ? 0 : field!.offset + interval(field!.thresholds, threshold);
  }

  function classify(which: typeof fields, x: readonly number[]) {
    for (const { feature, thresholds, offset } of which) {
      const at = offset + interval(thresholds, x[feature]!);
      upper.fill(1, offset, at);
      upper.fill(0, at, offset + thresholds.length);
    }
  }
  const starts = new Int32Array(roots.length);
  function sum(base: number, from: number, end: number) {
    let worth = base;
    for (let t = from; t < end; t++) {
      let k = starts[t]!;
      while (test[k]! >= 0) k = children[k * 2 + upper[test[k]!]!]!;
      worth += value[k]!;
    }
    return worth;
  }
  let previous: readonly number[] | null = null;
  return (x) => {
    if (x !== previous) {
      classify(fixed, x);
      for (let t = 0; t < roots.length; t++) {
        let k = roots[t]!;
        while (test[k]! >= 0 && test[k]! < firstMove) k = children[k * 2 + upper[test[k]!]!]!;
        starts[t] = k;
      }
      previous = x;
    }
    classify(moving, x);
    return [sum(first.base, 0, first.trees.length), sum(second.base, first.trees.length, roots.length)];
  };
}
