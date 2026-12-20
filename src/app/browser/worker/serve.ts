import type { FromWorker, ToWorker, WorldInput } from "../../worker/protocol.ts";
import { teamStage, type Stage } from "../../worker/stage.ts";
import { duelStage } from "../../worker/duel-stage.ts";
import { cryptStage } from "../../worker/crypt-stage.ts";
import { pageMinds, startMindWorkers, type MindWorkers } from "./minds.ts";
import { ARENA_SEATS, type ArenaSeat } from "../../../game/arena/seat.ts";
import { CONTEXT } from "../context.ts";
import { isRefused, type Refused } from "../../../core/refusal.ts";
import { loadEngine } from "../../../core/physics/engines.ts";
import { frameLayout } from "../../worker/frame.ts";
import { frameRing, type FrameRing } from "../../worker/frame-ring.ts";
import type { StoredKey } from "../../../core/data/store.ts";

export type WorldConnection =
  | { kind: "connect"; port: MessagePort }
  | { kind: "arena" }
  | { kind: "warm"; side: ArenaSeat; keys: readonly StoredKey[] };

// The Arena's world worker owns its nested workers until the screen closes. Every duel opens fresh seats on them.
let arenaPool: Promise<MindWorkers> | undefined;
function arenaWorkers() {
  if (!globalThis.crossOriginIsolated) return undefined;
  return arenaPool ??= startMindWorkers(ARENA_SEATS.length).catch(error => {
    arenaPool = undefined;
    throw error;
  });
}

/** Yield to input after a 30 Hz frame's work. Keep up to a second of active play due after a hitch. */
const PASS_MS = 1000 / 30;
const MAX_BACKLOG_MS = 1000;

/** How long the speed a frame reports is read over, ms. */
const SPEED_WINDOW_MS = 500;

/** Where a world's worker hears its page and answers: the worker's own scope, or one end of a channel. */
export interface Port {
  postMessage(message: FromWorker, transfer: Transferable[]): void;
  addEventListener(type: "message", listener: (event: MessageEvent<ToWorker | WorldConnection>) => void): void;
  start?(): void;
}

/**
 * **A world's worker**: builds the stage its page asks for (`ToWorker`), and while it runs takes the
 * steps due at the chosen speed, a pass at a time, with catch-up bounded by `MAX_BACKLOG_MS`, writing
 * each step's frame into the page's ring as it is taken (`FrameRing`), or posting it where the
 * page shares none, then the step's news; each time the world runs, the page's lead (`Playback`) is
 * taken at once. A world that cannot keep real time falls behind it and plays in
 * slow motion; the page draws at its own rate from the frames it holds. A stage that holds itself
 * (`StageNews.held`) stops the world until the page runs it again. `close` releases this connection.
 */
