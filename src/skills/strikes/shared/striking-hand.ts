import type { Side } from "../../../core/bodies/bilateral.ts";

/**
 * The longest a hand's strike prepares, s. A drive or a swing that has not begun its stroke this
 * long after it was admitted gives up, and ends stalled.
 */
export const PREPARE_LIMIT = 6;

/**
 * The most one component of a target's velocity counts, m/s. A foe's lunge is under it. An aim
 * that jumps from one opening to another is cut to it.
 */
const AIM_SPEED = 4;

/**
 * The hand that `effector` names (`hand.left`, `hand.right`). A hand's strike is bound to no other
 * effector, so another name is a defect, and the error names the strike by `label`.
 */
export function strikingHand(effector: string, label: string): Side {
  if (effector === "hand.left") return "left";
  if (effector === "hand.right") return "right";
  throw new Error(`${label} has no effector ${effector}`);
}

/**
 * Moves an aim to `at`, world. `sensed` becomes `at`. `aimed` becomes how fast the aim moved over
 * the `dt` s since it was last set, m/s, each axis within `AIM_SPEED`, and rest where no time passed.
 */
export function moveAim(sensed: [number, number, number], aimed: [number, number, number], at: readonly number[], dt: number): void {
  for (let i = 0; i < 3; i++) {
    aimed[i] = dt > 0 ? Math.max(-AIM_SPEED, Math.min(AIM_SPEED, (at[i]! - sensed[i]!) / dt)) : 0;
    sensed[i] = at[i]!;
  }
}
