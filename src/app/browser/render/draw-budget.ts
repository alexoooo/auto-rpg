import type { Engine } from "@babylonjs/core/Engines/engine.js";
import { canvasScaling } from "./scene-profile.ts";

/** How a screen draws: at all the screen's pixels, or at no more than `MOST`, and at fewer while its frames come slowly (`drawBudget`). */
export type Drawing = "full" | "adaptive";

/** How a screen draws by its address (`drawing=full` or `drawing=adaptive`), `usual` where it says neither. */
export function readDrawing(search: string, usual: Drawing): Drawing {
  const said = new URLSearchParams(search).get("drawing");
  return said === "full" || said === "adaptive" ? said : usual;
}

/** A picture's size, px. */
interface Size {
  readonly width: number;
  readonly height: number;
}

/** The most pixels an adaptive screen draws: on a laptop's graphics four times as many, a sharp screen's own, are 10 frames a second. */
const MOST: Size = Object.freeze({ width: 1920, height: 1080 });

/** How an adaptive screen gives up sharpness for speed, set by eye. */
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

/** What fits a screen's drawing to what its machine draws in time (`drawBudget`). */
export interface DrawBudget {
  /** Draws no more than `most` whatever the screen's `Drawing`, or with null no more than that says. */
  limit(most: Size | null): void;
  /** Fits the picture to the canvas as it is now: for a canvas just shown, which is else fitted before its next frame. */
  fit(): void;
  /** Takes the time the last frame took, s: for frames of play alone, as only they are worth sharpness. */
  frame(seconds: number): void;
}

/**
 * **How many pixels a screen draws**, for every screen with a world in it: its canvas shows a picture of its own size, or a smaller one
 * drawn larger. What a frame costs goes with its pixels, so an adaptive screen that draws slowly draws fewer.
 */
export function drawBudget({ engine, signal, mode }: { engine: Engine; signal: AbortSignal; mode: Drawing }): DrawBudget {
  const canvas = engine.getRenderingCanvas()!;
  const most = mode === "adaptive" ? MOST : null;
  const state = { limit: null as Size | null, level: 0, slow: 0, easy: 0, frames: 0, seconds: 0 };
  const fit = () => {
    const { width, height } = state.limit ?? most ?? { width: Infinity, height: Infinity };
    const least = Math.max(canvasScaling(), canvas.clientWidth / width, canvas.clientHeight / height);
    engine.setHardwareScalingLevel(least * PACE.narrower[state.level]!);
  };
  const go = (level: number) => {
    state.level = level;
    state.slow = state.easy = 0;
    fit();
  };
  fit();
  const observer = new ResizeObserver(fit);
  observer.observe(canvas);
  signal.addEventListener("abort", () => observer.disconnect(), { once: true });
  return {
    fit,
    limit(next) {
      state.limit = next;
      fit();
    },
    frame(seconds) {
      if (mode === "full" || seconds <= 0 || seconds > PACE.window) return;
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
    },
  };
}
