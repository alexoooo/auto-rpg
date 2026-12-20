import { remembered } from "../../../../core/remembered.ts";
import { interval, leafMasks, WORD_BITS, type LeafMasks } from "./leaf-masks.ts";

/**
 * **Boosted trees** (`research/minds/boosted-trees.mjs`), as the state value keeps them
 * (`StateValueFit`): what they read at none, and each tree, flat: a node
 * `[worth]` ends it, `[feature, threshold, below, above]` goes to the node at `below` where the
 * feature is at most the threshold, else at `above`.
 */
export interface Trees {
  readonly base: number;
  readonly trees: readonly (readonly (readonly number[])[])[]
}

/** Whether `t` is boosted trees. */
export const validTrees = (t: Trees | undefined): boolean => !!t && Number.isFinite(t.base) && Array.isArray(t.trees);

/**
 * **Boosted trees as an asset keeps them, in heap order**: each tree `depth` levels deep, its
 * splits level by level and then its leaves, end to end in `heap`, every tree as long: a split is
 * its feature and the place of its threshold among that feature's `cuts`, a feature below none
 * going on to the split or leaf below; a node's children are at twice its place and one more and
 * two more. Read as `Trees` (`heapTrees`) once loaded (`unpackedTrees`).
 */
export interface HeapTrees {
  readonly base: number;
  readonly depth: number;
  readonly cuts: readonly (readonly number[])[];
  readonly heap: readonly number[];
}

/** Whether `v` is a forest in heap order (`HeapTrees`). */
const isHeap = (v: unknown): v is HeapTrees =>
  !!v && typeof v === "object" && Array.isArray((v as HeapTrees).heap) && Array.isArray((v as HeapTrees).cuts);

/** **`model` read as `Trees`**: each tree's nodes from its root, a split going below where the feature is at most its cut. */
export function heapTrees(model: HeapTrees): Trees {
  const splits = (1 << model.depth) - 1;
  const span = 2 * splits + splits + 1;
  const count = model.heap.length / span;
  const trees = Array.from({ length: count }, (_, t) => {
    const at = t * span;
    const nodes: (readonly number[])[] = [];
    const add = (place: number): number => {
      if (place >= splits) {
        nodes.push([model.heap[at + 2 * splits + place - splits]!]);
        return nodes.length - 1;
      }
      const feature = model.heap[at + 2 * place]!;
      if (feature < 0) return add(2 * place + 1);
      const index = nodes.length;
      nodes.push([]);
      const below = add(2 * place + 1);
      nodes[index] = [feature, model.cuts[feature]![model.heap[at + 2 * place + 1]!]!, below, add(2 * place + 2)];
      return index;
    };
    add(0);
    return nodes;
  });
  return { base: model.base, trees };
}

/**
 * **`value` with each forest in heap order in it read as `Trees`** (`heapTrees`), the rest as it is:
 * `value` itself where it holds none.
 */
export function unpackedTrees(value: unknown): unknown {
  if (isHeap(value)) return heapTrees(value);
  if (!value || typeof value !== "object") return value;
  if (Array.isArray(value)) {
    const read = value.map(unpackedTrees);
    return read.every((one, i) => one === value[i]) ? value : read;
  }
  const entries = Object.entries(value);
  const read = entries.map(([key, one]) => [key, unpackedTrees(one)] as const);
  return read.every(([, one], i) => one === entries[i]![1]) ? value : Object.fromEntries(read);
}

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

/** Read forests on the same move. The first `shared` features stay fixed while the situation
 * owns x, so moves in that situation share the leaves its features admit. */
