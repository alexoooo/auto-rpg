import { remembered } from "../../../../core/remembered.ts";
import type { Trees } from "../../../../core/data/heap-trees.ts";

/**
 * **Boosted trees** (`research/minds/boosted-trees.mjs`), as the state value keeps them
 * (`StateValueFit`): what they read at none, and each tree, flat: a node
 * `[worth]` ends it, `[feature, threshold, below, above]` goes to the node at `below` where the
 * feature is at most the threshold, else at `above`.
 */
export type { Trees } from "../../../../core/data/heap-trees.ts";

/** Whether `t` is boosted trees. */
export const validTrees = (t: Trees | undefined): boolean => !!t && Number.isFinite(t.base) && Array.isArray(t.trees);

/**
 * **A forest read at each of several keys** (a horizon, a phase): one forest whose feature
 * `feature` holds the key, so an asset keeps one forest where it would keep one a key; read at
 * `keys`, each as a forest of its own (`keyedForests`).
 */
export interface KeyedTrees {
  readonly feature: number;
  readonly keys: readonly number[];
  readonly forest: Trees;
}

/** Whether `v` is a keyed forest of `count` keys (`KeyedTrees`). */
export const validKeyed = (v: KeyedTrees | undefined, count: number): boolean =>
  !!v && Number.isInteger(v.feature) && Array.isArray(v.keys) && v.keys.length === count && validTrees(v.forest);

/**
 * **`model` with its feature `feature` fixed at `value`**: each split on it resolved where it falls,
 * so each tree reads the other features as `model`'s does with the feature at `value`, its leaves
 * summed in the same order to the same number.
 */
export function fixedAt(model: Trees, feature: number, value: number): Trees {
  const tree = (nodes: Trees["trees"][number]) => {
    const kept: (readonly number[])[] = [];
    const copy = (at: number): number => {
      let node = nodes[at]!;
      while (node.length > 1 && node[0] === feature) node = nodes[value <= node[1]! ? node[2]! : node[3]!]!;
      const place = kept.length;
      kept.push(node);
      if (node.length > 1) {
        const below = copy(node[2]!);
        kept[place] = [node[0]!, node[1]!, below, copy(node[3]!)];
      }
      return place;
    };
    copy(0);
    return kept;
  };
  return { base: model.base, trees: model.trees.map(tree) };
}

/** **Each key's forest** of `model` (`KeyedTrees`), in the order of its keys, made once. */
export const keyedForests = remembered((model: KeyedTrees): readonly Trees[] =>
  model.keys.map((key) => fixedAt(model.forest, model.feature, key)));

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
  let splits = 0;
  let ends = 0;
  const refs = trees.map(nodes => Int32Array.from(nodes, node => node.length > 1 ? splits++ : ~ends++));
  const roots = new Int32Array(trees.length);
  const feature = new Int32Array(splits);
  const threshold = new Float64Array(splits);
  const children = new Int32Array(2 * splits);
  const leaves = new Float64Array(ends);
  trees.forEach((nodes, t) => {
    const ref = refs[t]!;
    roots[t] = ref[0]!;
    nodes.forEach((node, i) => {
      const k = ref[i]!;
      if (k < 0) {
        leaves[~k] = node[0]!;
        return;
      }
      feature[k] = node[0]!;
      threshold[k] = node[1]!;
      children[2 * k] = ref[node[2]!]!;
      children[2 * k + 1] = ref[node[3]!]!;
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
  const byFeature = new Map<number, Map<number, number>>();
  const features: number[] = [];
  const thresholds: number[] = [];
  const forests = models.map(model => {
    const { roots, children, leaves, feature, threshold } = laid(model);
    const tests = feature.map((f, k) => {
      let cuts = byFeature.get(f);
      if (!cuts) byFeature.set(f, cuts = new Map());
      const value = threshold[k]!;
      const known = cuts.get(value);
      if (known !== undefined) return known;
      const index = features.length;
      features.push(f);
      thresholds.push(value);
      cuts.set(value, index);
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
