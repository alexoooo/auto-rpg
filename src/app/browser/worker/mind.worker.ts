import { replyBox } from "../../apart/box.ts";
import { encodeExact } from "../../apart/codec.ts";
import { mindBatches } from "../../apart/thread.ts";
import type { Batch } from "../../apart/wire.ts";
import { GAME } from "../../catalog.ts";
import type { MindWorkerReady, MindWorkerRequest } from "./minds.ts";

/**
 * A browser mind worker can load a selection's data before it gets a fighter. Each bout sends
 * its own port and shared buffers. Its batches are answered in order in its reply box, and its
 * numbers cross by their offsets in its shared arena.
 */
const scope = self as unknown as { onmessage: ((event: MessageEvent<MindWorkerRequest>) => void) | null; postMessage(message: MindWorkerReady): void };

scope.onmessage = ({ data }) => {
  if (data.kind === "warm") {
    // Making the selected mind awaits these same loads and retries a failed prefetch.
    void GAME.loadData(data.keys).catch(() => {});
    return;
  }
  const { port, control, box: shared, arena } = data;
  const box = replyBox(shared);
  let made = 0;
  const allocate = (length: number): Float64Array => {
    if (8 * (made + length) > arena.byteLength) throw new Error(`a minds' worker made more numbers than its arena of ${arena.byteLength} bytes holds`);
    const numbers = new Float64Array(arena, 8 * made, length);
    made += length;
    return numbers;
  };
  const answer = mindBatches({ allocate, control, send: (reply) => box.put(encodeExact(reply, (numbers) => {
    if (numbers.buffer !== arena) throw new Error("a minds' worker answered with numbers outside its arena");
    return { offset: numbers.byteOffset / 8, length: numbers.length };
  })) });
  let chain: Promise<void> = Promise.resolve();
  port.onmessage = ({ data: batch }: MessageEvent<Batch>) => { chain = chain.then(() => batch.stop ? port.close() : answer(batch)); };
};
scope.postMessage({ kind: "ready" });
