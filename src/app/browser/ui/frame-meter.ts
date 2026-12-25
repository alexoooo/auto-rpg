import "@babylonjs/core/Engines/AbstractEngine/abstractEngine.timeQuery.js";
import "@babylonjs/core/Engines/Extensions/engine.query.js";
import type { AbstractEngine } from "@babylonjs/core/Engines/abstractEngine.js";
import { floatingPanel } from "./floating-panel.ts";
import type { PlaybackSpeed } from "./playback-speed.ts";
import "./frame-meter.css";

/** What one frame took, ms, and the world's steps in it. */
export interface FrameSample {
  frame: number;
  interval: number;
  physics: number;
  worker: number;
  steps: number;
}

/** A screen's frame counter (`frameMeter`). */
export interface FrameMeter {
  readonly element: HTMLElement;
  /** Starts counting afresh. */
  reset(): void;
  /** Leave the counter at rest until the screen requests another frame. */
  idle(): void;
  /** Times `steps`, which steps the world and returns how many steps it took; inside `frame`. */
  physics(steps: () => number): void;
  /**
   * Counts the steps a worker sent, the worker's time for them, ms, the steps of world time
   * drawn, and the world's speed now; inside `frame`.
   */
  world(received: { readonly steps: number; readonly ms: number; readonly drawn: number }, speed: number): void;
  /** Runs one frame's work and counts it. */
  frame(work: () => void): Readonly<FrameSample>;
}

/**
 * A screen's frame counter and its panel, which floats by it (`floatingPanel`): the world's `speed` to choose, and
 * the timings. They say where a frame goes:
 * - frames and completed physics steps a second, and the mean frame interval;
 * - `physics`: the world's steps a frame took -- the run's plan, the bodies' control and the solver
 *   (`World.advance`) -- with how many (x2 is 60 fps at 120 Hz; more means it is catching up);
 * - `other`: the rest of the render callback -- framing, the HUD, fog, and submitting the draw. Input handlers, garbage
 *   collection and the engine's own frame bookkeeping fall outside it, so the interval less these two is not idle;
 * - `gpu`: the GPU's time per frame, where the browser exposes a timer query (Firefox does not by default);
 * - `world`, in place of `physics` where a worker steps the world (`src/app/worker/`): the steps that arrived a frame,
 *   what each took in the worker, and how fast the world plays, 100% in real time. The counter's steps a second are
 *   then those drawn, with those that arrived beside them: a page draws its world a little late (`Playback`), at a
 *   steady rate while the steps arrive unevenly.
 *
 * A frame whose drawing costs R ms, while physics takes a share p of every real second, lasts about R / (1 - p),
 * so the physics share multiplies the cost of everything drawn.
 */
