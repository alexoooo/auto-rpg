import { carriedAt } from "../../../core/bodies/spec/body.ts";
import { Quaternion, Vector3 } from "../../../core/math/vector.ts";

import { bodyEffectors } from "../../../control/effectors.ts";
import type { PointTask } from "../../../control/motor.ts";
import { turnOfToRef } from "../../../core/bodies/read-motion.ts";
import { atan2 } from "../../../core/math/real.ts";
import { damping } from "../../../control/approach.ts";
import type { ReadBody } from "../../../core/bodies/read-body.ts";

/** The time constant a carried item's line is turned up at, s: about the guard's posture's own. */
const HOLD_SECONDS = 0.1;

/**
 * **Holding up**: a hand that holds an item, and that nothing else drives, turned through the
 * whole-body solve so that the item's line (`ItemHold.along`) points up, world: the hand's spin
 * asked to close the line's angle from up, critically damped over `HOLD_SECONDS`, and its spin
 * about the line damped. Its place is the posture's (the guard's). The guard's posture holds the
 * line up as the body stands in its reference pose (`guardPosture`); a hold keeps it up however
 * the trunk leans and whatever the item's weight does to the wrist. An empty hand holds nothing.
 */
export function holdUp(built: ReadBody): (hand: string, dt: number) => PointTask | null {
  const hands = new Map(bodyEffectors(built).flatMap((effector) => {
    const name = effector.model.segment;
    const segment = built.segments.get(name);
    const carried = carriedAt(built.spec, name);
    if (!segment || !carried) return [];
    const [x, y, z] = carried.along.value;
    const size = Math.sqrt(x * x + y * y + z * z);
    return [[name, { segment, point: effector.model.point, along: new Vector3(x / size, y / size, z / size) }] as const];
  }));
  const turn = new Quaternion();
  const line = new Vector3();
  const spin = new Vector3();
  return (name, dt) => {
    const hand = hands.get(name);
    if (!hand) return null;
    hand.along.applyRotationQuaternionToRef(turnOfToRef(hand.segment, turn), line);
    hand.segment.body.angularVelocityToRef(spin);
    // The turn that brings the line up: about line x up, by the angle between them.
    const gain = damping(1 / HOLD_SECONDS, dt);
    const ax = -line.z;
    const az = line.x;
    const across = Math.sqrt(ax * ax + az * az);
    const angle = atan2(across, line.y);
    const k = across > 0 ? gain.error * angle / across : 0;
    return { segment: name, point: hand.point, accel: null,
      spin: [k * ax - gain.rate * spin.x, -gain.rate * spin.y, k * az - gain.rate * spin.z] };
  };
}