export function moveTrees(models: readonly [Trees, Trees], shared: number): (x: readonly number[]) => readonly [number, number];
export function moveTrees(models: readonly [Trees], shared: number): (x: readonly number[]) => readonly [number];
export function moveTrees(models: readonly Trees[], shared: number): (x: readonly number[]) => readonly number[] {
  const trees = models.flatMap(model => model.trees);
  let end = 0;
  const runs = models.map(model => {
    const from = end;
    end += model.trees.length;
    return { base: model.base, from, end };
  });
  const cuts: Set<number>[] = [];
  for (const tree of trees) for (const node of tree) if (node.length > 1) {
    const feature = node[0]!;
    const threshold = node[1]!;
    if (feature >= 0 && !Number.isNaN(threshold)) (cuts[feature] ??= new Set()).add(threshold);
  }

  // Byte zero takes the upper branch for a NaN threshold. The other bytes are in feature order.
  let size = 1;
  const fields = cuts.flatMap((cuts, feature) => {
    const thresholds = [...cuts].sort((a, b) => a - b);
    const offset = size;
    size += thresholds.length;
    return [{ feature, thresholds, offset, bin: -1 }];
  });
  const moving = fields.filter(field => field.feature >= shared);
  const fixed = fields.filter(field => field.feature < shared);
  const table = leafMasks(trees, fields, Uint32Array);
  const reader = table ? moveLeaves(table, fields, fixed.length) : moveBranches(trees, fields, moving[0]?.offset ?? size, size);
  /** Change only the branch tests between the old bin and the new one. */
  function classify(field: typeof fields[number], x: readonly number[]): boolean {
    const { thresholds, offset } = field;
    const bin = interval(thresholds, x[field.feature]!);
    if (bin === field.bin) return false;
    const last = Math.max(0, field.bin);
    reader.upper?.fill(bin > last ? 1 : 0, offset + Math.min(last, bin), offset + Math.max(last, bin));
    field.bin = bin;
    return true;
  }
  // Moves with identical bins take identical branches. Use a numeric key only where it is exact.
  const repeats = Number.isSafeInteger(moving.reduce((n, field) => n * (field.thresholds.length + 1), 1))
    ? new Map<number, readonly number[]>() : undefined;
  let previous: readonly number[] | null = null;
  return (x) => {
    if (x !== previous) {
      repeats?.clear();
      let changed = previous === null;
      for (const field of fixed) if (classify(field, x)) changed = true;
      if (changed) reader.situation();
      previous = x;
    }
    let key = 0;
    for (const field of moving) {
      classify(field, x);
      key = key * (field.thresholds.length + 1) + field.bin;
    }
    const known = repeats?.get(key);
    if (known) return known;
    reader.move?.();
    const worth = runs.map(run => reader.sum(run.base, run.from, run.end));
    repeats?.set(key, worth);
    return worth;
  };
}

/** Shared test bytes and fixed prefixes for forests outside the leaf table's limits. */
function moveBranches(trees: Trees["trees"], fields: readonly { feature: number; thresholds: number[]; offset: number }[],
                      firstMove: number, size: number) {
  const { roots, feature: test, threshold: value, children, leaves } = layout(trees);
  const byFeature = new Map(fields.map(field => [field.feature, field]));
  const upper = new Uint8Array(size);
  upper[0] = 1;
  for (let k = 0; k < test.length; k++) {
    const field = byFeature.get(test[k]!);
    const threshold = value[k]!;
    test[k] = Number.isNaN(threshold) ? 0 : field!.offset + interval(field!.thresholds, threshold);
  }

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
  return {
    upper, sum, move: undefined,
    situation() {
      for (let t = 0; t < roots.length; t++) {
        let k = roots[t]!;
        while (k >= 0 && test[k]! < firstMove) k = children[k * 2 + upper[test[k]!]!]!;
        starts[t] = k;
      }
    },
  };
}

/** A situation rules out leaves once for all candidate moves. Each move intersects its own
 * feature rows with those survivors. Exactly one bit remains per tree. */
function moveLeaves(table: LeafMasks, fields: readonly { bin: number }[], fixed: number) {
  const { rows, all, values, stride } = table;
  const situation = new Uint32Array(all.length);
  const move = new Uint32Array(all.length);
  function intersect(out: Uint32Array, initial: Uint16Array | Uint32Array, first: number, end: number) {
    let source = initial;
    // Read two feature rows per pass to keep the intermediate intersection in a register.
    let i = first;
    for (; i + 1 < end; i += 2) {
      const a = rows[i]![fields[i]!.bin]!;
      const b = rows[i + 1]![fields[i + 1]!.bin]!;
      for (let t = 0; t < out.length; t++) out[t] = source[t]! & a[t]! & b[t]!;
      source = out;
    }
    if (i < end) {
      const row = rows[i]![fields[i]!.bin]!;
      for (let t = 0; t < out.length; t++) out[t] = source[t]! & row[t]!;
    } else if (first === end) out.set(initial);
  }
  return {
    upper: undefined,
    situation() { intersect(situation, all, 0, fixed); },
    move() { intersect(move, situation, fixed, fields.length); },
    sum(base: number, from: number, end: number) {
      for (let t = from; t < end; t++) base += values[t * stride + WORD_BITS - 1 - Math.clz32(move[t]!)]!;
      return base;
    },
  };
}
