import { Quaternion } from "@babylonjs/core/Maths/math.vector.js";
import type { PlaybackSpeed } from "../ui/playback-speed.ts";
import type { Puppet } from "../render/puppet.ts";
import { BODY_HEAD, SEGMENT_ROW, frameLayout, type RosterBody } from "../../worker/frame.ts";
import { frameRing, type FrameRing } from "../../worker/frame-ring.ts";
import { configurationAt } from "../../../core/bodies/build/configurations.ts";
import type { FromWorker, TapeEntry, ToWorker, WorldInput } from "../../worker/protocol.ts";
import type { StageNews } from "../../worker/stage.ts";
import type { StoredKey } from "../../../core/data/store.ts";
import type { ArenaSeat } from "../../../game/arena/seat.ts";
import type { WorldConnection } from "./serve.ts";

/**
 * The fewest frames in a page's ring (`FrameRing`). A page draws only from the newest half of its
 * ring, and lets the older go, as when a hidden tab draws nothing; the ring is made large enough
 * that this half holds the frames its play can reach (`LEADS_KEPT` leads), so the worker writes
 * over no frame a page may still draw.
 */
const FRAMES_KEPT = 256;

/**
 * **How a page plays its world**: the worker runs `lead` seconds ahead of the moment drawn, and
 * the page plays the frames it holds on a steady clock (`playRate`). A step that comes late, such
 * as a fighter's decision that takes 50 to 180 ms, then never shows on screen, as long as the
 * world catches up within the lead. The stage's news (the HUD, sounds, the verdict, a hold for a
 * choice) is told when the moment drawn reaches its step, so what is read matches what is seen; and
 * a listener that must ready itself, as a sound does, is told a little before (`WorldListener.early`).
 * The cost: what a person does reaches the drawn world `lead` late.
 */
export interface Playback {
  /** How far ahead of the moment drawn the world runs, real seconds. */
  readonly lead: number;
  readonly speed: PlaybackSpeed | null;
}

/** How a page plays its world unless its address says otherwise (`readPlayback`). */
const PLAYBACK: Playback = Object.freeze({ lead: .25, speed: null });

/** A page's `Playback` from its address: `lead=<s>`, a number 0 or more, else the default. */
export function readPlayback(search: string, speed: PlaybackSpeed): Playback {
  const lead = Number(new URLSearchParams(search).get("lead") ?? NaN);
  return { lead: Number.isFinite(lead) && lead >= 0 ? lead : PLAYBACK.lead, speed };
}

/** The longest a page lets the moment drawn fall behind the newest frame before it skips to `lead` behind it, in leads. */
const LEADS_KEPT = 4;

/** What a page is told of its world (`WorldLink.listen`). */
interface WorldListener {
  /**
   * Each piece of news, once the moment drawn reaches its step, with its frame or between frames; and `due`, when it does, ms on
   * `performance.now()`'s clock.
   */
  news?(news: StageNews, due: number): void;
  /** Each fault's message. */
  fault?(message: string): void;
  /** How long before it is due this listener is told a piece of news, real seconds, as far as the world has run; none if not given. */
  early?(): number;
}

/** The two frames to draw between, and how far from the first to the second, 0 to 1: a page's own copies, good until it asks again. */
export interface Between {
  readonly from: Float64Array;
  readonly to: Float64Array;
  readonly share: number;
}

/**
 * **A page's world in a worker** (`serve`, `world.worker.ts`): what the page asked built, its
 * bodies (`roster`, each at `offsets` in a frame), and the frames of its steps, in a ring of frames
 * (`FrameRing`) the worker writes into where the page shares memory with it. The page draws
 * between the two frames about the moment it shows (`between`), which plays as its
 * `Playback` says, so motion is smooth at the display's rate whatever a step costs.
 */
