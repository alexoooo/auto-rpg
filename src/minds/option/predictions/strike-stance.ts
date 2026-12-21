import type { BodyView } from "../../../control/body.ts";
import { headingFrom } from "../../../core/bodies/read-motion.ts";
import type { BodySpec } from "../../../core/bodies/spec/body.ts";
import { atan2, hypot } from "../../../core/math/real.ts";
import { wrap } from "../../../core/math/turn.ts";
import type { Vector3 } from "../../../core/math/vector.ts";

/**
 * **What a body strikes from, in numbers a body of any build has** (`stanceOf`), each a segment by
 * its name in the spec's order. Places and velocities are from the body's centre of mass, m and
 * m/s, along the ground's way to the foe, to the right of it and up.
 */
export interface Stance {
  /** Each effector on the body: its name, its point's place and that point's velocity. */
  readonly effectors: readonly (readonly [string, ...number[]])[];
  /**
   * Each segment on the body an effector's limb hangs from: its name, the way it faces about up
   * from the way to the foe, rad, how fast it turns so, rad/s, and its place.
   */
  readonly bases: readonly (readonly [string, ...number[]])[];
}

/** **The stance of the body of `spec` that `view` reads** (`Stance`), toward a foe whose centre is at `foe`. */
export function stanceOf(spec: BodySpec, view: BodyView, foe: { readonly x: number; readonly z: number }): Stance {
  const { centre, velocity } = view.legs;
  const dx = foe.x - centre.x;
  const dz = foe.z - centre.z;
  const far = hypot(dx, dz) || 1;
  const x = dx / far;
  const z = dz / far;
  const line = atan2(x, z);
  const from = (at: Vector3, zero: Vector3): number[] => {
    const east = at.x - zero.x;
    const north = at.z - zero.z;
    return [east * x + north * z, east * z - north * x, at.y - zero.y];
  };
  const effectors = (spec.effectors ?? []).filter(({ segment }) => view.segments[segment]?.attached);
  const bases = [...new Set((spec.effectors ?? []).map(({ base }) => base))].filter((name) => view.segments[name]?.attached);
  return {
    effectors: effectors.map(({ segment, point }) => {
      const motion = view.pointMotion[segment]![point]!;
      return [segment, ...from(motion.position, centre), ...from(motion.velocity, velocity)];
    }),
    bases: bases.map((name) => {
      const { rest, rotation, spin, centre: at } = view.segments[name]!;
      return [name, wrap(headingFrom(rest, rotation) - line), spin.y, ...from(at, centre)];
    }),
  };
}
