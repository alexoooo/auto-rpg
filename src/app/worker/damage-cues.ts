import type { LandedBlow } from "../../combat/blows.ts";
import type { Mechanism } from "../../combat/rulebook.ts";
import type { BuiltBody, BuiltSegment } from "../../core/bodies/build/build-body.ts";
import { motionAtToRef, turnOfToRef } from "../../core/bodies/read-motion.ts";
import { carriedBy, type Substance } from "../../core/bodies/spec/body.ts";
import { Quaternion, Vector3 } from "../../core/math/vector.ts";
import type { Vec3 } from "../../core/quantity.ts";

/** Actual life lost at a contact, dated on the page's frame clock. */
export interface DamageCue {
  readonly fighter: string;
  readonly segment: string;
  readonly point: Vec3;
  readonly time: number;
  /** Life actually lost, HP, after the struck part's factor and remaining-life cap. */
  readonly damage: number;
  /** How it wounded. */
  readonly mechanism: Mechanism;
  /** What the wounded body is made of. */
  readonly substance: Substance;
  /** Straight out of the wounded surface, world, a unit vector. */
  readonly out: Vec3;
  /** The way the blow went, world: along the blade that stabbed, else as what struck was moving against the wounded surface. */
  readonly way: Vec3;
}

/** The way what `segment` of `built` holds points, world; null for one that holds nothing. */
function pointing(built: BuiltBody, segment: BuiltSegment): Vector3 | null {
  const [carried] = carriedBy(built.spec, segment.spec.name);
  if (!carried) return null;
  const way = new Vector3(...carried.along.value);
  return way.applyRotationQuaternionToRef(turnOfToRef(segment, new Quaternion()), way);
}

/**
 * Read each new wound once, in the step it lands; `bodyOf` gives a fighter's body by its id, and `begins` is the world time at
 * frame time zero.
 */
export function damageCues(blows: () => readonly LandedBlow[], bodyOf: (fighter: string) => BuiltBody, begins = 0): () => DamageCue[] {
  const state = { read: 0 };
  const theirs = new Vector3();
  const spin = new Vector3();
  return () => {
    const landed = blows();
    const cues: DamageCue[] = [];
    state.read = Math.min(state.read, landed.length);
    for (; state.read < landed.length; state.read++) {
      const blow = landed[state.read]!;
      blow.sides.forEach((side, k) => {
        if (!side.wound || !(side.wound.life > 0)) return;
        const by = blow.sides[1 - k]!;
        const point = new Vector3(...blow.point);
        const out = new Vector3(...blow.normal).scaleInPlace(k === 0 ? 1 : -1);
        const body = bodyOf(side.fighter);
        const striker = bodyOf(by.fighter);
        const limb = striker.segments.get(by.segment)!;
        const motion = new Vector3();
        motionAtToRef(limb, point, motion, spin);
        motionAtToRef(body.segments.get(side.segment)!, point, theirs, spin);
        motion.subtractInPlace(theirs);
        // The step has already stopped the closing part of the motion, so that part is read from the blow.
        const closing = blow.kind === "impact" ? blow.closing : 0;
        motion.subtractInPlace(out.scale(Vector3.Dot(motion, out) + closing));
        const mechanism = side.mechanism ?? "blunt";
        const way = mechanism === "point" && by.item !== null ? pointing(striker, limb) ?? motion : motion;
        cues.push({
          fighter: side.fighter,
          segment: side.segment,
          point: blow.point,
          time: blow.time - begins,
          damage: side.wound.life,
          mechanism,
          substance: body.spec.substance,
          out: [out.x, out.y, out.z],
          way: [way.x, way.y, way.z],
        });
      });
    }
    return cues;
  };
}