export interface WorldLink<Card = unknown> {
  readonly hz: number;
  readonly roster: readonly RosterBody<Card>[];
  readonly offsets: readonly number[];
  /** The newest frame, in its ring: read at once, since the worker writes over it in time. */
  readonly newest: Float64Array;
  /** Run the world at the selected speed, or hold it. */
  run(running: boolean): void;
  /** Take `steps` steps now and show the newest: a console's step, resolved once the frames are here. */
  step(steps: number): Promise<void>;
  /** Tell the stage what a person does, or what the page looks at (`DuelInput`, `CryptInput`), before its next step. */
  input(input: WorldInput): void;
  /** The stage's tape as the worker has it now. */
  tape(): Promise<readonly TapeEntry[]>;
  /** Make each step at least `ms` dearer in the worker. */
  burden(ms: number): void;
  /** The frames to draw between at `now`, ms on `performance.now()`'s clock: the same object each call, filled anew. */
  between(now: number): Between;
  /** Whether the moment shown is the newest frame and no frame is on its way: a held world then has nothing more to show. */
  caughtUp(): boolean;
  /** The steps sent since the last call, the worker's time for them, ms, and the steps of world time drawn (`between`). */
  received(): { readonly steps: number; readonly ms: number; readonly drawn: number };
  /** Tell `listener` what this world does from its beginning. */
  listen(listener: WorldListener): void;
  dispose(): void;
}

type WorldStart = Extract<ToWorker, { readonly kind: "team" | "duel" | "crypt" }>;
const makeWorker = () => new Worker(new URL("./world.worker.ts", import.meta.url), { type: "module" });

/** The worker that builds the Arena's worlds (`arenaWorldWorker`). */
export interface ArenaWorld {
  /** Builds the world `start` names, played as `playback` says; resolved once it is built. */
  open<Card>(start: WorldStart, playback?: Playback): Promise<WorldLink<Card>>;
  /** Asks the worker to load `keys` for `side` ahead of its bout: those it has not been asked for yet. */
  warm(side: ArenaSeat, keys: readonly StoredKey[]): void;
}

/** A screen owns the engine and data. Each world has its own port, so late frames belong only to that bout. */
export function arenaWorldWorker(signal: AbortSignal): ArenaWorld {
  signal.throwIfAborted();
  const prepared = new Map<ArenaSeat, Set<StoredKey>>();
  const create = () => {
    const worker = makeWorker();
    worker.addEventListener("error", () => {
      worker.terminate();
      if (current === worker) current = null;
    }, { once: true });
    worker.postMessage({ kind: "arena" } satisfies WorldConnection);
    prepared.clear();
    return worker;
  };
  let current: Worker | null = create();
  signal.addEventListener("abort", () => current?.terminate(), { once: true });
  const warm = (side: ArenaSeat, keys: readonly StoredKey[]) => {
    signal.throwIfAborted();
    const worker = current ??= create();
    const known = prepared.get(side);
    const missing = keys.filter(key => !known?.has(key));
    if (!missing.length) return;
    prepared.set(side, new Set([...(known ?? []), ...missing]));
    worker.postMessage({ kind: "warm", side, keys: missing } satisfies WorldConnection);
  };
  const open = async <Card>(start: WorldStart, playback: Playback = PLAYBACK): Promise<WorldLink<Card>> => {
    signal.throwIfAborted();
    const worker = current ??= create();
    const { port1, port2 } = new MessageChannel();
    try {
      worker.postMessage({ kind: "connect", port: port2 } satisfies WorldConnection, [port2]);
    } catch (error) {
      port1.close();
      port2.close();
      throw error;
    }
    port1.start();
    return linkWorld<Card>({ port: port1, worker, close() {
      try { port1.postMessage({ kind: "stop" } satisfies ToWorker); }
      finally { port1.close(); }
    } }, start, signal, playback).catch(error => {
      // A failed engine initialization is cached in this worker. Retry in a fresh one.
      if (current === worker) {
        current = null;
        worker.terminate();
      }
      throw error;
    });
  };
  return { open, warm };
}

/** Build, in a worker of its own, the world `start` names, played as `playback` says; resolved once it is built. */
export function openWorld<Card>(start: WorldStart, signal: AbortSignal, playback: Playback = PLAYBACK): Promise<WorldLink<Card>> {
  signal.throwIfAborted();
  const worker = makeWorker();
  return linkWorld({ worker, port: worker, close: () => worker.terminate() }, start, signal, playback);
}

