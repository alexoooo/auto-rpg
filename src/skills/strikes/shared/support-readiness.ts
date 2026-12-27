import { Vector3 } from "../../../core/math/vector.ts";
import { footStatesOf, groundContact, readSupport, withinSupport } from "../../../control/support.ts";
import type { ReadBody, ReadContact } from "../../../core/bodies/read-body.ts";

/**
 * A strike's support gates, independent of anatomy: a contact bears as ground where its normal's
 * upward share is at least `normal`; a sole is flat where its corners' heights differ by at most
 * `footGap`, m; the base is quiet where the centre moves at most `slow`, m/s.
 */
const STRIKE_SUPPORT = Object.freeze({ normal: .9, footGap: .015, slow: .35, hold: .05 });

/**
 * What the support readiness last read: each foot's load and whether its sole is flat, whether the
 * centre stands over the support, its speed, whether another part bears on the ground the feet bear
 * on (an arm that leans on a tomb beside him holds nothing up), and how long the base has been quiet, s.
 */
interface SupportReading {
  loads: { left: number; right: number };
  flat: { left: boolean; right: boolean };
  centred: boolean;
  speed: number;
  otherSupport: boolean;
  quiet: number;
}

/** A support readiness: its last readings, and the read that updates them each step. */
interface SupportReadiness {
  readonly state: SupportReading;
  read(centre: Vector3, velocity: Vector3, dt: number): void;
}

/** Trusted physical adapter; its detached readings are shared by strike preparation and transfer. */
export function supportReadiness(built: ReadBody): SupportReadiness {
  const feet = footStatesOf(built);
  const middle = new Vector3();
  const state: SupportReading = {
    loads: { left: 0, right: 0 },
    flat: { left: false, right: false },
    centred: false,
    speed: 0,
    otherSupport: false,
    quiet: 0,
  };
  const soles = new Set(feet.map(f => f.segment.body));
  // The fixed colliders the feet bear on: the ground.
  const ground = new Set<number>();
  return { state, read(centre: Vector3, velocity: Vector3, dt: number) {
    readSupport(feet, feet, middle);
    ground.clear();
    for (const foot of feet) {
      state.loads[foot.side] = 0;
      for (const c of built.physics.contactsOf(foot.segment.body)) if (groundContact(c, STRIKE_SUPPORT.normal)) {
        state.loads[foot.side] += -c.normal[1] * c.impulse;
        ground.add(c.fixed!);
      }
      state.flat[foot.side] = Math.max(...foot.corners.map(c => c.y)) - Math.min(...foot.corners.map(c => c.y)) <= STRIKE_SUPPORT.footGap;
    }
    const near = withinSupport(feet, centre.x, centre.z);
    state.centred = near[0] === centre.x && near[1] === centre.z;
    state.speed = velocity.length();
    state.otherSupport = false;
    const bears = (c: ReadContact): boolean => groundContact(c, STRIKE_SUPPORT.normal) && ground.has(c.fixed!);
    for (const part of built.segments.values()) if (!soles.has(part.body)
      && built.physics.contactsOf(part.body).some(bears)) state.otherSupport = true;
    state.quiet = plantedSupport(state) ? state.quiet + dt : 0;
  } };
}

/** Both feet bear on the ground with the weight between them, however it moves and however the soles lie. */
export function betweenFeet(reading: SupportReading): boolean {
  return reading.loads.left > 0 && reading.loads.right > 0 && reading.centred && !reading.otherSupport;
}

/** Both feet carry a quiet upright striking base, with no substitute ground support. */
export function plantedSupport(reading: SupportReading): boolean {
  return bearingSupport(reading) && reading.speed <= STRIKE_SUPPORT.slow;
}

/** The committed stroke retains ground support while its centre of mass is allowed to accelerate. */
function bearingSupport(reading: SupportReading): boolean {
  return betweenFeet(reading) && reading.flat.left && reading.flat.right;
}
