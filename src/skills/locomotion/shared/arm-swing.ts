import type { SwingGoal } from "../../../control/stance/goal.ts";
import { Vector3 } from "../../../core/math/vector.ts";
import type { BodyView } from "../../../control/body.ts";
import { swingProgressToRef } from "../../../control/swing-path.ts";
import type { Pose } from "../../../core/bodies/spec/pose.ts";
import type { BodySpec } from "../../../core/bodies/spec/body.ts";
import { footOn } from "../../../control/support.ts";
import { sin, cos } from "../../../core/math/real.ts";
import { type Side, otherSide } from "../../../core/bodies/bilateral.ts";

/**
 * **The arms swinging** against the legs: each shoulder's flexion from the arm hanging, turned
 * forward by `gain` rad for every metre the other side's sole leads its own along the heading,
 * halved, so the arms swing against each other about the hanging whatever the soles' mean lead,
 * which a run carries behind; and no further than `ARM_REACH` rad either way; the whole swing
 * centred `back` rad behind the trunk's line. The caller holds the rest of the arm.
 * An arm reaches a posture that moves at a walk's cadence about `ARM_LEAD` s late (the servo's
 * lag), so each arm is asked where the other side's sole will be then: a swinging sole along its
 * way to its landing, a bearing one where it is, from the centre of mass run on.
 */
const ARM_REACH = 0.8;
const ARM_LEAD = 0.15;

/** What an arm swing is read from: the step under way, if any, how long it has swung, s, and whether its foot is off the ground. */
export interface Swinging {
  readonly step: SwingGoal | null;
  readonly swung: number;
  readonly off: boolean;
}

/** An arm swing as `armSwing` makes it: the shoulders' flexions for the body seen, its heading and the step under way. */
export type ArmSwing = (view: BodyView, heading: number, swinging: Swinging) => Pose;

/** An arm swing (`ARM_REACH`), centred `back` rad behind the trunk's line. */
export function armSwing(spec: BodySpec, gain: number, back = 0): ArmSwing {
  const progress = new Vector3();
  const feet = { left: footOn(spec, "left"), right: footOn(spec, "right") };
  return (view, heading, { step, swung, off }) => {
    const s = view.stance;
    const fx = sin(heading);
    const fz = cos(heading);
    const eased = (t: number): number => swingProgressToRef(t, progress).x;
    const lead = (side: Side): number => {
      const sole = s.ends[feet[side]]!.middle;
      let x = sole.x;
      let z = sole.z;
      if (step && step.foot === feet[side] && off) {
        const from = eased(Math.min(swung / step.seconds, 1));
        const to = eased(Math.min((swung + ARM_LEAD) / step.seconds, 1));
        const k = from < 1 ? (to - from) / (1 - from) : 0;
        x += (step.to[0] - x) * k;
        z += (step.to[1] - z) * k;
      }
      return (x - s.centre.x - s.velocity.x * ARM_LEAD) * fx + (z - s.centre.z - s.velocity.z * ARM_LEAD) * fz;
    };
    const flexion = (side: Side): number => {
      const other = lead(otherSide(side));
      return Math.min(ARM_REACH, Math.max(-ARM_REACH, gain * ((other - lead(side)) / 2))) - back;
    };
    return { "shoulder.left flexion": flexion("left"), "shoulder.right flexion": flexion("right") };
  };
}
