import type { Engine } from "@babylonjs/core/Engines/engine.js";
import { canvasScaling } from "../render/scene-profile.ts";

/** Native drawing first. Under sustained load each level shades fewer pixels and draws fewer
 * frames, leaving the fixed-step world and both fighter workers more of the machine. */
const LEVELS = [
  { fps: undefined, scale: 1, shadowScale: 1 },
  { fps: 40, scale: 1.25, shadowScale: 1 },
  { fps: 30, scale: 1.5, shadowScale: .5 },
  { fps: 24, scale: 1.75, shadowScale: .5 },
  { fps: 18, scale: 2, shadowScale: .5 },
  { fps: 15, scale: 2, shadowScale: .25 },
] as const;
const SAMPLE_MS = 500;
const RECOVER_MS = 6000;

export type ArenaDrawing = "full" | "adaptive";

/** What holds an adaptive Arena's drawing to its budget (`arenaDrawBudget`). */
export interface DrawBudget {
  /** Begins a new measurement on resume. Pauses, menus and verdicts draw at full quality. */
  reset(): void;
  /** Takes the world time drawn at the chosen speed, the `workerMs` it cost since the last sample, and the time `now`, ms. */
  sample(time: number, speed: number, workerMs: number, now: number): void;
}

/** What `arenaDrawBudget` is given. */
interface DrawBudgetOptions {
  engine: Engine;
  signal: AbortSignal;
  mode: ArenaDrawing;
  /** Sets the shadows' scale and whether the full post-processing runs. */
  effects: (shadowScale: number, fullPost: boolean) => void;
}

export function arenaDrawBudget({ engine, signal, mode, effects }: DrawBudgetOptions): DrawBudget | null {
  const canvas = engine.getRenderingCanvas()!;
  let level = 0;
  let since = 0;
  let firstTime = -1;
  let targetSpeed = 0;
  let healthy = 0;
  let workMs = 0;
  const resize = () => {
    if (mode === "full") {
      engine.setHardwareScalingLevel(canvasScaling());
      return;
    }
    const native = Math.max(canvasScaling(), canvas.clientWidth / 1920, canvas.clientHeight / 1080);
    engine.setHardwareScalingLevel(native * LEVELS[level]!.scale);
  };
  resize();
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  signal.addEventListener("abort", () => observer.disconnect(), { once: true });
  if (mode === "full") return null;
  const apply = (next: number) => {
    if (next === level) return;
    level = next;
    engine.maxFPS = LEVELS[level]!.fps;
    resize();
    effects(LEVELS[level]!.shadowScale, level < LEVELS.length - 1);
  };
  return {
    reset() {
      firstTime = -1;
      healthy = 0;
      workMs = 0;
      apply(0);
    },
    sample(time: number, speed: number, workerMs: number, now: number) {
      if (firstTime < 0 || time < firstTime || targetSpeed !== speed) {
        targetSpeed = speed;
        firstTime = time;
        since = now;
        healthy = 0;
        workMs = 0;
        return;
      }
      workMs += workerMs;
      const elapsed = now - since;
      if (elapsed < SAMPLE_MS) return;
      const budgetMs = (time - firstTime) * 1000 / speed;
      const pace = budgetMs / elapsed;
      // Near the step deadline, leave room for the next decision before the clock falls behind.
      const cost = budgetMs > 0 ? workMs / budgetMs : 0;
      firstTime = time;
      since = now;
      workMs = 0;
      if (pace < .97 || cost > .90) {
        healthy = 0;
        apply(Math.min(level + 1, LEVELS.length - 1));
      }
      else if (pace >= .99 && cost < .75) {
        healthy += elapsed;
        if (healthy >= RECOVER_MS) {
          healthy = 0;
          apply(Math.max(0, level - 1));
        }
      } else healthy = 0;
    },
  };
}
