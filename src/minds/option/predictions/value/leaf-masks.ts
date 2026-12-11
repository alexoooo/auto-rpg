import type { Trees } from "./boosted-trees.ts";

// One bit per leaf in the word read by clz32.
export const WORD_BITS = Math.clz32(0);

/** The bin ending at the first threshold at least x. Equality takes the lower branch. */
export function interval(thresholds: readonly number[], x: number): number {
  let low = 0;
  let high = thresholds.length;
  while (low < high) {
    const mid = (low + high) >>> 1;
    if (x <= thresholds[mid]!) high = mid;
    else low = mid + 1;
  }
  return low;
}

/**
 * **A forest's leaf masks** (`leafMasks`): for each field and each of its intervals, the leaves
 * each tree can still reach (`rows`, a word a tree); every leaf of each tree (`all`); and each
 * leaf's value, `stride` places a tree (`values`).
 */
export interface LeafMasks {
  readonly rows: (Uint16Array | Uint32Array)[][];
  readonly all: Uint16Array | Uint32Array;
  readonly values: Float64Array;
  readonly stride: number;
}

/** For each feature interval, the leaves each tree can still reach. All rows are in tree
 * order. A tree with shared subtrees or too many leaves uses the ordinary reader instead. */
export function leafMasks(trees: Trees["trees"], fields: readonly { feature: number; thresholds: readonly number[] }[],
                          Word: Uint16ArrayConstructor | Uint32ArrayConstructor): LeafMasks | null {
  const stride = WORD_BITS * Word.BYTES_PER_ELEMENT / Uint32Array.BYTES_PER_ELEMENT;
  const fieldAt = new Map(fields.map((field, i) => [field.feature, i]));
  let nodes = 0;
  for (const tree of trees) {
    if (tree.length > 2 * stride - 1) return null;
    nodes += tree.length;
    const seen = new Set<number>();
    for (const node of tree) if (node.length > 1) {
      if (!fieldAt.has(node[0]!) || Number.isNaN(node[1]!)) return null;
      for (const child of [node[2]!, node[3]!]) {
        if (seen.has(child)) return null;
        seen.add(child);
      }
    }
  }
  // Bound table storage in proportion to the forest even when every threshold is distinct.
  const bins = fields.reduce((n, field) => n + field.thresholds.length + 1, 0);
  if (bins * trees.length > stride * nodes) return null;
  const all = new Word(trees.length);
  const rows = fields.map(field => Array.from({ length: field.thresholds.length + 1 }, () => new Word(trees.length).fill(-1)));
  const values = new Float64Array(trees.length * stride);
  for (const [t, tree] of trees.entries()) {
    let leaf = 0;
    // A split excludes its opposite subtree from every bin of this feature. Repeated
    // tests on the same path keep excluding leaves from the same rows.
    const visit = (index: number): number => {
      const node = tree[index]!;
      if (node.length === 1) {
        values[t * stride + leaf] = node[0]!;
        return 1 << leaf++;
      }
      const below = visit(node[2]!);
      const above = visit(node[3]!);
      const f = fieldAt.get(node[0]!)!;
      const cut = interval(fields[f]!.thresholds, node[1]!);
      const bins = rows[f]!;
      for (let bin = 0; bin < bins.length; bin++) bins[bin]![t] &= ~(bin <= cut ? above : below);
      return below | above;
    };
    all[t] = visit(0);
    for (const bins of rows) for (const row of bins) row[t] &= all[t]!;
  }
  return { rows, all, values, stride };
}
