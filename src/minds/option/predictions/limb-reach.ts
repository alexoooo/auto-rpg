import { segmentOf, type BodySpec } from "../../../core/bodies/spec/body.ts";
import type { Vec3 } from "../../../core/quantity.ts";
import { distance } from "../../../core/bodies/spec/vec.ts";
import { rigidPoints } from "../../../core/bodies/build/rigid.ts";
import { effectorAim } from "../../../control/effectors.ts";
import { defaultStrikeLimbs } from "../../../skills/perception/default-strike-limbs.ts";

/** Each spec's reach by limb, found once: a spec is immutable. */
const REACHES = new WeakMap<BodySpec, Map<string, number>>();

/**
 * **How far `limb` of `spec` reaches**, m across the ground ahead of its centre of mass, as its spec
 * builds it: the joint its effector's chain leaves its base by (`EffectorSpec.base`), and the chain
 * from there out to the point it strikes with (`effectorAim`: what it holds, else its own) laid
 * straight ahead; 0 for a limb that is no effector.
 */
export function limbReach(spec: BodySpec, limb: string): number {
  let reaches = REACHES.get(spec);
  if (!reaches) REACHES.set(spec, reaches = new Map());
  const known = reaches.get(limb);
  if (known !== undefined) return known;
  const effector = spec.effectors?.find((e) => e.segment === limb);
  const segment = segmentOf(spec, limb);
  let reach = 0;
  if (effector && segment) {
    const joints: Vec3[] = [];
    for (let at = effector.segment; at !== effector.base;) {
      const joint = spec.joints.find((one) => one.child === at);
      if (!joint) break;
      joints.unshift(joint.centre.value);
      at = joint.parent;
    }
    const point = rigidPoints(spec, segment).get(effectorAim(spec, limb))?.value;
    if (point && joints.length) {
      let length = distance(joints[joints.length - 1]!, point);
      let mass = 0;
      let ahead = 0;
      for (let i = 1; i < joints.length; i++) length += distance(joints[i - 1]!, joints[i]!);
      for (const one of spec.segments) {
        mass += one.mass.value;
        ahead += one.mass.value * one.centreOfMass.value[2];
      }
      reach = Math.max(0, joints[0]![2] - ahead / mass + length);
    }
  }
  reaches.set(limb, reach);
  return reach;
}

/** The farthest a limb a body of `spec` strikes with (`defaultStrikeLimbs`) reaches from its centre, m. */
export const strikeReach = (spec: BodySpec): number => Math.max(0, ...defaultStrikeLimbs(spec).map((limb) => limbReach(spec, limb)));