export function serve(port: Port, close: () => void): void {
  let stage: Stage<unknown, WorldInput> | null = null;
  let running = false;
  let ahead = 0;
  let scale = 1;
  let burden = 0;
  let lastStepDue = 0;
  /** The page's ring of frames, where it shares one; the time of the newest frame, s, which news between steps is told at. */
  let ring: FrameRing | null = null;
  let latest = 0;
  let timer: number | undefined;
  let immediate: MessageChannel | undefined;
  let generation = 0;
  let stopped = false;
  const marks: { real: number; world: number }[] = [];
  const fault = (error: unknown) => {
    running = false;
    clearTimeout(timer);
    port.postMessage({ kind: "fault", message: error instanceof Error ? error.message : String(error) }, []);
  };
  /** Take a step and send its frame and news; whether the stage holds there. */
  const step = (built: Stage<unknown, WorldInput>): boolean => {
    const started = performance.now();
    built.step();
    while (performance.now() - started < burden) { /* The burden: a step made slow on purpose. */ }
    const now = performance.now();
    const frame = built.frame(ring?.next());
    marks.push({ real: now, world: frame[0]! });
    while (now - marks[0]!.real > SPEED_WINDOW_MS) marks.shift();
    const span = now - marks[0]!.real;
    frame[2] = span > 0 ? Math.min(1, (frame[0]! - marks[0]!.world) * 1000 / span) : 1;
    frame[3] = now - started;
    const news = built.news();
    // Read before the frame is posted: posting it hands its memory to the page.
    latest = frame[0]!;
    if (ring) ring.publish();
    else port.postMessage({ kind: "frame", frame }, [frame.buffer]);
    if (news) port.postMessage({ kind: "news", news, at: latest }, []);
    if (!news?.held) return false;
    running = false;
    return true;
  };
  const pass = () => {
    timer = undefined;
    if (!stage || !running || stage.over()) return;
    const interval = 1000 / (stage.hz * scale);
    const started = performance.now();
    lastStepDue = Math.max(lastStepDue, started - Math.max(MAX_BACKLOG_MS, interval));
    let now = started;
    try {
      while (now - lastStepDue >= interval - 1e-6 && !stage.over()) {
        if (step(stage)) return;
        lastStepDue += interval;
        now = performance.now();
        if (now - started >= PASS_MS) break;
      }
    } catch (error) {
      fault(error);
      return;
    }
    // Work and frame delivery count toward the next deadline, including in a pass that yields.
    if (stage.over()) return;
    const delay = lastStepDue + interval - now;
    if (delay > 0) timer = setTimeout(pass, Math.ceil(delay));
    else {
      // An overdue pass needs another task, without the minimum delay on nested browser timers.
      if (!immediate) {
        immediate = new MessageChannel();
        immediate.port1.onmessage = ({ data }) => { if (data === generation) pass(); };
      }
      immediate.port2.postMessage(generation);
    }
  };
  const schedule = (due: number) => {
    generation++;
    clearTimeout(timer);
    lastStepDue = due;
    marks.length = 0;
    timer = setTimeout(pass, 0);
  };
  const resume = () => schedule(performance.now() - ahead * 1000);
  const build = (building: Promise<Stage<unknown, WorldInput> | Refused>) => building.then((built) => {
    if (stopped) {
      if (!isRefused(built)) built.dispose();
      return;
    }
    if (isRefused(built)) {
      fault(built.refused);
      return;
    }
    stage = built;
    const frame = built.frame();
    const news = built.news();
    latest = frame[0]!;
    port.postMessage({ kind: "ready", hz: built.hz, roster: built.roster, frame }, [frame.buffer]);
    if (news) port.postMessage({ kind: "news", news, at: latest }, []);
    if (running) resume();
  }).catch((error: unknown) => {
    const built = stage;
    stage = null;
    try { fault(error); }
    finally { built?.dispose(); }
  });
  port.addEventListener("message", ({ data }) => {
    switch (data.kind) {
      case "connect":
        serve(data.port, () => data.port.close());
        return;
      case "arena":
        void Promise.all([loadEngine(), arenaWorkers()]).catch(() => {});
        return;
      case "warm":
        // The actual start awaits these same loaders and reports any error there.
        void Promise.all([CONTEXT.catalog.loadData(data.keys),
          arenaWorkers()?.then(pool => pool.warm(ARENA_SEATS.indexOf(data.side), data.keys))]).catch(() => {});
        return;
      case "team":
        build(teamStage(CONTEXT, data.start, { minds: pageMinds }));
        return;
      case "duel":
        build(duelStage(CONTEXT, data.start, { minds: () => arenaWorkers()?.then(pool => pool.open()) }));
        return;
      case "crypt":
        build(cryptStage(CONTEXT, data.start, { minds: pageMinds }));
        return;
      case "input":
        try {
          if (!stage) return;
          stage.input(data.input);
          const news = stage.news();
          if (news) port.postMessage({ kind: "news", news, at: latest }, []);
        } catch (error) { fault(error); }
        return;
      case "frames":
        if (stage) ring = frameRing(frameLayout(stage.roster).length, data.slots, data.buffer);
        return;
      case "tape":
        port.postMessage({ kind: "tape", tape: stage?.tape() ?? [], request: data.request }, []);
        return;
      case "speed": {
        // Start the new pace at the picture on screen, leaving any old time debt behind.
        // The page catches up on anything beyond a full-speed buffer itself.
        scale = data.scale;
        const buffered = Math.min(ahead, latest - data.shown);
        if (running) schedule(performance.now() + (buffered / scale - ahead) * 1000);
        return;
      }
      case "run":
        running = data.running;
        ahead = data.ahead;
        if (running) resume();
        else {
          clearTimeout(timer);
          port.postMessage({ kind: "held" }, []);
        }
        return;
      case "step":
        try { for (let k = 0; k < data.steps && stage && !stage.over(); k++) if (step(stage)) break; } catch (error) {
          fault(error);
          return;
        }
        port.postMessage({ kind: "stepped", request: data.request }, []);
        return;
      case "burden":
        burden = data.ms;
        return;
      case "stop":
        stopped = true;
        immediate?.port1.close();
        immediate?.port2.close();
        running = false;
        clearTimeout(timer);
        stage?.dispose();
        stage = null;
        close();
        return;
      default: {
        const never: never = data;
        fault(new Error(`unknown message ${JSON.stringify(never)}`));
      }
    }
  });
  port.start?.();
}
