import { hypot } from "../../../core/math/real.ts";
import type { GroundPoint } from "../../../skills/framework/movement.ts";
import type { WalkStart } from "../contract/context.ts";

/** Where a walk's way is timed from, at what speed, and the seconds it takes before that (`WalkStartRule`). */
interface WalkFrom {
  readonly from: GroundPoint;
  readonly on: number;
  readonly before: number
}

/**
 * **A rule for how a walk starts**, as `Walker.seconds` prices it: of the body at `where` going at
 * `velocity`, about to walk `way` (some point of which is off `where`) by a gait that goes on at its
 * speed for `lag` s once asked to change it (`GaitStop.lag`), where its way is timed from and at what
 * speed (`legSeconds`), and the seconds before that.
 */
interface WalkStartRule {
  readonly label: string;
  readonly start: (
    where: GroundPoint, way: readonly GroundPoint[], velocity: { readonly x: number; readonly z: number }, lag: number,
  ) => WalkFrom;
}

/**
 * **How a walk is priced as starting** (`Walker.seconds`): at the body's speed, whichever way it goes
 * (`speed`); or at its speed along the walk's first leg, none where it goes across, and a body
 * going away first going on away for its gait's lag, back along the first leg, as a gait's step
 * under way lands where it was planned (`signed`).
 */
export const WALK_STARTS = {
  speed: { label: "Its speed", start: (where, _way, velocity) => ({ from: where, on: hypot(velocity.x, velocity.z), before: 0 }) },
  signed: {
    label: "Its speed along its way, going on away",
    start: (where, way, velocity, lag) => {
      const on = alongFirst(where, way, velocity);
      if (on >= 0 || lag === 0) return { from: where, on: Math.max(0, on), before: 0 };
      const first = way.find((point) => point.x !== where.x || point.z !== where.z)!;
      const length = hypot(first.x - where.x, first.z - where.z);
      const back = -on * lag;
      const from = { x: where.x - (first.x - where.x) / length * back, z: where.z - (first.z - where.z) / length * back };
      return { from, on: 0, before: lag };
    },
  },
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
