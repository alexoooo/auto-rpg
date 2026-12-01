import { treesAt, type Trees } from "./boosted-trees.ts";

// A Uint16 mask has half as many bits as the word clz32 reads. One bit names one leaf.
const WORD_BITS = Math.clz32(0), LEAF_BITS = WORD_BITS / 2;

/** The bin ending at the first threshold at least x. Equality takes the lower branch, as in treesAt. */
function interval(thresholds: readonly number[], x: number): number {
  let low = 0, high = thresholds.length;
  while (low < high) {
    const mid = (low + high) >>> 1;
    if (x <= thresholds[mid]!) high = mid;
    else low = mid + 1;
  }
  return low;
}

/**
 * Two forests over the same four features. For each input interval, keep the leaves each tree
 * can reach when just that feature is known. Intersect the four masks to select its one leaf.
 * Larger trees and forests with too many distinct thresholds use ordinary traversal.
 */
export function pairedTrees4(first: Trees, second: Trees): (x: readonly number[]) => readonly [number, number] {
  const ordinary = (x: readonly number[]) => [treesAt(first, x), treesAt(second, x)] as const;
  const trees = [...first.trees, ...second.trees];
  const cuts = [new Set<number>(), new Set<number>(), new Set<number>(), new Set<number>()];
  let nodes = 0;
  for (const tree of trees) {
    if (tree.length > 2 * LEAF_BITS - 1) return ordinary;
    nodes += tree.length;
    const children = new Set<number>();
    for (const node of tree) if (node.length > 1) {
      const feature = cuts[node[0]!];
      if (!feature || Number.isNaN(node[1])) return ordinary;
      feature.add(node[1]!);
      // Leaf masks describe one path per leaf. A model sharing a subtree needs traversal.
      for (const child of [node[2]!, node[3]!]) {
        if (children.has(child)) return ordinary;
        children.add(child);
      }
    }
  }
  // Bound storage in proportion to the original forests even if every split has a unique threshold.
  const bins = cuts.reduce((sum, one) => sum + one.size + 1, 0);
  if (bins * trees.length > LEAF_BITS * nodes) return ordinary;
  const thresholds = cuts.map(one => [...one].sort((a, b) => a - b));
  const masks = thresholds.map(one => Array.from({ length: one.length + 1 }, () => new Uint16Array(trees.length)));
  const values = new Float64Array(trees.length * LEAF_BITS);

  for (const [t, tree] of trees.entries()) {
    let leaf = 0;
    // Intersect the intervals down a path, restoring the parent's bound before following its sibling.
    const low = cuts.map(() => 0), high = cuts.map(one => one.size);
    const visit = (index: number): void => {
      const node = tree[index]!;
      if (node.length === 1) {
        values[t * LEAF_BITS + leaf] = node[0]!;
        for (let f = 0; f < masks.length; f++) {
          for (let bin = low[f]!; bin <= high[f]!; bin++) masks[f]![bin]![t] |= 1 << leaf;
        }
        leaf++;
        return;
      }
      const [f, threshold, below, above] = node;
      const cut = interval(thresholds[f!]!, threshold!);
      const lower = low[f!]!, upper = high[f!]!;
      high[f!] = Math.min(upper, cut);
      visit(below!);
      high[f!] = upper;
      low[f!] = Math.max(lower, cut + 1);
      visit(above!);
      low[f!] = lower;
    };
    visit(0);
  }
  return (x) => {
    const a = masks[0]![interval(thresholds[0]!, x[0]!)]!, b = masks[1]![interval(thresholds[1]!, x[1]!)]!;
    const c = masks[2]![interval(thresholds[2]!, x[2]!)]!, d = masks[3]![interval(thresholds[3]!, x[3]!)]!;
    // Keep each model's base and add its leaves in training order, including signed zero and rounding.
    const sum = (base: number, start: number, end: number): number => {
      for (let t = start; t < end; t++) {
        const leaf = WORD_BITS - 1 - Math.clz32(a[t]! & b[t]! & c[t]! & d[t]!);
        base += values[t * LEAF_BITS + leaf]!;
      }
      return base;
    };
    return [sum(first.base, 0, first.trees.length), sum(second.base, first.trees.length, trees.length)];
  };
}
