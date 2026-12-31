import { deepFreeze } from "../../../core/state.ts";
import type { HumanModel } from "../../../core/bodies/human/rig.ts";
import type { FistPose } from "../../../core/bodies/human/fist.ts";

/**
 * **Where the drawn hand sits on a handle**, metres at the authored size from where the core has the
 * hand, toward the fingers and out of the palm. The core lays the handle against the hand's collision
 * shape, which is thicker than the drawn palm and reaches past it: drawn there, the handle would lie on
 * the fingers and off the palm. The hand is moved and never what it holds, which is drawn where it hits.
 */
export const HAND_SEAT = Object.freeze({ forward: .015, palmar: .005 });

/** A hand closed on a handle `radius` thick, m. */
interface Grip extends FistPose {
  readonly radius: number;
}

/**
 * **A hand closed on a handle**, built by `fist.ts`: finger angles are the joints' flexion from a
 * straight finger, degrees, and the thumb's phalanges point along the palm's axes. Fitted on the skin
 * by `scripts/lab/haft-fit.mjs` (its header gives the rule) around the handle where the core's grip puts
 * it (`armed`, `src/core/bodies/human/grip.ts`) and the hand is seated on it (`HAND_SEAT`): each finger wraps
 * it, its phalanges as near it as they lie without sinking in, and the thumb's pad rests on it or on the
 * fingers. One pose for both hands; the script prints each finger's gaps to the handle.
 *
 * How thick the handle is decides the pose, whatever is on its end: 14 mm is the sword's radius, 18 mm the club's
 * and the buckler's. The skin is a costume; the hand's collision shape and the item's are the core's.
 */
const GRIPS: Readonly<Record<HumanModel, readonly Grip[]>> = deepFreeze({
  man: [
    {
      radius: .014,
      fingers: {
        index: { mcp: 50, pip: 60, dip: 54 },
        middle: { mcp: 70, pip: 60, dip: 49 },
        ring: { mcp: 70, pip: 50, dip: 47.5 },
        pinky: { mcp: 60, pip: 40, dip: 41 },
      },
      thumb: [
        { forward: 0.558, palmar: 0.449, radial: 0.698 },
        { forward: 0.55, palmar: 0.83, radial: 0.09 },
        { forward: 0.2, palmar: 0.231, radial: -0.952 },
      ],
    },
    {
      radius: .018,
      fingers: {
        index: { mcp: 45, pip: 60, dip: 39 },
        middle: { mcp: 65, pip: 55, dip: 45.8 },
        ring: { mcp: 65, pip: 45, dip: 39.3 },
        pinky: { mcp: 55, pip: 40, dip: 26 },
      },
      thumb: [
        { forward: 0.307, palmar: 0.554, radial: 0.774 },
        { forward: 0.604, palmar: 0.786, radial: 0.133 },
        { forward: 0.424, palmar: 0.666, radial: -0.613 },
      ],
    },
  ],
  woman: [
    {
      radius: .014,
      fingers: {
        index: { mcp: 40, pip: 65, dip: 47.3 },
        middle: { mcp: 70, pip: 55, dip: 35.8 },
        ring: { mcp: 70, pip: 45, dip: 39.3 },
        pinky: { mcp: 75, pip: 15, dip: 14.8 },
      },
      thumb: [
        { forward: 0.311, palmar: 0.498, radial: 0.809 },
        { forward: 0.551, palmar: 0.829, radial: 0.089 },
        { forward: 0.172, palmar: 0.275, radial: -0.946 },
      ],
    },
    {
      radius: .018,
      fingers: {
        index: { mcp: 30, pip: 65, dip: 52.3 },
        middle: { mcp: 65, pip: 50, dip: 32.5 },
        ring: { mcp: 65, pip: 40, dip: 36 },
        pinky: { mcp: 65, pip: 20, dip: 13 },
      },
      thumb: [
        { forward: 0.155, palmar: 0.574, radial: 0.804 },
        { forward: 0.513, palmar: 0.848, radial: 0.13 },
        { forward: 0.245, palmar: 0.436, radial: -0.866 },
      ],
    },
  ],
});

/** `model`'s hand closed on a handle `radius` thick, m: the pose fitted to the thickness nearest it. */
export const gripOn = (model: HumanModel, radius: number): FistPose =>
  GRIPS[model].reduce((best, grip) => Math.abs(grip.radius - radius) < Math.abs(best.radius - radius) ? grip : best);
