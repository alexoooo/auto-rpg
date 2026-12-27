/**
 * **The machine a run shares**: how many simulation lanes the machine has, shared by every process
 * on it, and the priority they play at. A simulation's worker thread plays on a lane of its own
 * (`simulationWorker`), so however many runs overlap, the machine plays no more workers than it has
 * lanes, and holds no more of their memory. The lanes leave the machine one core (`CORE`), and play
 * below normal priority and off that core, so the system and its graphics driver are served first.
 */
import { spawnSync } from "node:child_process";
import { linkSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { availableParallelism, constants, setPriority, tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { threadId, Worker } from "node:worker_threads";

/** One core's hardware threads: two on a core that runs two at once, as desktop processors do. */
const CORE = 2;

/**
 * The machine's simulation lanes, the most every process on it plays at once and so the most one
 * run asks for: `AUTO_RPG_LANES` where the machine sets it (once, for every run on it), a whole
 * number from 1 (`setx AUTO_RPG_LANES 8`) or a share of its hardware threads from 1% to 100%
 * (`setx AUTO_RPG_LANES 50%`, a laptop that sustains half its CPU); else one a core but the one left
 * free; at least one. With a lane on each of a core's threads the Crypt plays slower (5.8 game seconds a
 * second on 30 lanes of 32 threads, 9 on 16), and holds half as much memory again.
 */
export const defaultLanes = () => {
  const set = process.env.AUTO_RPG_LANES, threads = availableParallelism();
  if (set === undefined || set === "") return Math.max(1, Math.floor(threads / CORE) - 1);
  if (/^[1-9][0-9]*$/.test(set)) return Number(set);
  const share = /^([1-9][0-9]?|100)%$/.exec(set);
  if (share) return Math.max(1, Math.floor(threads * Number(share[1]) / 100));
  throw new Error(`AUTO_RPG_LANES is "${set}": it must be a whole number of lanes from 1, or a share of the hardware threads from 1% to 100%`);
};

/** Whether this process is below normal and off the core the lanes leave (`belowNormal`). */
let lowered = false;

/**
 * Put this process below normal priority and off the machine's last core, its last `CORE` hardware
 * threads: its worker threads with it (a thread has no priority or affinity of its own here), and
 * the processes it starts after (they take their parent's class and affinity). Fewer lanes alone
 * left no core idle: V8's own threads take what the lanes leave, and the system spreads every
 * thread it can run over every hardware thread (at 28 lanes of 32, each of the 32 was 90% busy or
 * more). The affinity is set by the command the system has for it, Windows' `ProcessorAffinity` or
 * Linux's `taskset`; elsewhere, or past the 64 hardware threads one mask holds, the priority alone.
 */
export function belowNormal() {
  if (lowered) return;
  lowered = true;
  setPriority(constants.priority.PRIORITY_BELOW_NORMAL);
  const threads = availableParallelism();
  if (threads <= CORE || threads > 64) return;
  const mask = (1n << BigInt(threads - CORE)) - 1n;
  if (process.platform === "win32") {
    spawnSync("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", `(Get-Process -Id ${process.pid}).ProcessorAffinity = ${mask}`], { stdio: "ignore" });
  } else if (process.platform === "linux") spawnSync("taskset", ["-a", "-p", mask.toString(16), String(process.pid)], { stdio: "ignore" });
}

/** How long a run waiting for a lane waits before it looks again, ms. */
const LOOK_AGAIN = 250;

/** The lanes this thread holds, by their files: freed when it exits, however it ends that runs its exit handlers. */
const held = new Set();
process.on("exit", () => { for (const file of held) free(file); });

function free(file) {
  if (held.delete(file)) rmSync(file, { force: true });
}

/** Whether process `pid` is running: one this thread may not signal is. */
function running(pid) {
  try { process.kill(pid, 0); return true; } catch (error) { return error.code === "EPERM"; }
}

/** An error of a file being made or removed by another process at that moment: the lane is looked at again later. */
const busy = (error) => error.code === "EEXIST" || error.code === "ENOENT" || error.code === "EPERM";

/**
 * **Lanes shared by every process**: `lanes` files in `folder`, one a lane by its index, each holding
 * the process id of its taker. `take(signal)` resolves, once a lane is free, with the function that
 * frees it, and gives the wait up where `signal` aborts. A lane is taken by linking a file already
 * holding the taker's id to the lane's name, which fails where the lane is taken, so a lane's file is
 * never seen half written; one whose process has ended is taken over. Two takers that find the same
 * ended lane at once may both take it, a lane over the count until one frees it. A run that waits
 * only reads: a file made and removed at each look fails where another program has it open.
 */
export function lanePool({ folder, lanes }) {
  mkdirSync(folder, { recursive: true });
  /** Whether `change` to the folder's files was made, not refused for another process's at that moment. */
  const made = (change) => {
    try { change(); return true; } catch (error) { if (busy(error)) return false; throw error; }
  };
  const claim = (file) => {
    let holder = null;
    if (made(() => { holder = Number(readFileSync(file, "utf8")); }) && (running(holder) || !made(() => rmSync(file, { force: true })))) return false;
    const mine = join(folder, `taking-${process.pid}-${threadId}`);
    const taken = made(() => { writeFileSync(mine, String(process.pid)); linkSync(mine, file); });
    if (taken) held.add(file);
    made(() => rmSync(mine, { force: true }));
    return taken;
  };
  return {
    async take(signal) {
      for (;;) {
        signal?.throwIfAborted();
        for (let lane = 0; lane < lanes; lane++) {
          const file = join(folder, String(lane));
          if (claim(file)) return () => free(file);
        }
        await sleep(LOOK_AGAIN, undefined, { signal });
      }
    },
  };
}

/** The machine's lanes, made at the first worker: a wrong `AUTO_RPG_LANES` stops the run there. */
let machine = null;

/**
 * A simulation's worker thread (`new Worker(url, options)`) on a lane of the machine's: it waits
 * for one free, given up where `signal` aborts, and frees it when the worker exits; its process is
 * put below normal first.
 */
export async function simulationWorker(url, { signal, ...options } = {}) {
  machine ??= lanePool({ folder: join(tmpdir(), "auto-rpg-lanes"), lanes: defaultLanes() });
  const release = await machine.take(signal);
  belowNormal();
  let worker;
  try { worker = new Worker(url, options); } catch (error) { release(); throw error; }
  worker.once("exit", release);
  return worker;
}
