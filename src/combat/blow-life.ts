import { carriedAt, segmentOf, type BodySpec } from "../core/bodies/spec/body.ts";
import { handSet } from "../core/hand-set.ts";
import { impactEnergy, joltEnergy } from "./impact.ts";
import { lifeFactor } from "./pool.ts";
import { joltDamage, sideDamage, type Rulebook } from "./rulebook.ts";
import { secondShare } from "./share.ts";

/** How fast a limb closes on what it strikes in a blow not under way to measure, m/s. */
export const BLOW_SPEED = handSet({
  name: "BLOW_SPEED", sort: "guess",
  says: "How fast a limb closes on what it strikes, m/s, in a blow that is not under way to measure.",
  value: 5,
});

/** Each spec's striking masses by limb, found once: a spec is immutable. */
const limbs = new WeakMap<BodySpec, Map<string, number>>();

/**
 * The mass `limb` of `spec` (an effector's segment, `hand.left`, `foot.right`) strikes with, kg:
 * its chain's segments, from its effector's base out, and what they hold; 0 for no effector.
 */
function strikingMass(spec: BodySpec, limb: string): number {
  let masses = limbs.get(spec);
  if (!masses) limbs.set(spec, masses = new Map());
  const known = masses.get(limb);
  if (known !== undefined) return known;
  const effector = spec.effectors?.find((e) => e.segment === limb);
  let total = 0;
  if (effector) for (let at: string | undefined = effector.segment; at !== undefined && at !== effector.base;
    at = spec.joints.find((joint) => joint.child === at)?.parent) {
    const name = at;
    total += segmentOf(spec, name)?.mass.value ?? 0;
    for (const item of spec.held ?? []) if (item.segment === name) total += item.item.mass.value;
  }
  masses.set(limb, total);
  return total;
}

/** The mass of `spec`'s segment `at`, kg; the body's with no such segment. */
const segmentMass = (spec: BodySpec, at: string): number => segmentOf(spec, at)?.mass.value ?? spec.mass.value;

/**
 * The energy of a blow of `limb` of `striker` on `struck`'s segment `at`, J: as the rules price an
 * impact (`impactEnergy`), closing at `closing` m/s.
 */
function blowEnergy(striker: BodySpec, limb: string, struck: BodySpec, at: string, closing: number): number {
  const mass = strikingMass(striker, limb);
  return mass > 0 ? impactEnergy(mass, segmentMass(struck, at), closing) : 0;
}

/** How stiff the face `limb` of `spec` strikes with is, N/m: the limb's own, or null for an item it holds, which is rigid. */
function strikingStiffness(spec: BodySpec, limb: string): number | null {
  return carriedAt(spec, limb) ? null : segmentOf(spec, limb)?.surface.stiffness.value ?? null;
}

/**
 * **The life a blow of `limb` of `striker` takes from `struck`'s segment `at`** (`limb` an
 * effector's segment, `hand.left` or `foot.right`; `at` its head, its `marks.high`, unless named),
 * by `rules`: its energy closing at `closing` m/s into that segment (`blowEnergy`), the segment's
 * share of it by the two faces' stiffness (`energyShares`, `secondShare`), priced blunt as the rules price a
 * side's damage (`sideDamage`) with, on a part that holds a brain, its jolt (`joltDamage`), at the
 * segment's cost in life (`lifeFactor`), over the struck body's full life. An edge or a point is
 * priced as its blunt impact, the limb's own model. A search asks it at every state a strike is
 * priced by hand, so it takes its arguments by place.
 */
export function blowLife(
  rules: Rulebook,
  striker: BodySpec,
  limb: string,
  struck: BodySpec,
  closing: number,
  at = struck.marks.high,
): number {
  const face = segmentOf(struck, at)?.surface?.stiffness.value ?? null;
  const share = secondShare(strikingStiffness(striker, limb), face);
  const jolt = struck.wounds.brain?.includes(at)
    ? joltEnergy(strikingMass(striker, limb), segmentMass(struck, at), closing, segmentMass(struck, at))
    : 0;
  return (sideDamage(rules, "blunt", blowEnergy(striker, limb, struck, at, closing), share, 0) + joltDamage(rules, jolt))
    * lifeFactor(rules, struck, at) / struck.wounds.hp.value;
}
