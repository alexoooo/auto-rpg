import { replyBox } from "../../apart/box.ts";
import { encodeExact } from "../../apart/codec.ts";
import { mindBatches } from "../../apart/thread.ts";
import type { Batch } from "../../apart/wire.ts";
import { GAME } from "../../catalog.ts";
import type { MindWorkerReady, MindWorkerRequest } from "./minds.ts";

/**
 * A browser mind worker can load a selection's data before it gets a fighter. Each bout sends
 * its own port and shared buffers. Its batches are answered in order in its reply box, and motor commands are written directly into shared memory.
 */
const scope = self as unknown as { onmessage: ((event: MessageEvent<MindWorkerRequest>) => void) | null; postMessage(message: MindWorkerReady): void };

scope.onmessage = ({ data }) => {
  if (data.kind === "warm") {
    // Making the selected mind awaits these same loads and retries a failed prefetch.
    void GAME.loadData(data.keys).catch(() => {});
    return;
  }
  const { port, control, box: shared } = data;
  const box = replyBox(shared);
  const answer = mindBatches({ control, send: reply => box.put(encodeExact(reply)) });
  let chain: Promise<void> = Promise.resolve();
  port.onmessage = ({ data: batch }: MessageEvent<Batch>) => { chain = chain.then(() => batch.stop ? port.close() : answer(batch)); };
};
scope.postMessage({ kind: "ready" });
