import "@babylonjs/core/Engines/AbstractEngine/abstractEngine.timeQuery.js";
import "@babylonjs/core/Engines/Extensions/engine.query.js";
import type { AbstractEngine } from "@babylonjs/core/Engines/abstractEngine.js";
import type { Scene } from "@babylonjs/core/scene.js";
import type { DungeonLighting, LookSwitches } from "./lighting.ts";

/** `frameMs` is the mean interval between frames, which a display holds at its refresh rate: without `gpuMs` it
 * says only whether a setting drops frames, not what the GPU spent. */
interface FrameCost {
  frames: number;
  gpuMs: number | null;
  frameMs: number;
  look: LookSwitches
}

import { drawnReady } from "../render/ready.ts";

/** The dungeon's look switches and its frame-cost reading (`lookProbe`). */
export interface LookProbe {
  /** Turns the switches `change` names, and returns them all as they now stand. */
  set(change: Partial<LookSwitches>): LookSwitches;
  /** Mean GPU time per frame in milliseconds, where the timer extension exists, and the mean frame interval. */
  gpuTime(frames?: number, timeoutMs?: number): Promise<FrameCost>;
}

/**
 * `__dungeon.look` on the page: switches that remove render work, and a frame-cost reading, so that what each
 * piece of the look costs can be measured on the machine that draws it. A hidden tab renders nothing, and the reading
 * rejects rather than waits for ever.
 */
export function lookProbe(engine: AbstractEngine, current: () => { scene: Scene; lighting: DungeonLighting } | null): LookProbe {
  const need = () => {
    const now = current();
    if (!now) throw new Error("No dungeon is running.");
    return now;
  };
  return {
    set(change: Partial<LookSwitches>): LookSwitches {
      const { lighting } = need();
      lighting.setLook(change);
      return lighting.look;
    },
    gpuTime(frames = 240, timeoutMs = 20000): Promise<FrameCost> {
      const { scene, lighting } = need();
      // The frame meter keeps the engine's GPU timer running for the life of the page; asking again is harmless.
      const gpu = engine.getCaps().timerQuery ? (engine.captureGPUFrameTime(true), engine.getGPUFrameTimeCounter()) : null;
      return new Promise((resolve, reject) => {
        let seen = 0;
        let settled = 0;
        let frameSum = 0;
        let counted = 0;
        let total = 0;
        let samples = 0;
        const finish = (error?: Error) => {
          clearTimeout(timer);
          scene.onAfterRenderObservable.remove(observer);
          // The counter belongs to the engine and outlives this reading, so only what it gained since the reading began
          // counts. It is in nanoseconds, and gains a sample only when a query resolves, which is not every frame.
          const gained = gpu ? gpu.count - samples : 0;
          const gpuMs = gpu && gained > 0 ? (gpu.total - total) / gained / 1e6 : null;
          if (error) reject(error);
          else resolve({ frames: counted, gpuMs, frameMs: frameSum / Math.max(1, counted), look: lighting.look });
        };
        // A switch changes material defines, so shaders recompile: wait for what is drawn to be ready, then thirty
        // frames more, before anything counts.
        const observer = scene.onAfterRenderObservable.add(() => {
          seen += 1;
          if (settled < 30) {
            settled = drawnReady(scene) ? settled + 1 : 0;
            if (settled === 30 && gpu) {
              total = gpu.total;
              samples = gpu.count;
            }
            return;
          }
          frameSum += engine.getDeltaTime();
          counted += 1;
          if (counted >= frames) finish();
        });
        const timer = setTimeout(() => finish(new Error(settled < 30 && seen >= 60
          ? `${seen} frames rendered in ${timeoutMs} ms and the drawn meshes never came ready.`
          : `Only ${seen} frames rendered in ${timeoutMs} ms: is the tab hidden?`)), timeoutMs);
      });
    },
  };
}
