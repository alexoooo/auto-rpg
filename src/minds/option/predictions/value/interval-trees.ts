import { treesAt, type Trees } from "./boosted-trees.ts";
import { interval, leafMasks, WORD_BITS } from "./leaf-masks.ts";

/**
 * Two forests over the same four features. For each input interval, keep the leaves each tree
 * can reach when just that feature is known. Intersect the four masks to select its one leaf.
 * Larger trees and forests with too many distinct thresholds use ordinary traversal.
 */
export function pairedTrees4(first: Trees, second: Trees): (x: readonly number[]) => readonly [number, number] {
  const ordinary = (x: readonly number[]) => [treesAt(first, x), treesAt(second, x)] as const;
  const trees = [...first.trees, ...second.trees];
  const cuts = [new Set<number>(), new Set<number>(), new Set<number>(), new Set<number>()];
  for (const tree of trees) for (const node of tree) if (node.length > 1) cuts[node[0]!]?.add(node[1]!);
  const thresholds = cuts.map(one => [...one].sort((a, b) => a - b));
  const table = leafMasks(trees, thresholds.map((thresholds, feature) => ({ feature, thresholds })), Uint16Array);
  if (!table) return ordinary;
  const { rows: masks, values, stride } = table;
  return (x) => {
    const a = masks[0]![interval(thresholds[0]!, x[0]!)]!;
    const b = masks[1]![interval(thresholds[1]!, x[1]!)]!;
    const c = masks[2]![interval(thresholds[2]!, x[2]!)]!;
    const d = masks[3]![interval(thresholds[3]!, x[3]!)]!;
    // Keep each model's base and add its leaves in training order, including signed zero and rounding.
    const sum = (base: number, start: number, end: number): number => {
      for (let t = start; t < end; t++) {
        const leaf = WORD_BITS - 1 - Math.clz32(a[t]! & b[t]! & c[t]! & d[t]!);
        base += values[t * stride + leaf]!;
      }
      return base;
    };
    return [sum(first.base, 0, first.trees.length), sum(second.base, first.trees.length, trees.length)];
  };
}
