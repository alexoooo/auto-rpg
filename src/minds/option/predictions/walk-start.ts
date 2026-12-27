import { hypot } from "../../../core/math/real.ts";
import type { GroundPoint } from "../../../skills/framework/movement.ts";
import type { WalkStart } from "../contract/context.ts";

/**
 * **A rule for how a walk starts**, as `Walker.seconds` prices it: the speed along its way, m/s, that its legs are timed
 * from (`legSeconds`), of the body at `where` going at `velocity`, about to walk `way` (some point of which is off `where`).
 */
interface WalkStartRule {
  readonly label: string;
  readonly start: (where: GroundPoint, way: readonly GroundPoint[], velocity: { readonly x: number; readonly z: number }) => number;
}

/**
 * **How a walk is priced as starting** (`Walker.seconds`): at the body's speed, whichever way it goes
 * (`speed`); or at its speed along the walk's first leg, none where it goes across, and below 0 where
 * it goes away, which it goes on doing for its gait's lag, as a gait's step under way lands where it
 * was planned (`signed`).
 */
export const WALK_STARTS = {
  speed: { label: "Its speed", start: (_where, _way, velocity) => hypot(velocity.x, velocity.z) },
  signed: { label: "Its speed along its way, going on away", start: alongFirst },
} as const satisfies Readonly<Record<WalkStart, WalkStartRule>>;

/**
 * The part of `velocity` along the first leg of `way` from `from` that has a length, m/s, below 0
 * going away; none where no leg has a length.
 */
function alongFirst(from: GroundPoint, way: readonly GroundPoint[], velocity: { readonly x: number; readonly z: number }): number {
  for (const point of way) {
    const x = point.x - from.x;
    const z = point.z - from.z;
    const length = hypot(x, z);
    if (length > 0) return (velocity.x * x + velocity.z * z) / length;
  }
  return 0;
}
