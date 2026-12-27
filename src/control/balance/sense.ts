/**
 * **Sense**, the first of balance's four pieces: the body and the feet's memory read into where the
 * centre of mass is and how it moves, which way the pelvis faces, where the support is, and which
 * soles the ground presses and at what height.
 */
import { atan2 } from "../../core/math/real.ts";
import { angularMomentumToRef, massCentreToRef, pointOfToRef, turnOfToRef } from "../../core/bodies/read-motion.ts";
import type { BearingEnd } from "../../core/bodies/spec/body.ts";
import { bearingContact, lowestCorner, readSupport, standingOn, type FootState } from "../support.ts";
import type { BalanceBody, Bears, ReadingRecord } from "./state.ts";

/** How far down the normal of what bears a sole is, as the cosine from up, for its meeting to land the swing: the floor, not a wall. */
const LANDED_NORMAL = 0.5;

/** What `contactsOf` is asked for when only the ground is wanted. */
const groundOnly: Bears = (other) => other === null;

/**
 * The body read into `reading`, and each foot's hip and ground into its memory: the support is the
 * middle of the soles of `bearing`, the feet the last command bore on, or of all where it asked for
 * no balance (`PlanState.bearing`).
 */
export function sense(body: BalanceBody, bearing: readonly BearingEnd[] | null, reading: ReadingRecord): void {
  const { feet, pelvis } = body;
  const { segments, mass } = body.parts();
  const { p, v, turn, target, whole } = body.scratch;
  massCentreToRef(segments, mass, reading.centre, p, reading.velocity);
  angularMomentumToRef(segments, reading.centre, reading.velocity, reading.momentum, p, v, turn, target);
  for (const foot of feet) {
    const hip = foot.chain[0]!;
    pointOfToRef(hip.parent, hip.spec.centre.value, foot.memory.hip).subtractInPlace(reading.centre);
  }
  // The reference pose faces +z: its forward, turned as the pelvis has turned since.
  p.set(0, 0, 1).applyRotationQuaternionToRef(turnOfToRef(pelvis, whole), p);
  reading.facing = atan2(p.x, p.z);
  readSupport(feet, bearing ? feet.filter((foot) => bearing.includes(foot.name)) : feet, reading.support);
  for (const foot of feet) {
    const end = reading.ends[foot.name]!;
    end.touching = soleOnGround(body, foot);
    end.load = soleLoad(body, foot);
    if (!end.touching) foot.memory.ground = foot.memory.floor;
    else if (standingOn(foot) === null) {
      foot.memory.ground = soleGroundHeight(body, foot);
      if (soleBorne(body, foot, groundOnly)) foot.memory.floor = foot.memory.ground;
    }
  }
}

/** The impulse up on `foot` of what bears it over the last physics step, N s (`FootReading.load`). */
function soleLoad(body: BalanceBody, foot: FootState): number {
  let impulse = 0;
  for (const part of foot.contactParts) {
    if (!part.chain.every(joint => joint.attached())) continue;
    for (const c of body.built.physics.contactsOf(part.segment.body, body.bears)) {
      if (bearingContact(c, LANDED_NORMAL)) impulse -= c.impulse * c.normal[1];
    }
  }
  return impulse;
}

/** Whether what bears a sole of `body` (`BalanceBody.bears`) pushed on `foot` in the last step, from below. */
export const soleOnGround = (body: BalanceBody, foot: FootState): boolean => soleBorne(body, foot, body.bears);

/** Whether something that `bears` pushed on `foot` in the last step, from below (`LANDED_NORMAL`). */
function soleBorne(body: BalanceBody, foot: FootState, bears: Bears): boolean {
  for (const part of foot.contactParts) if (part.chain.every(joint => joint.attached())
    && body.built.physics.contactsOf(part.segment.body, bears).some(c => bearingContact(c, LANDED_NORMAL))) return true;
  return false;
}

/** An articulated foot's bearing contact height; a rigid sole retains its geometric reading. */
function soleGroundHeight(body: BalanceBody, foot: FootState): number {
  if (foot.contactParts.length === 1) return lowestCorner(foot);
  let height = Infinity;
  for (const part of foot.contactParts) if (part.chain.every(joint => joint.attached()))
    for (const contact of body.built.physics.contactsOf(part.segment.body, body.bears))
      if (bearingContact(contact, LANDED_NORMAL)) height = Math.min(height, contact.point[1]);
  return height === Infinity ? lowestCorner(foot) : height;
}
