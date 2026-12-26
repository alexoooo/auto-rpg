import { Quaternion, Vector3 } from "../math/vector.ts";
import { attachment, type ReadBody, type ReadSegment } from "./read-body.ts";
import type { Vec3 } from "../quantity.ts";
import { atan2 } from "../math/real.ts";
import { remembered } from "../remembered.ts";
import { frameOf, type SegmentSpec } from "./spec/body.ts";

const scratch = { a: new Quaternion(), b: new Quaternion(), across: new Vector3() };

/** `segment`'s turn since its reference pose, rotation times rest^-1. */
export function turnOfToRef(segment: ReadSegment, out: Quaternion): Quaternion {
  Quaternion.InverseToRef(segment.rest, scratch.a);
  return segment.pose.rotation.multiplyToRef(scratch.a, out);
}

/**
 * The way `segment` faces about up since its reference pose, rad: its left-to-right axis, which
 * says it however far forward it is pitched, turned from x to (cos h, 0, -sin h).
 */
export const headingOf = (segment: ReadSegment): number => headingFrom(segment.rest, segment.pose.rotation);

/** The way a segment turned to `rotation` faces about up since its reference pose's turn `rest` (`headingOf`), rad. */
export function headingFrom(rest: Readonly<Pick<Quaternion, "x" | "y" | "z" | "w">>, rotation: Quaternion): number {
  Quaternion.InverseToRef(scratch.b.set(rest.x, rest.y, rest.z, rest.w), scratch.a);
  const across = scratch.across.set(1, 0, 0).applyRotationQuaternionToRef(rotation.multiplyToRef(scratch.a, scratch.b), scratch.across);
  return atan2(-across.z, across.x);
}

/** A segment's turn in the reference pose by its spec alone (`ReadSegment.rest`), for a body only sensed. */
export const restOf = remembered((segment: SegmentSpec): Readonly<Quaternion> => {
  const { x, y, z } = frameOf(segment);
  return Quaternion.RotationQuaternionFromAxis(new Vector3(...x), new Vector3(...y), new Vector3(...z));
});

/** `point` (body frame, reference pose, on `segment`) where it is now, world. */
export function pointOfToRef(segment: ReadSegment, point: Vec3, out: Vector3): Vector3 {
  const origin = segment.frame.origin;
  return out.set(point[0] - origin[0], point[1] - origin[1], point[2] - origin[2])
    .applyRotationQuaternionToRef(turnOfToRef(segment, scratch.b), out).addInPlace(segment.pose.position);
}

/** `point` (world, on `segment`) where it is in the body frame at the reference pose: `pointOfToRef` undone. */
export function referencePointToRef(segment: ReadSegment, point: Vec3, out: Vector3): Vector3 {
  const origin = segment.frame.origin;
  const back = Quaternion.InverseToRef(turnOfToRef(segment, scratch.b), scratch.b);
  return out.set(point[0], point[1], point[2]).subtractInPlace(segment.pose.position)
    .applyRotationQuaternionToRef(back, out).addInPlaceFromFloats(origin[0], origin[1], origin[2]);
}

export const centreOfToRef = (segment: ReadSegment, out: Vector3): Vector3 => pointOfToRef(segment, segment.rigid.centre, out);

/** The mass of `parts`, kg: their rigid bodies' masses summed in order. */
export const massOf = (parts: readonly ReadSegment[]): number => parts.reduce((sum, part) => sum + part.rigid.mass, 0);

/** A body's parts on it (`attachment`), in its segments' order, and their mass, kg (`massOf`). */
export interface Parts {
  readonly segments: readonly ReadSegment[];
  readonly mass: number;
}

/**
 * **The parts on `body` now** (`Parts`), as a reading made once a reader: each call reads its
 * joints, and finds the parts again only where one has been released or restored since the last;
 * a whole body's parts are all its segments, its mass theirs.
 */
export function partsOn(body: Pick<ReadBody, "segments" | "joints">): () => Parts {
  const on = attachment(body);
  const all = [...body.segments.values()];
  const joints = [...body.joints.values()];
  const attached = new Uint8Array(joints.length).fill(1);
  let parts: Parts = { segments: all, mass: massOf(all) };
  return () => {
    let moved = false;
    for (let j = 0; j < joints.length; j++) {
      const now = joints[j]!.attached() ? 1 : 0;
      if (now !== attached[j]) {
        attached[j] = now;
        moved = true;
      }
    }
    if (moved) {
      const segments = all.filter(on);
      parts = { segments, mass: massOf(segments) };
    }
    return parts;
  };
}

/**
 * The centre of mass of `parts`, whose masses sum to `mass` (`massOf`), into `centre`, and its
 * velocity into `velocity` when asked (a body's linear velocity is its centre of mass's); `work`
 * carries nothing between calls.
 */
export function massCentreToRef(parts: readonly ReadSegment[], mass: number, centre: Vector3, work: Vector3, velocity?: Vector3): void {
  centre.setAll(0);
  velocity?.setAll(0);
  for (const part of parts) {
    centre.addInPlace(centreOfToRef(part, work).scaleInPlace(part.rigid.mass));
    if (velocity) velocity.addInPlace(part.body.linearVelocityToRef(work).scaleInPlace(part.rigid.mass));
  }
  centre.scaleInPlace(1 / mass);
  velocity?.scaleInPlace(1 / mass);
}

/**
 * The angular momentum of `parts` about their centre of mass `centre`, moving at `velocity`
 * (`massCentreToRef`), kg m^2/s, into `out`: each part's mass at its own centre's offset from
 * `centre` and motion relative to `velocity`, and its inertia about its own centre, as it is turned
 * now (`Rigid.tensor`, in the segment frame), times its spin. `offset`, `motion`, `local` and
 * `turn` carry nothing between calls.
 */
export function angularMomentumToRef(parts: readonly ReadSegment[], centre: Vector3, velocity: Vector3, out: Vector3,
  offset: Vector3, motion: Vector3, local: Vector3, turn: Quaternion): void {
  out.setAll(0);
  for (const part of parts) {
    const { mass, tensor: T } = part.rigid;
    const rotation = part.pose.rotation;
    centreOfToRef(part, offset).subtractInPlace(centre);
    part.body.linearVelocityToRef(motion).subtractInPlace(velocity).scaleInPlace(mass);
    out.addInPlace(Vector3.CrossToRef(offset, motion, local));
    // I w: the spin on the segment's own axes, the tensor's product with it there, back to the world.
    part.body.angularVelocityToRef(motion);
    Quaternion.InverseToRef(rotation, turn);
    motion.applyRotationQuaternionToRef(turn, local);
    const { x, y, z } = local;
    local.set(T[0] * x + T[3] * y + T[4] * z, T[3] * x + T[1] * y + T[5] * z, T[4] * x + T[5] * y + T[2] * z);
    out.addInPlace(local.applyRotationQuaternionToRef(rotation, motion));
  }
}

/** `segment`'s point `at` (world): its velocity into `linear`, and the segment's spin into `angular`. */
export function motionAtToRef(segment: ReadSegment, at: Vector3, linear: Vector3, angular: Vector3): void {
  const body = segment.body;
  const c = centreOfToRef(segment, motionWork.centre);
  body.linearVelocityToRef(linear);
  body.angularVelocityToRef(angular);
  linear.addInPlace(Vector3.CrossToRef(angular, at.subtractToRef(c, motionWork.offset), motionWork.turning));
}

/** `motionAtToRef`'s work, made once: it keeps nothing between calls. */
const motionWork = { centre: new Vector3(), offset: new Vector3(), turning: new Vector3() };
