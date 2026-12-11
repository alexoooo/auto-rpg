/**
 * **A ring of frames** (`frame.ts`): the frames of a world's steps, written by one thread and read
 * by another without a message or a new array each step. Its head counts the frames written; frame
 * k is in slot k mod `slots`, and is written over once `slots` more are written. A page makes it in
 * memory its world's worker shares where the page may share memory (`crossOriginIsolated`); the
 * worker then writes each frame into it. Elsewhere the page makes it in memory of its own and
 * writes in the frames its worker posts, so a page reads its frames the same way either way.
 */
export interface FrameRing {
  /** Its memory: the head, then the slots. */
  readonly buffer: ArrayBuffer | SharedArrayBuffer;
  /** Whether its memory is shared, so its worker can write into it. */
  readonly shared: boolean;
  readonly slots: number;
  /** The frames written so far. */
  written(): number;
  /** Frame `k`'s slot. */
  slot(k: number): Float64Array;
  /** The slot the next frame is written into; it counts once `publish`ed. */
  next(): Float64Array;
  /** Count the frame written into `next`: a reader sees it from now on. */
  publish(): void;
}

/** The head's bytes: the frames written, as a 32-bit count, kept to a frame's alignment. */
const HEAD = 8;

/** A ring of `slots` frames of `length` numbers: over `buffer`, made by `frameRing` in another thread, or new. */
export function frameRing(length: number, slots: number, buffer?: ArrayBuffer | SharedArrayBuffer): FrameRing {
  if (!(Number.isInteger(length) && length > 0 && Number.isInteger(slots) && slots >= 2)) {
    throw new Error(`a ring of frames has two slots or more of one number or more, not ${slots} of ${length}`);
  }
  const bytes = HEAD + 8 * length * slots;
  const memory = buffer ?? (globalThis.crossOriginIsolated === true ? new SharedArrayBuffer(bytes) : new ArrayBuffer(bytes));
  if (memory.byteLength !== bytes) {
    throw new Error(`a ring of ${slots} frames of ${length} numbers takes ${bytes} bytes, not ${memory.byteLength}`);
  }
  const head = new Int32Array(memory, 0, 1);
  const views = Array.from({ length: slots }, (_, k) => new Float64Array(memory, HEAD + 8 * length * k, length));
  return {
    buffer: memory, slots,
    shared: typeof SharedArrayBuffer !== "undefined" && memory instanceof SharedArrayBuffer,
    written: () => Atomics.load(head, 0),
    slot: (k) => views[k % slots]!,
    next: () => views[Atomics.load(head, 0) % slots]!,
    publish() { Atomics.add(head, 0, 1); },
  };
}