interface WorldPort {
  postMessage(message: ToWorker): void;
  addEventListener(
    type: "message" | "messageerror",
    listener: (event: MessageEvent<FromWorker>) => void,
    options: AddEventListenerOptions,
  ): void;
}

function linkWorld<Card>({ worker, port, close }: { worker: Worker; port: WorldPort; close(): void },
  start: WorldStart, signal: AbortSignal, playback: Playback): Promise<WorldLink<Card>> {
  const events = new AbortController();
  let closed: { readonly reason: unknown } | null = null;
  /** News, with the time of the step it came with. */
  type Dated = { readonly at: number; readonly news: StageNews };
  /** Each listener, and the news it is not yet told. */
  const listeners: { readonly listener: WorldListener; readonly due: Dated[] }[] = [];
  /** News that came before anything listened, for each listener as it listens. */
  const first: Dated[] = [];
  /** Tell each listener the news of every step up to the moment shown, and of as much after it as it asks (`WorldListener.early`). */
  const tellDue = () => {
    for (const { listener, due } of listeners) {
      const until = clock.shown + (listener.early?.() ?? 0) * clock.rate;
      while (due.length && due[0]!.at <= until) {
        const { at, news } = due.shift()!;
        listener.news?.(news, clock.last < 0 ? performance.now() : clock.last + (at - clock.shown) / clock.rate * 1000);
      }
    }
  };
  /**
   * `flowing`: the worker is stepping; false once it is told to hold or holds itself. `holding`: told to hold, and
   * frames sent before it heard may still come (until `held`). `played`: world time played on screen, s, skips left out.
   * `rate`: how fast it last played, world seconds a real second. `at`: the frame the moment shown is at or past, by its count in the ring.
   */
  const clock = { scale: 1, rate: 1, shown: 0, last: -1, flowing: false, holding: false, played: 0, at: 0 };
  /** The frames counted as arrived (`received`): every one but the first, which came as the world was built. */
  let counted = 1;
  /** The ring of frames, made as the world is built, and the frames older than its newest `kept` let go. */
  let frames: FrameRing | null = null;
  let kept = 0;
  /** Let go of the frames older than the newest `kept`: the moment shown moves up to the oldest kept, and the news up to it is told. */
  const letGo = (ring: FrameRing) => {
    const n = ring.written();
    if (n > kept) clock.shown = Math.max(clock.shown, ring.slot(n - kept)[0]!);
    tellDue();
  };
  const stepped = new Map<number, { resolve(): void; reject(reason: unknown): void }>();
  const taped = new Map<number, { resolve(tape: readonly TapeEntry[]): void; reject(reason: unknown): void }>();
  let request = 0;
  let link: WorldLink<Card> | null = null;
  return new Promise<WorldLink<Card>>((resolve, reject) => {
    const end = (reason: unknown) => {
      if (closed) return;
      closed = { reason };
      signal.removeEventListener("abort", abort);
      events.abort();
      close();
      for (const pending of stepped.values()) pending.reject(reason);
      for (const pending of taped.values()) pending.reject(reason);
      stepped.clear();
      taped.clear();
      if (!link) reject(reason);
    };
    const fail = (message: string) => {
      if (closed) return;
      end(new Error(message));
      for (const { listener } of listeners) listener.fault?.(message);
    };
    const send = (message: ToWorker) => {
      if (closed) throw closed.reason;
      try { port.postMessage(message); }
      catch (error) {
        end(error);
        const message = error instanceof Error ? error.message : String(error);
        for (const { listener } of listeners) listener.fault?.(message);
        throw error;
      }
    };
    const abort = () => end(signal.reason);
    signal.addEventListener("abort", abort, { once: true });
    worker.addEventListener("error", (event) => fail(event.message || "the world's worker failed to start"), { signal: events.signal });
    port.addEventListener("messageerror", () => fail("the world's worker sent an unreadable message"), { signal: events.signal });
    port.addEventListener("message", ({ data }: MessageEvent<FromWorker>) => {
      if (closed) return;
      switch (data.kind) {
        case "ready": {
          const { offsets, length } = frameLayout(data.roster);
          const lead = Math.max(playback.lead, 1 / data.hz);
          const speed = playback.speed;
          if (speed) {
            speed.showRate(data.hz);
            const change = () => {
              if (clock.scale === speed.scale) return;
              clock.scale = speed.scale;
              send({ kind: "speed", scale: clock.scale, shown: clock.shown });
            };
            speed.element.addEventListener("input", change, { signal: events.signal });
            change();
          }
          const slots = Math.max(FRAMES_KEPT, 2 * (Math.ceil(LEADS_KEPT * lead * data.hz) + 2));
          const ring = frames = frameRing(length, slots);
          kept = Math.floor(slots / 2);
          ring.next().set(data.frame);
          ring.publish();
          clock.shown = data.frame[0]!;
          if (ring.shared) send({ kind: "frames", buffer: ring.buffer as SharedArrayBuffer, slots });
          const view = { from: new Float64Array(length), to: new Float64Array(length), share: 1 };
          const newest = () => ring.slot(ring.written() - 1);
          link = {
            hz: data.hz, roster: data.roster as readonly RosterBody<Card>[], offsets,
            get newest() { return newest(); },
            run: (running) => {
              clock.flowing = running;
              clock.holding = !running;
              send({ kind: "run", running, ahead: lead });
            },
            step: (steps) => new Promise((done, refused) => {
              if (closed) {
                refused(closed.reason);
                return;
              }
              const id = request++;
              stepped.set(id, { resolve() {
                clock.shown = newest()[0]!;
                tellDue();
                done();
              }, reject: refused });
              send({ kind: "step", steps, request: id });
            }),
            input: (input) => send({ kind: "input", input }),
            tape: () => new Promise((done, refused) => {
              if (closed) {
                refused(closed.reason);
                return;
              }
              const id = request++;
              taped.set(id, { resolve: done, reject: refused });
              send({ kind: "tape", request: id });
            }),
            burden: (ms) => send({ kind: "burden", ms }),
            between(now) {
              letGo(ring);
              between(ring, kept, clock, now, lead, view);
              tellDue();
              return view;
            },
            caughtUp: () => !clock.holding && clock.shown >= newest()[0]!,
            received() {
              // A frame the worker may be writing over is not read; its step still counts.
              const n = ring.written();
              let ms = 0;
              for (let k = Math.max(counted, n - slots + 1); k < n; k++) ms += ring.slot(k)[3]!;
              const out = { steps: n - counted, ms, drawn: clock.played * data.hz };
              counted = n;
              clock.played = 0;
              return out;
            },
            listen(listener) {
              listeners.push({ listener, due: [...first] });
              tellDue();
            },
            dispose() { end(new Error("the world's worker was disposed")); },
          };
          resolve(link);
          return;
        }
        case "frame":
          frames!.next().set(data.frame);
          frames!.publish();
          return;
        case "held":
          clock.holding = false;
          return;
        case "news":
          if (data.news.held) clock.flowing = false;
          for (const { due } of listeners.length ? listeners : [{ due: first }]) due.push({ at: data.at, news: data.news });
          // The moment shown cannot be before the oldest frame kept, nor its news untold, even where nothing draws.
          if (frames) letGo(frames);
          return;
        case "stepped": {
          const waiting = stepped.get(data.request);
          stepped.delete(data.request);
          waiting?.resolve();
          return;
        }
        case "tape": {
          const waiting = taped.get(data.request);
          taped.delete(data.request);
          waiting?.resolve(data.tape);
          return;
        }
        case "fault":
          fail(data.message);
          return;
        default: {
          const never: never = data;
          fail(`unknown message ${JSON.stringify(never)}`);
        }
      }
    }, { signal: events.signal });
    send(start);
  });
}

