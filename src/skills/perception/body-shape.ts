import type { BodySense } from "../../core/bodies/senses.ts";
import { hypot } from "../../core/math/real.ts";

/**
 * **How a sensed body stands and moves toward a point over the ground, for a body of any build**
 * (`bodyShape`): read from its centre and its segments as seen and its stature, never from its
 * feet, its posture's names or what it strikes with, so a body with paws, a tail or a trunk reads
 * as the man does.
 */
export interface BodyShape {
  /** Its centre's height over its lowest segment's centre, in statures. */
  readonly lift: number;
  /** How upright its base stands: the cosine of its base's up against the world's; 1 with no base sensed. */
  readonly tilt: number;
  /** How far its segments' centres spread over the ground along the line from its centre to the point, and across it, in statures. */
  readonly along: number;
  readonly across: number;
  /** The fastest any of its segments comes toward the point over the ground, m/s, 0 at least; how far that segment is from it, m. */
  readonly closing: number;
  readonly reach: number;
}

/** **How `body` stands and moves toward the ground point (`x`, `z`)** (`BodyShape`). */
export function bodyShape(body: BodySense, x: number, z: number): BodyShape {
  const stature = body.spec.stature.value;
  const apart = hypot(x - body.centre.x, z - body.centre.z);
  const ux = apart > 0 ? (x - body.centre.x) / apart : 1;
  const uz = apart > 0 ? (z - body.centre.z) / apart : 0;
  let lowest = body.centre.y;
  let alongLeast = 0;
  let alongMost = 0;
  let acrossLeast = 0;
  let acrossMost = 0;
  let closing = 0;
  let reach = apart;
  for (const segment of body.segments.values()) {
    const { centre, velocity } = segment;
    const dx = centre.x - body.centre.x;
    const dz = centre.z - body.centre.z;
    lowest = Math.min(lowest, centre.y);
    alongLeast = Math.min(alongLeast, dx * ux + dz * uz);
    alongMost = Math.max(alongMost, dx * ux + dz * uz);
    acrossLeast = Math.min(acrossLeast, dz * ux - dx * uz);
    acrossMost = Math.max(acrossMost, dz * ux - dx * uz);
    const far = hypot(x - centre.x, z - centre.z);
    const toward = far > 0 ? (velocity.x * (x - centre.x) + velocity.z * (z - centre.z)) / far : 0;
    if (toward > closing) {
      closing = toward;
      reach = far;
    }
  }
  const base = body.segments.get(body.spec.marks.base)?.rotation;
  return {
    lift: (body.centre.y - lowest) / stature,
    tilt: base ? 1 - 2 * (base.x * base.x + base.z * base.z) : 1,
    along: (alongMost - alongLeast) / stature,
    across: (acrossMost - acrossLeast) / stature,
    closing,
    reach,
  };
}