export function frameMeter(engine: AbstractEngine, speed: Pick<PlaybackSpeed, "element">, signal: AbortSignal): FrameMeter {
  const element = document.createElement("div");
  const summary = document.createElement("button");
  const panel = document.createElement("div");
  const output = document.createElement("div");
  // The counter's two readings, each in an element of its own, so a screen's style sheet may show one alone.
  const frameRate = Object.assign(document.createElement("span"), { className: "frame-rate", textContent: "FPS …" });
  const stepRate = Object.assign(document.createElement("span"), { className: "step-rate", hidden: true });
  const stepCount = document.createElement("b");
  stepRate.append(stepCount, " steps/s");
  const showSteps = (rate: number): void => {
    stepCount.textContent = rate.toFixed(0);
    stepRate.hidden = false;
  };
  element.className = "frame-meter";
  summary.type = "button";
  summary.title = "Rendered frames and physics steps drawn per second; playback speed and timing details";
  panel.setAttribute("role", "group");
  panel.setAttribute("aria-label", "Playback speed and frame timing");
  output.className = "timings";
  summary.append(frameRate, stepRate);
  output.title = "Physics includes world control and simulation. Other includes camera, UI and draw submission. "
    + "GPU timing depends on browser support.";
  panel.append(speed.element, output);
  element.append(summary, panel);
  for (const type of ["pointerdown", "pointermove"]) element.addEventListener(type, event => event.stopPropagation(), { signal });
  const place = floatingPanel(summary, panel, signal);
  const timed = Boolean(engine.getCaps().timerQuery);
  // Other engine readers share this counter and keep their own deltas.
  if (timed) engine.captureGPUFrameTime(true);
  const gpu = timed ? engine.getGPUFrameTimeCounter() : null;
  let since = performance.now();
  let previous: number | null = null;
  let frames = 0;
  let cpu = 0;
  let physics = 0;
  let substeps = 0;
  const worker = { steps: 0, ms: 0, drawn: 0, speed: null as number | null };
  let gpuTotal = gpu?.total ?? 0;
  let gpuCount = gpu?.count ?? 0;
  const sample: FrameSample = { frame: 0, interval: 0, physics: 0, worker: 0, steps: 0 };
  const reset = () => {
    since = performance.now();
    previous = null;
    frames = cpu = physics = substeps = 0;
    worker.steps = worker.ms = worker.drawn = 0;
    gpuTotal = gpu?.total ?? 0;
    gpuCount = gpu?.count ?? 0;
  };
  // A hidden tab renders nothing, and the first window back would otherwise divide its frames by the whole absence.
  document.addEventListener("visibilitychange", reset, { signal });
  signal.addEventListener("abort", () => element.remove(), { once: true });
  const show = (now: number) => {
    const span = now - since;
    if (span < 500 || frames === 0) return;
    const gained = gpu ? gpu.count - gpuCount : 0;
    const gpuMs = gpu && gained > 0 ? (gpu.total - gpuTotal) / gained / 1e6 : null;
    const fps = frames * 1000 / span;
    const arrivedRate = substeps * 1000 / span;
    const drawnRate = worker.drawn * 1000 / span;
    const rate = `${fps.toFixed(fps < 10 ? 1 : 0)} FPS`;
    frameRate.textContent = rate;
    if (worker.speed !== null) showSteps(drawnRate);
    output.textContent = `Frame   ${(span / frames).toFixed(1)} ms, ${rate}\n`
      + (worker.speed === null
        ? `Physics ${(physics / frames).toFixed(1)} ms (×${(substeps / frames).toFixed(1)} steps)\n`
          + `Per step ${substeps ? (physics / substeps).toFixed(2) + " ms" : "unavailable"}\n`
        : `World   ×${(worker.steps / frames).toFixed(1)} steps, ${(100 * worker.speed).toFixed(0)}% speed\n`
          + `Steps   ${drawnRate.toFixed(0)}/s drawn, ${arrivedRate.toFixed(0)}/s arrived\n`
          + `Per step ${worker.steps ? (worker.ms / worker.steps).toFixed(2) + " ms in its worker" : "unavailable"}\n`)
      + `Other   ${((cpu - physics) / frames).toFixed(1)} ms\n`
      + `GPU     ${gpuMs === null ? "unavailable" : `${gpuMs.toFixed(1)} ms`}`;
    place();
    since = now;
    frames = cpu = physics = substeps = 0;
    worker.steps = worker.ms = worker.drawn = 0;
    if (gpu) {
      gpuTotal = gpu.total;
      gpuCount = gpu.count;
    }
  };
  return {
    element, reset,
    idle() {
      reset();
      frameRate.textContent = "0 FPS";
      showSteps(0);
      output.textContent = "Rendering and simulation are idle.";
      place();
    },
    physics(steps: () => number): void {
      const started = performance.now();
      sample.steps += steps();
      sample.physics += performance.now() - started;
    },
    world(received: { readonly steps: number; readonly ms: number; readonly drawn: number }, speed: number): void {
      sample.worker += received.ms;
      sample.steps += received.steps;
      worker.steps += received.steps;
      worker.ms += received.ms;
      worker.drawn += received.drawn;
      worker.speed = speed;
    },
    frame(work: () => void): Readonly<FrameSample> {
      const started = performance.now();
      sample.physics = sample.worker = sample.steps = 0;
      sample.interval = previous === null ? 0 : started - previous;
      previous = started;
      work();
      const now = performance.now();
      sample.frame = now - started;
      cpu += sample.frame;
      physics += sample.physics;
      substeps += sample.steps;
      frames += 1;
      show(now);
      return sample;
    },
  };
}
