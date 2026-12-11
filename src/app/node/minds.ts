import { MessageChannel, receiveMessageOnPort, Worker, type MessagePort } from "node:worker_threads";
import type { MindPlace } from "../../minds/seat/apart.ts";
import { mindThreads, type ThreadLink } from "../apart/host.ts";
import { ANSWERED, COUNTERS, DONE, FAILED, POSTED, WORLD_WAITING, waitPast, type Reply } from "../apart/wire.ts";

/**
 * **Minds apart in Node's worker threads** (`mindThreads`, `src/app/apart/host.ts`): `threads` threads
 * (`src/app/node/mind-worker.ts`), each sent its batches by message on a port of its own and counted on
 * counters both share (`POSTED`, `DONE`, `ANSWERED`), its answers taken from the port as they are counted.
 */
export function mindWorkers(threads: number): MindPlace {
  if (!(Number.isInteger(threads) && threads >= 1)) throw new Error(`minds run on a whole number of threads, one or more, not ${threads}`);
  const workers: Worker[] = [];
  const ports: MessagePort[] = [];
  let complete = false;
  try {
  const links = Array.from({ length: threads }, (): ThreadLink => {
    const { port1: port, port2 } = new MessageChannel();
    ports.push(port, port2);
    const control = new Int32Array(new SharedArrayBuffer(4 * COUNTERS));
    const script = new URL("./mind-worker.ts", import.meta.url);
    const worker = new Worker(script, { workerData: { port: port2, control }, transferList: [port2] });
    workers.push(worker);
    worker.unref();
    return {
      post(batch) {
        port.postMessage(batch);
        Atomics.store(control, POSTED, batch.seq);
        Atomics.notify(control, POSTED);
      },
      wait: (seq) => waitPast(control, DONE, seq - 1, WORLD_WAITING),
      answered(steps) {
        waitPast(control, ANSWERED, steps - 1, WORLD_WAITING);
        return Atomics.load(control, FAILED) === 0;
      },
      *replies() { for (let got = receiveMessageOnPort(port); got; got = receiveMessageOnPort(port)) yield got.message as Reply; },
      stop() {
        port.close();
        void worker.terminate();
      },
    };
  });
  const place = mindThreads(links);
  complete = true;
  return place;
  } finally {
    if (!complete) {
      for (const port of ports) port.close();
      for (const worker of workers) void worker.terminate();
    }
  }
}