/**
 * The moment to show at `now`: skipped to `lead` behind the newest frame where it has fallen
 * `LEADS_KEPT` leads behind, carried on at the rate `playRate` gives, and held between the oldest
 * frame of the newest `kept` and the newest; what it played is added to `clock.played`. The two
 * frames it falls between are copied into `view`, again should the worker write over one meanwhile.
 */
function between(frames: FrameRing, kept: number,
  clock: { scale: number; rate: number; shown: number; last: number; flowing: boolean; played: number; at: number },
  now: number, lead: number, view: { from: Float64Array; to: Float64Array; share: number }): void {
  const newest = frames.slot(frames.written() - 1)[0]!;
  const real = clock.last < 0 ? 0 : Math.min(0.1, (now - clock.last) / 1000);
  clock.last = now;
  if (newest - clock.shown > LEADS_KEPT * lead) clock.shown = newest - lead;
  const start = clock.shown;
  clock.rate = playRate(newest - clock.shown, lead, clock);
  clock.shown = Math.min(newest, clock.shown + real * clock.rate);
  clock.played += Math.max(0, clock.shown - start);
  for (;;) {
    const n = frames.written();
    clock.at = Math.max(clock.at, n - kept);
    clock.shown = Math.max(clock.shown, frames.slot(clock.at)[0]!);
    while (clock.at < n - 2 && frames.slot(clock.at + 1)[0]! <= clock.shown) clock.at++;
    view.from.set(frames.slot(clock.at));
    view.to.set(frames.slot(Math.min(clock.at + 1, n - 1)));
    // Frame k is written over as frame k + slots is written: copies of frames still in the ring are whole.
    if (frames.written() - frames.slots < clock.at) break;
  }
  const span = view.to[0]! - view.from[0]!;
  view.share = span > 0 ? Math.min(1, (clock.shown - view.from[0]!) / span) : 1;
}

