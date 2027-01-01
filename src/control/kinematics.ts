import { Quaternion, Vector3 } from "../core/math/vector.ts";
import { jointKinematics } from "../core/bodies/build/joint-kinematics.ts";
import { rotationOfToRef } from "../core/bodies/build/joint-state.ts";
import type { BodySpec } from "../core/bodies/spec/body.ts";
import type { Vec3 } from "../core/quantity.ts";
import type { Pose } from "../core/bodies/spec/pose.ts";
import { channelName } from "../core/bodies/muscle/driver.ts";
import type { JointKinematics, ReadBody, ReadJoint, ReadSegment } from "../core/bodies/read-body.ts";

/**
 * **A body's kinematics in its joints' angles**, in the root's frame: where a point on a segment is
 * when the joints between it and the root stand at given angles. The angles that put it at a given
 * place are `reach.ts`'s.
 *
 * The root's frame is the body frame carried by the root: a point is where it would be were the
 * root at its reference pose. A hand goal "in the body frame" is in this frame, so it moves with the
 * pelvis. Angles are each freedom's, in its own sense, as `jointAngles` reads them, and a joint's
 * rotation is theirs composed as the engine's limits measure them (`anglesOf`, `rotationOfToRef`):
 * each angle is twice the atan2 of its axis's part of the rotation against the scalar part, a
 * locked axis's part zero. A child's turn from its reference pose is its
 * parent's times its joint's (`relativeRotationToRef`: rel = D_parent^-1 D_child), and a point on it
 * swings about its joint's centre.
 */

/** The joints from the root out to `segment`, root first. */
export function chainTo(built: ReadBody, segment: ReadSegment): ReadJoint[] {
  const byChild = new Map([...built.joints.values()].map((joint) => [joint.child, joint]));
  const chain: ReadJoint[] = [];
  for (let joint = byChild.get(segment); joint; joint = byChild.get(joint.parent)) chain.unshift(joint);
  return chain;
}

/**
 * The joints from `spec`'s root out to its segment `segment`, root first, as `chainTo` walks a
 * built body's: what a pose is solved in before the body is built.
 */
export function specChainTo(spec: BodySpec, segment: string): JointKinematics[] {
  const byChild = new Map(spec.joints.map((joint) => [joint.child, joint]));
  const chain: JointKinematics[] = [];
  for (let joint = byChild.get(segment); joint; joint = byChild.get(joint.parent)) chain.unshift(jointKinematics(joint));
  return chain;
}

/**
 * `pose` as a placement's angles by joint (`buildBody`): each joint a channel of `pose` names
 * (`channelName`), its freedoms at the pose's angles read within their ranges, a freedom it does
 * not name at zero. A body built so stands in the pose from its first step.
 */
export function poseAngles(spec: BodySpec, pose: Pose): Record<string, number[]> {
  const angles: Record<string, number[]> = {};
  for (const joint of spec.joints) {
    const kinematics = jointKinematics(joint);
    const named = joint.dofs.map((_, k) => pose[channelName(kinematics, k)]);
    if (named.every((angle) => angle === undefined)) continue;
    angles[joint.name] = joint.dofs.map((dof, k) => Math.min(dof.max.value, Math.max(dof.min.value, named[k] ?? 0)));
  }
  return angles;
}

const scratch = { a: new Quaternion(), b: new Quaternion(), d: new Quaternion(), v: new Vector3(), at: new Vector3() };

/** `joint`'s rotation at `angles` (each freedom's, its own sense), body frame: `jointAngles` undone. */
export function rotationAtToRef(joint: JointKinematics, angles: readonly number[], out: Quaternion): Quaternion {
  return rotationOfToRef(joint.axes, engineAngle(joint, angles, 0), engineAngle(joint, angles, 1), engineAngle(joint, angles, 2), out);
}

/** Freedom `k` of `joint` at `angles` in the engine's sense, a locked one at zero. */
function engineAngle(joint: JointKinematics, angles: readonly number[], k: number): number {
  return k < joint.dofs.length ? joint.dofs[k]!.sign * angles[k]! : 0;
}

/**
 * Where `point` (body frame, reference pose, on the chain's last segment) is in the root's frame
 * with the chain's joints at `angles` (by joint, in the chain's order).
 */
export function pointAtToRef(
  chain: readonly JointKinematics[], angles: readonly (readonly number[])[], point: Vec3, out: Vector3,
): Vector3 {
  const turn = scratch.d.copyFromFloats(0, 0, 0, 1);
  const first = chain[0]!.spec.centre.value;
  out.set(first[0], first[1], first[2]);
  chain.forEach((joint, j) => {
    turn.multiplyInPlace(rotationAtToRef(joint, angles[j]!, scratch.b));
    const centre = joint.spec.centre.value;
    const next = j + 1 < chain.length ? chain[j + 1]!.spec.centre.value : point;
    scratch.v.set(next[0] - centre[0], next[1] - centre[1], next[2] - centre[2]).applyRotationQuaternionToRef(turn, scratch.v);
    out.addInPlace(scratch.v);
  });
  return out;
}

/**
 * Where `point` (body frame, reference pose, on `segment`) stands now, in `root`'s frame, from the
 * poses' `position` and `rotation`: a segment's pose carries its reference pose by its turn since
 * then, rotation times rest^-1.
 */
export function pointNowToRef(segment: ReadSegment, root: ReadSegment, point: Vec3, out: Vector3): Vector3 {
  const origin = segment.frame.origin;
  Quaternion.InverseToRef(segment.rest, scratch.a);
  segment.pose.rotation.multiplyToRef(scratch.a, scratch.d);
  out.set(point[0] - origin[0], point[1] - origin[1], point[2] - origin[2])
    .applyRotationQuaternionToRef(scratch.d, out)
    .addInPlace(segment.pose.position);
  // Into the root's frame: its turn undone about its position.
  out.subtractInPlace(root.pose.position);
  root.rest.multiplyToRef(Quaternion.InverseToRef(root.pose.rotation, scratch.a), scratch.d);
  out.applyRotationQuaternionToRef(scratch.d, out);
  const rootOrigin = root.frame.origin;
  return out.addInPlaceFromFloats(rootOrigin[0], rootOrigin[1], rootOrigin[2]);
}

/** A frame in the world: a point `p` of it is at `position + rotation p`. */
export interface Frame {
  readonly position: Vector3;
  readonly rotation: Quaternion;
}

/**
 * The root's frame in the world, from `root`'s pose, into `out`: what `pointNowToRef` undoes, the
 * root's turn since its reference pose about its position.
 */
export function rootFrameToRef(root: ReadSegment, out: Frame): Frame {
  root.pose.rotation.multiplyToRef(Quaternion.InverseToRef(root.rest, scratch.a), out.rotation);
  const origin = root.frame.origin;
  scratch.v.set(origin[0], origin[1], origin[2]).applyRotationQuaternionToRef(out.rotation, scratch.v);
  out.position.copyFrom(root.pose.position).subtractInPlace(scratch.v);
  return out;
}

/** The world point `world` in `frame`: what is left of the frame's place, turned by its turn's conjugate. */
export function intoFrameToRef(frame: Frame, world: Vec3, out: Vector3): Vector3 {
  out.set(world[0], world[1], world[2]).subtractInPlace(frame.position);
  return out.applyRotationQuaternionToRef(Quaternion.InverseToRef(frame.rotation, scratch.a), out);
}
