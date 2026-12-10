/**
 * **A reply box**: texts one thread writes and another reads, in order, in memory both share. A
 * browser thread cannot take a message while it waits, so in the browser a minds' thread's
 * answers cross here, and the world's batches to it the other way
 * (`src/app/browser/worker/minds.ts`). Its two counters are the bytes written and read since it was
 * made, and a text is its length (4 bytes) and its UTF-8 bytes, written round the ring. A writer
 * with no room waits for the reader.
 */
interface ReplyBox {
  /** The memory both threads share: the counters, then the ring. */
  readonly buffer: SharedArrayBuffer;
  /** Write `text` after every text written before it. */
  put(text: string): void;
  /** The next text not yet read; null where none is written. */
  take(): string | null;
}

/** Where the counters are: the bytes written, the bytes read. */
const WRITTEN = 0;
const READ = 1;
const HEADER = 16;

/** A box over `buffer`, or over a new ring of `bytes`. */
export function replyBox(from: SharedArrayBuffer | number): ReplyBox {
  const buffer = typeof from === "number" ? new SharedArrayBuffer(HEADER + from) : from;
  const counters = new BigInt64Array(buffer, 0, 2);
  const ring = new Uint8Array(buffer, HEADER);
  const size = ring.length;
  const encoder = new TextEncoder();
  const decoder = new TextDecoder();
  // A text's length and bytes pass through memory of this thread's own, kept and grown as texts
  // grow, so a text allocates nothing but itself; a browser decodes no shared memory.
  const length = new Uint8Array(4);
  const lengths = new DataView(length.buffer);
  let own = new Uint8Array(256);
  const room = (bytes: number): Uint8Array => own.length >= bytes ? own : (own = new Uint8Array(Math.max(bytes, 2 * own.length)));
  const copyIn = (bytes: Uint8Array, at: number) => {
    const start = at % size;
    const first = Math.min(bytes.length, size - start);
    ring.set(bytes.subarray(0, first), start);
    if (first < bytes.length) ring.set(bytes.subarray(first), 0);
  };
  const copyOut = (at: number, out: Uint8Array) => {
    const start = at % size;
    const first = Math.min(out.length, size - start);
    out.set(ring.subarray(start, start + first));
    if (first < out.length) out.set(ring.subarray(0, out.length - first), first);
  };
  return {
    buffer,
    put(text) {
      // UTF-8 takes at most three bytes for each UTF-16 unit.
      const bytes = room(3 * text.length);
      const body = encoder.encodeInto(text, bytes).written;
      const need = 4 + body;
      if (need > size) throw new Error(`a reply of ${body} bytes is larger than its box of ${size}`);
      const written = Atomics.load(counters, WRITTEN);
      for (let read = Atomics.load(counters, READ); Number(written - read) + need > size; read = Atomics.load(counters, READ)) {
        Atomics.wait(counters, READ, read);
      }
      lengths.setUint32(0, body, true);
      const offset = Number(written % BigInt(size));
      copyIn(length, offset);
      copyIn(bytes.subarray(0, body), offset + 4);
      Atomics.store(counters, WRITTEN, written + BigInt(need));
    },
    take() {
      const read = Atomics.load(counters, READ);
      if (read === Atomics.load(counters, WRITTEN)) return null;
      const offset = Number(read % BigInt(size));
      copyOut(offset, length);
      const body = lengths.getUint32(0, true);
      const bytes = room(body).subarray(0, body);
      copyOut(offset + 4, bytes);
      const text = decoder.decode(bytes);
      Atomics.store(counters, READ, read + BigInt(4 + body));
      Atomics.notify(counters, READ);
      return text;
    },
  };
}