/** A page's slowest and fastest multiples of its chosen speed, and how much faster it plays for each second kept past its lead. */
const SLOWEST = .1;
const FASTEST = 1.5;
const CATCH_UP = .5;

/**
 * World seconds to draw per real second. Ease off when less than a third of the requested buffer
 * remains, unless the worker is held and we need to reach its last frame. Catch up only beyond a
 * full-speed buffer, so selecting slow motion plays the frames already buffered at the new speed.
 */
function playRate(ahead: number, lead: number, { scale, flowing }: { scale: number; flowing: boolean }): number {
  if (!flowing) return scale;
  if (ahead < lead * scale / 3) return Math.max(SLOWEST * scale, 3 * ahead / lead);
  return scale * Math.min(FASTEST, 1 + Math.max(0, ahead - lead) * CATCH_UP);
}

const work = { from: new Quaternion(), to: new Quaternion() };

/**
 * Pose `puppet`, the body at `offset` in a frame, between `at`'s two frames; its hands, toes and attachment as the later frame has them.
 */
export function posePuppet(puppet: Puppet, offset: number, at: Between): void {
  const { from, to, share } = at;
  const keep = 1 - share;
  let k = offset + BODY_HEAD;
  for (const segment of puppet.segments.values()) {
    const node = segment.node;
    node.position.set(from[k]! * keep + to[k]! * share, from[k + 1]! * keep + to[k + 1]! * share, from[k + 2]! * keep + to[k + 2]! * share);
    work.from.set(from[k + 3]!, from[k + 4]!, from[k + 5]!, from[k + 6]!);
    work.to.set(to[k + 3]!, to[k + 4]!, to[k + 5]!, to[k + 6]!);
    Quaternion.SlerpToRef(work.from, work.to, share, node.rotationQuaternion!);
    const pose = to[k + 7]!;
    if (segment.configuration && pose >= 0) segment.configuration.applied = configurationAt(segment.spec, pose);
    if (segment.toes) segment.toes.bend = to[k + 8]!;
    segment.attached = to[k + 9] === 1;
    k += SEGMENT_ROW;
  }
}

/** The body at `offset`: its life, whether it is down and out, from the later frame, and its centre between the two. */
export function bodyBetween(offset: number, at: Between, centre: { set(x: number, y: number, z: number): unknown }) {
  const { from, to, share } = at;
  const keep = 1 - share;
  centre.set(from[offset + 3]! * keep + to[offset + 3]! * share, from[offset + 4]! * keep + to[offset + 4]! * share,
    from[offset + 5]! * keep + to[offset + 5]! * share);
  return { life: to[offset]!, down: to[offset + 1]! === 1, out: to[offset + 2]! === 1 };
}
