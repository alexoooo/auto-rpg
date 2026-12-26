/**
 * **Trees whose every leaf holds several answers**: one forest reads them all in one walk, so it
 * costs the splits of one. How a data asset keeps such a forest in few bytes
 * (`research/minds/joint-trees.mjs` writes it), and how it is read once loaded.
 */

/**
 * **Such a forest as an asset keeps it**: each feature's cuts are the `steps` even steps from its
 * `low` to its `high`, and each tree (`bytes`, in base64) is its splits in heap order, each a byte
 * of its feature (`NO_SPLIT` for none, going on below) and one of its cut's step, then its leaves,
 * each a signed byte an answer, of that answer's `scale`s. Each answer starts from its `base`.
 */
export interface JointBytes {
  readonly depth: number;
  readonly steps: number;
  readonly low: readonly number[];
  readonly high: readonly number[];
  readonly base: readonly number[];
  readonly scale: readonly number[];
  readonly bytes: string;
}

/** **Such a forest as it is read** (`jointAt`): its trees end to end, each split its feature and threshold, each leaf its answers. */
export interface JointTrees {
  readonly depth: number;
  readonly base: readonly number[];
  readonly feature: readonly number[];
  readonly threshold: readonly number[];
  readonly leaves: readonly number[];
}

/** The feature byte of a place with no split. */
export const NO_SPLIT = 255;

/** The threshold at the cut `step` of `steps` from `low` to `high`. */
export const cutAt = (low: number, high: number, step: number, steps: number): number => low + (high - low) * step / (steps - 1);

/** Whether `v` is such a forest as an asset keeps it. */
export const isJointBytes = (v: unknown): v is JointBytes =>
  !!v && typeof v === "object" && typeof (v as JointBytes).bytes === "string" && Array.isArray((v as JointBytes).low);

/** Whether `v` is such a forest of `answers` answers, as it is read. */
export const validJoint = (v: JointTrees | undefined, answers: number): boolean =>
  !!v && Array.isArray(v.base) && v.base.length === answers && Array.isArray(v.feature) && Array.isArray(v.leaves);

/**
 * **`model` as it is read**: a place with no split goes below whatever its feature reads, by the largest finite threshold, so what is
 * read is plain JSON, as a saved case's key takes it (`recordingKey`).
 */
export function jointTrees({ depth, steps, low, high, base, scale, bytes }: JointBytes): JointTrees {
  const text = atob(bytes);
  const splits = (1 << depth) - 1;
  const ends = (splits + 1) * base.length;
  const feature: number[] = [];
  const threshold: number[] = [];
  const leaves: number[] = [];
  for (let at = 0; at < text.length; at += 2 * splits + ends) {
    for (let k = 0; k < splits; k++) {
      const read = text.charCodeAt(at + 2 * k);
      const none = read === NO_SPLIT;
      feature.push(none ? 0 : read);
      threshold.push(none ? Number.MAX_VALUE : cutAt(low[read]!, high[read]!, text.charCodeAt(at + 2 * k + 1), steps));
    }
    for (let k = 0; k < ends; k++) leaves.push((text.charCodeAt(at + 2 * splits + k) << 24 >> 24) * scale[k % base.length]!);
  }
  return { depth, base, feature, threshold, leaves };
}

/** **What `model` answers at features `x`**: each answer's base and its share of the leaf each tree ends in. */
export function jointAt({ depth, base, feature, threshold, leaves }: JointTrees, x: readonly number[]): number[] {
  const splits = (1 << depth) - 1;
  const answers = base.length;
  const read = [...base];
  for (let from = 0, at = 0; from < feature.length; from += splits, at += (splits + 1) * answers) {
    let place = 0;
    while (place < splits) place = 2 * place + (x[feature[from + place]!]! <= threshold[from + place]! ? 1 : 2);
    const leaf = at + (place - splits) * answers;
    for (let k = 0; k < answers; k++) read[k]! += leaves[leaf + k]!;
  }
  return read;
}
