import { Quaternion, Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import type { HAND_SEAT } from "./grips.ts";
import { fistTurns as authoredTurns, palmOf, type RestBone, type FistPose } from "../../../core/bodies/human/fist.ts";

/** Authored body-art turns converted to the renderer's quaternion representation. */
export function fistTurns(bones: ReadonlyMap<string, RestBone>, side: "r" | "l", pose: FistPose): Map<string, Quaternion> {
  return new Map([...authoredTurns(bones, side, pose, Math)].map(([name, q]) => [name, new Quaternion(q.x, q.y, q.z, q.w)]));
}

/** `seat` (`HAND_SEAT`) as a displacement in the hand bone's own frame, at the authored size. */
export function seatOf(bones: ReadonlyMap<string, RestBone>, side: "r" | "l", seat: typeof HAND_SEAT): Vector3 {
  const { forward, palmar } = palmOf(bones, side);
  return new Vector3(forward.x, forward.y, forward.z).scaleInPlace(seat.forward)
    .addInPlaceFromFloats(palmar.x * seat.palmar, palmar.y * seat.palmar, palmar.z * seat.palmar);
}
