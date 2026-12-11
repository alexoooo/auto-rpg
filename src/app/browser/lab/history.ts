import type { BuiltBody } from "../../../core/bodies/build/build-body.ts";
import type { World } from "../../../core/world/world.ts";
import type { Puppet } from "../render/puppet.ts";

/**
 * **The lab's history**: the last few seconds of a body, recorded a physics sub-step at a time, so
 * a paused page can show any moment of them again. It rolls, and records the segments'
 * transforms and whatever `read` returns after each step; showing a frame writes those transforms
 * onto the body's puppet (`followBody`, `src/app/browser/render/puppet.ts`), what the page draws, and nothing
 * else. The simulated body is never written: a shown frame is a picture.
 */
interface History<T> {
  /** Frames kept now, 0 the oldest; it grows to the capacity and then rolls. */
  readonly frames: number;
  /** Seconds per frame: the physics sub-step. */
  readonly seconds: number;
  /** The newest frame, -1 before the first step. */
  live(): number;
  /** What was read at `frame`, or null if it is not kept. */
  at(frame: number): T | null;
  /** Put the body as it was at `frame` (clamped to what is kept); returns the frame shown, -1 if none is. */
  show(frame: number): number;
  dispose(): void;
}

/** Record the last `seconds` of `built` in `world`, and what `read` says after each step; show a frame on `puppet`. */
export function recordHistory<T>(built: BuiltBody, puppet: Puppet, world: World, seconds: number, read: () => T): History<T> {
  const capacity = Math.round(seconds / world.dt);
  const nodes = [...built.segments.values()].map((segment) => segment.pose);
  const shownNodes = [...built.segments.keys()].map((name) => {
    const segment = puppet.segments.get(name);
    if (!segment) throw new Error(`the puppet has no segment ${name}`);
    return segment.node;
  });
  const pose = new Float64Array(capacity * nodes.length * 7);
  const readings: T[] = new Array(capacity);
  let written = 0;
  const kept = () => Math.min(written, capacity);
  /** The ring slot of frame `frame`, 0 the oldest kept. */
  const slot = (frame: number) => (written - kept() + frame) % capacity;

  const hook = world.afterStep(() => {
    const at = written % capacity;
    readings[at] = read();
    let k = at * nodes.length * 7;
    for (const node of nodes) {
      const p = node.position;
      const q = node.rotation;
      pose[k++] = p.x;
      pose[k++] = p.y;
      pose[k++] = p.z;
      pose[k++] = q.x;
      pose[k++] = q.y;
      pose[k++] = q.z;
      pose[k++] = q.w;
    }
    written++;
  });

  return {
    get frames() { return kept(); },
    seconds: world.dt,
    live: () => kept() - 1,
    at: (frame) => frame >= 0 && frame < kept() ? readings[slot(frame)]! : null,
    show(frame) {
      if (kept() === 0) return -1;
      const shown = Math.max(0, Math.min(kept() - 1, Math.round(frame)));
      let k = slot(shown) * nodes.length * 7;
      for (const node of shownNodes) {
        node.position.set(pose[k]!, pose[k + 1]!, pose[k + 2]!);
        node.rotationQuaternion!.set(pose[k + 3]!, pose[k + 4]!, pose[k + 5]!, pose[k + 6]!);
        k += 7;
      }
      return shown;
    },
    dispose: () => hook.dispose(),
  };
}
