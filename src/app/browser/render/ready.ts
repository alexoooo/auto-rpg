import type { Light } from "@babylonjs/core/Lights/light.js";
import type { Scene } from "@babylonjs/core/scene.js";
import { readyFrames } from "../ui/readiness.ts";
import { paintLoading } from "../ui/screen.ts";

/** Whether `light` is off or each of its shadow maps is ready to draw. */
const shadowsReady = (light: Light): boolean => !light.isEnabled()
  || Array.from(light.getShadowGenerators()?.values() ?? []).every(generator => generator.getShadowMap()?.isReadyForRendering() ?? true);

/** How many of `items` are not `ready`. Each is asked, as being asked is what begins to prepare it. */
const unready = <T>(items: readonly T[], ready: (item: T) => boolean): number => items.filter(item => !ready(item)).length;

/**
 * How many things `scene` still lacks to be drawn whole: images, shaders and shadow maps. Invisible collision meshes have no drawn
 * material and do not count.
 */
function unfinished(scene: Scene): number {
  const textures = unready(scene.textures, texture => {
    if (texture.loadingError) throw new Error(`A required image could not load: ${texture.name}`);
    return texture.isReady();
  });
  return textures + scene.getWaitingItemsCount()
    + unready(scene.meshes, mesh => !mesh.isEnabled() || !mesh.isVisible || mesh.isReady(true))
    + (scene.shadowsEnabled ? unready(scene.lights, shadowsReady) : 0)
    + (scene.postProcessesEnabled ? unready(scene.activeCamera?._postProcesses ?? [], post => !post || post.isReady()) : 0);
}

/** Whether `scene` lacks nothing to be drawn whole. */
export const drawnReady = (scene: Scene): boolean => unfinished(scene) === 0;

/** Compile and draw the opening view under an opaque overlay, without advancing its world. */
export async function warmScene(scene: Scene, signal: AbortSignal): Promise<void> {
  signal.throwIfAborted();
  const state = { left: Infinity, elapsed: 0, resumed: performance.now(), visible: !document.hidden };
  const visibility = () => {
    if (state.visible) state.elapsed += performance.now() - state.resumed;
    state.resumed = performance.now();
    state.visible = !document.hidden;
  };
  document.addEventListener("visibilitychange", visibility);
  const observer = scene.onAfterRenderObservable.add(() => { state.left = unfinished(scene); });
  try {
    await readyFrames({ signal,
      frame: () => {
        signal.throwIfAborted();
        scene.getEngine().resize();
        scene.render();
      },
      left: () => state.left,
      next: async () => {
        // A hidden tab defers GPU preparation until it can actually render.
        if (document.hidden) await new Promise<void>((resolve, reject) => {
          const finish = () => { if (!document.hidden) {
            clean();
            resolve();
          } };
          const cancel = () => {
            clean();
            reject(signal.reason);
          };
          const clean = () => {
            document.removeEventListener("visibilitychange", finish);
            signal.removeEventListener("abort", cancel);
          };
          document.addEventListener("visibilitychange", finish);
          signal.addEventListener("abort", cancel, { once: true });
        });
        await paintLoading(signal);
      },
      clock: () => state.elapsed + (state.visible ? performance.now() - state.resumed : 0),
    });
  } finally {
    document.removeEventListener("visibilitychange", visibility);
    scene.onAfterRenderObservable.remove(observer);
  }
}
