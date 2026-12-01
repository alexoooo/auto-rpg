import type { MindPlace } from "../../../minds/seat/apart.ts";
import type { DataKey } from "../../../core/data/store.ts";
import { replyBox } from "../../apart/box.ts";
import { decodeExact } from "../../apart/codec.ts";
import { mindThreads, type ThreadLink } from "../../apart/host.ts";
import { ANSWERED, COUNTERS, DONE, FAILED, WORLD_WAITING, waitPast, type Reply } from "../../apart/wire.ts";

/** The room for report updates from one thread, bytes. */
const BOX_BYTES = 4 << 20;

/** A fresh bout's channel and shared buffers on an initialized mind worker. */
export interface MindWorkerStart { readonly kind: "start"; readonly port: MessagePort; readonly control: Int32Array; readonly box: SharedArrayBuffer }
export type MindWorkerRequest = MindWorkerStart | { readonly kind: "warm"; readonly keys: readonly DataKey[] };
export interface MindWorkerReady { readonly kind: "ready" }

/**
 * Start the module workers before the world can block waiting for a mind. Their modules and
 * loaded data live until disposal. Each call to `open` seats a new fight on the same workers.
 */
export async function startMindWorkers(threads: number) {
  if (!(Number.isInteger(threads) && threads >= 1)) throw new Error(`minds run on a whole number of threads, one or more, not ${threads}`);
  const workers: Worker[] = [];
  const ready: Promise<void>[] = [];
  try {
    for (let i = 0; i < threads; i++) {
      const worker = new Worker(new URL("./mind.worker.ts", import.meta.url), { type: "module" });
      workers.push(worker);
      ready.push(new Promise((resolve, reject) => {
        const clean = () => { worker.removeEventListener("message", initialized); worker.removeEventListener("error", failed); };
        const initialized = (event: MessageEvent<MindWorkerReady>) => { if (event.data.kind === "ready") { clean(); resolve(); } };
        const failed = (event: ErrorEvent) => { clean(); reject(new Error(event.message || "a minds' worker failed to start")); };
        worker.addEventListener("message", initialized); worker.addEventListener("error", failed);
      }));
    }
    await Promise.all(ready);
  } catch (error) {
    for (const worker of workers) worker.terminate();
    throw error;
  }
  return {
    warm(index: number, keys: readonly DataKey[]) { workers[index]!.postMessage({ kind: "warm", keys } satisfies MindWorkerRequest); },
    open(): MindPlace {
      const links: ThreadLink[] = [];
      try {
        for (const worker of workers) links.push(connectMind(worker));
        return mindThreads(links);
      } catch (error) {
        for (const link of links) link.stop();
        throw error;
      }
    },
    dispose() { for (const worker of workers) worker.terminate(); },
  };
}

/** A bout owns its channels, counters, seats and shared numbers. A replay can reuse the same workers immediately. */
function connectMind(worker: Worker): ThreadLink {
  const control = new Int32Array(new SharedArrayBuffer(4 * COUNTERS)), box = replyBox(BOX_BYTES);
  const { port1, port2 } = new MessageChannel();
  try { worker.postMessage({ kind: "start", port: port2, control, box: box.buffer } satisfies MindWorkerStart, [port2]); }
  catch (error) { port1.close(); port2.close(); throw error; }
  // Make room for a blocked writer without decoding its reports on the motor's critical path.
  const received: string[] = [];
  const drain = () => { for (let text = box.take(); text !== null; text = box.take()) received.push(text); };
  const waiting = { ...WORLD_WAITING, spin: 0, drain };
  return {
    post(batch) {
      // Drain the last replies before retiring the port so a full box cannot hold its worker across Replay.
      if (batch.stop) waitPast(control, DONE, batch.seq - 2, waiting);
      port1.postMessage(batch);
    },
    wait: (seq) => waitPast(control, DONE, seq - 1, waiting),
    answered(steps) {
      waitPast(control, ANSWERED, steps - 1, waiting);
      return Atomics.load(control, FAILED) === 0;
    },
    *replies() { drain(); for (const text of received.splice(0)) yield decodeExact(text) as Reply; },
    stop: () => port1.close(),
  };
}

/** A world with its own workers releases both its channels and the workers when it ends. */
export async function browserMindWorkers(threads: number): Promise<MindPlace> {
  const workers = await startMindWorkers(threads);
  try {
    const place = workers.open();
    return { ...place, dispose() { try { place.dispose(); } finally { workers.dispose(); } } };
  } catch (error) { workers.dispose(); throw error; }
}

/** How many minds' threads a page's world runs: its machine's processors less the page's and the world's, at most 4, at least 1. */
const mindThreadCount = (): number => Math.max(1, Math.min(4, (globalThis.navigator?.hardwareConcurrency ?? 2) - 2));

/**
 * **Where a page's fight runs its minds**: apart, on the browser's workers (`browserMindWorkers`),
 * where the page is cross-origin isolated and so may share memory; else in the world's own thread
 * (none), the same bout. Its fight disposes it.
 */
export const pageMinds = (): Promise<MindPlace> | undefined => globalThis.crossOriginIsolated === true ? browserMindWorkers(mindThreadCount()) : undefined;
