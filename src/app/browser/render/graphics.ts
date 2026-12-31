import { Engine } from "@babylonjs/core/Engines/engine.js";

/** How well the game draws, the default second. It is one setting for the whole game: no screen has its own. */
export const QUALITIES = ["full", "high", "reduced"] as const;
export type Quality = (typeof QUALITIES)[number];

/** What a quality asks of every screen. */
interface QualityTerms {
  /** The most a screen draws, px: all its own pixels where null. A sharp screen has four times as many as 1920 x 1080. */
  readonly most: { readonly width: number; readonly height: number } | null;
  /** Shadow maps' sides, as a share of what their scene gives them. */
  readonly shadows: number;
  /** Whether corners are darkened (ambient occlusion), in a scene that does so. */
  readonly corners: boolean;
}

const TERMS: Readonly<Record<Quality, QualityTerms>> = Object.freeze({
  full: { most: null, shadows: 1, corners: true },
  high: { most: { width: 1920, height: 1080 }, shadows: 1, corners: true },
  reduced: { most: { width: 1280, height: 720 }, shadows: .5, corners: false },
});

/** Where the browser keeps the quality. */
const STORAGE = "auto-rpg-quality-v1";

/** The game's one graphics setting, kept by the browser between visits. */
class Graphics {
  private readonly watchers = new Set<(terms: QualityTerms) => void>();
  private chosen: Quality = "high";

  constructor() {
    try {
      this.chosen = QUALITIES.find(quality => quality === localStorage.getItem(STORAGE)) ?? this.chosen;
    } catch { /* Storage is optional. */ }
  }

  get quality(): Quality { return this.chosen; }

  /** Draws everything at `quality` from now on. */
  choose(quality: Quality): void {
    this.chosen = quality;
    try {
      localStorage.setItem(STORAGE, quality);
    } catch { /* Storage is optional. */ }
    for (const watcher of this.watchers) watcher(TERMS[quality]);
  }

  /** Tells `watcher` what the quality asks, now and at each change, until the function returned is called. */
  watch(watcher: (terms: QualityTerms) => void): () => void {
    this.watchers.add(watcher);
    watcher(TERMS[this.chosen]);
    return () => { this.watchers.delete(watcher); };
  }
}

export const graphics = new Graphics();

/** How a screen gives up sharpness for speed, set by eye. */
const PACE = Object.freeze({
  /** How many times narrower and lower than its most the picture is at each level. */
  narrower: Object.freeze([1, 1.25, 1.5] as const),
  /** A frame longer than this, s, is slow. */
  slow: 1 / 30,
  /** A level is left for a coarser one after this long of slow frames, s, and for a sharper one after this long in which the sharper
   * would not have been slow, with `spare` of the time to spare: each change is itself seen. */
  coarser: 1.5,
  sharper: 6,
  spare: .15,
  /** Frames are judged by their mean over this long, s; one longer than this is a tab that was away. */
  window: .5,
});

/**
 * **The engine of a screen that draws a world or a body**: every one is made here, so all draw by the one setting. Its canvas shows a
 * picture of its own size, or a smaller one drawn larger. What a frame costs goes with its pixels, so where frames come slowly it draws
 * fewer, unless the quality is `full`.
 */
export function gameEngine(canvas: HTMLCanvasElement,
  options: { readonly alpha?: boolean; readonly preserveDrawingBuffer?: boolean } = {}): Engine {
  const engine = new Engine(canvas, true, { stencil: true, ...options });
  let most: QualityTerms["most"] = null;
  const state = { level: 0, slow: 0, easy: 0, frames: 0, seconds: 0, last: 0, drawn: 0 };
  const fit = () => {
    // Past two pixels to a CSS pixel a phone's screen shows no more and costs more.
    const finest = 1 / Math.min(devicePixelRatio, 2);
    const least = most ? Math.max(finest, canvas.clientWidth / most.width, canvas.clientHeight / most.height) : finest;
    engine.setHardwareScalingLevel(least * PACE.narrower[state.level]!);
  };
  const go = (level: number) => {
    state.level = level;
    state.slow = state.easy = 0;
    fit();
  };
  const unwatch = graphics.watch(terms => {
    most = terms.most;
    go(0);
  });
  const observer = new ResizeObserver(fit);
  observer.observe(canvas);
  // Only an engine that runs a loop begins frames: a still, drawn when it changes, is never judged. Nor is a frame that drew nothing, as
  // under a loading screen: what is slow there is the loading.
  engine.onBeginFrameObservable.add(() => {
    const now = performance.now() / 1000;
    const seconds = now - state.last;
    state.last = now;
    const drawn = engine.scenes.reduce((sum, scene) => sum + scene.getFrameId(), 0);
    const drew = drawn !== state.drawn;
    state.drawn = drawn;
    if (!drew) state.slow = state.easy = state.frames = state.seconds = 0;
    if (!drew || !most || seconds > PACE.window) return;
    state.frames++;
    state.seconds += seconds;
    if (state.seconds < PACE.window) return;
    const each = state.seconds / state.frames;
    const sharper = PACE.narrower[state.level - 1];
    const worth = sharper ? each * (PACE.narrower[state.level]! / sharper) ** 2 : Infinity;
    state.slow = each > PACE.slow ? state.slow + state.seconds : 0;
    state.easy = worth < PACE.slow * (1 - PACE.spare) ? state.easy + state.seconds : 0;
    state.frames = state.seconds = 0;
    if (state.slow >= PACE.coarser && state.level < PACE.narrower.length - 1) go(state.level + 1);
    else if (state.easy >= PACE.sharper) go(state.level - 1);
  });
  engine.onDisposeObservable.addOnce(() => {
    unwatch();
    observer.disconnect();
  });
  return engine;
}
