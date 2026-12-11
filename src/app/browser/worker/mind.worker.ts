import { replyBox } from "../../apart/box.ts";
import { decodeExact, encodeExact } from "../../apart/codec.ts";
import { mindBatches } from "../../apart/thread.ts";
import { BY_MESSAGE, POSTED, type Batch } from "../../apart/wire.ts";
import { GAME } from "../../catalog.ts";
import type { MindWorkerReady, MindWorkerRequest } from "./minds.ts";

/**
 * A browser mind worker can load a selection's data before it gets a fighter. Each bout sends
 * its own port and shared buffers. It sleeps on the world's count of batches (`POSTED`) and reads
 * each from the asks' box, or from its port where the box marks one that came by message. Its
 * batches are answered in order in its reply box, and motor commands are written directly into
 * shared memory.
 *
 * The type check reads a worker's scope (`self`) as a window's. The two members used here, its
 * `onmessage` and its `postMessage` of one argument, are the same on both, so what each carries
 * is said where it is used.
 */

/**
 * How long a worker sleeps on the world's count before it lets its other messages in, ms: many steps, so a running bout never waits on it.
 */
const IDLE_MS = 50;

self.onmessage = ({ data }: MessageEvent<MindWorkerRequest>) => {
  if (data.kind === "warm") {
    // Making the selected mind awaits these same loads and retries a failed prefetch.
    void GAME.loadData(data.keys).catch(() => {});
    return;
  }
  const { port, control } = data;
  const box = replyBox(data.box);
  const asks = replyBox(data.asks);
  const answer = mindBatches({ control, send: reply => box.put(encodeExact(reply)) });
  // The batches that came by message, in order, and the wait for the next of them.
  const messaged: Batch[] = [];
  let arrived: (() => void) | null = null;
  port.onmessage = ({ data: batch }: MessageEvent<Batch>) => {
    messaged.push(batch);
    arrived?.();
    arrived = null;
  };
  const nextMessaged = async (): Promise<Batch> => {
    while (!messaged.length) await new Promise<void>(resolve => { arrived = resolve; });
    return messaged.shift()!;
  };
  const posted = async (seq: number) => {
    while (Atomics.load(control, POSTED) < seq) {
      if (Atomics.wait(control, POSTED, seq - 1, IDLE_MS) === "timed-out") await new Promise(resolve => setTimeout(resolve, 0));
    }
  };
  void (async () => {
    for (let seq = 1; ; seq++) {
      await posted(seq);
      const text = asks.take()!;
      const batch = text === BY_MESSAGE ? await nextMessaged() : decodeExact(text) as Batch;
      if (batch.stop) {
        port.close();
        return;
      }
      await answer(batch);
    }
  })();
};
self.postMessage({ kind: "ready" } satisfies MindWorkerReady);
