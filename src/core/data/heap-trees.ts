/**
 * **Trees in heap order**: how a data asset keeps a forest of boosted trees in few bytes
 * (`research/minds/compact.mjs` writes it), read once loaded as the node lists the game's readers
 * take (`Trees`, `src/minds/option/predictions/value/boosted-trees.ts`): each split
 * `[feature, threshold, below, above]`, each leaf `[worth]`.
 */

import { isJointBytes, jointTrees } from "./joint-trees.ts";

/** **Boosted trees as node lists**: a base and each tree's nodes from its root. */
export interface Trees {
  readonly base: number;
  readonly trees: readonly (readonly (readonly number[])[])[]
}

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

/**
 * **A forest in heap order as bytes** (`HeapTrees` in base64, `bytes`): each tree its splits, a
 * byte of its feature (255 for none) and a byte of its cut's place, then its leaves, each a signed
 * 16-bit whole number, little-endian, of `scale`s: a tree three levels deep in 30 bytes.
 */
export interface ByteTrees {
  readonly base: number;
  readonly depth: number;
  readonly cuts: readonly (readonly number[])[];
  readonly scale: number;
  readonly bytes: string;
}

/** The feature byte of a place with no split (`ByteTrees`). */
export const NO_FEATURE = 255;

/** Whether `v` is a forest in heap order as bytes (`ByteTrees`). */
const isBytes = (v: unknown): v is ByteTrees =>
  !!v && typeof v === "object" && typeof (v as ByteTrees).bytes === "string" && Array.isArray((v as ByteTrees).cuts);

/** **`model` as the heap order it holds** (`HeapTrees`): its bytes read back to features, cuts' places and leaves. */
export function bytesHeap(model: ByteTrees): HeapTrees {
  const text = atob(model.bytes);
  const bytes = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i++) bytes[i] = text.charCodeAt(i);
  const splits = (1 << model.depth) - 1;
  const span = 2 * splits + 2 * (splits + 1);
  const view = new DataView(bytes.buffer);
  const heap: number[] = [];
  for (let at = 0; at + span <= bytes.length; at += span) {
    for (let k = 0; k < splits; k++) heap.push(bytes[at + 2 * k] === NO_FEATURE ? -1 : bytes[at + 2 * k]!, bytes[at + 2 * k + 1]!);
    for (let k = 0; k <= splits; k++) heap.push(view.getInt16(at + 2 * splits + 2 * k, true) * model.scale);
  }
  return { base: model.base, depth: model.depth, cuts: model.cuts, heap };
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
 * **`value` with each forest in heap order in it read as `Trees`** (`heapTrees`), or as `JointTrees`
 * where its leaves hold several answers (`jointTrees`), the rest as it is:
 * `value` itself where it holds none.
 */
export function unpackedTrees(value: unknown): unknown {
  if (isJointBytes(value)) return jointTrees(value);
  if (isBytes(value)) return heapTrees(bytesHeap(value));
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
