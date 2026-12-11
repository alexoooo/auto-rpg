import type { Refused } from "../../core/refusal.ts";
import { SEGMENT_DENSITY, type DensitySegment } from "../../core/bodies/human/tables/densities.ts";
import type { BodySpec, WoundSpec } from "../../core/bodies/spec/body.ts";
import { woundGroups } from "../../combat/pool.ts";
import { ballMoment, ballRadius } from "../../core/bodies/spec/geometry.ts";
import { derive, si, type Vec3 } from "../../core/quantity.ts";
import { segmentOf } from "../../core/bodies/spec/body.ts";

const densityOf = (part: string) => {
  const kind = part.split(".")[0]!;
  return Object.hasOwn(SEGMENT_DENSITY, kind) ? SEGMENT_DENSITY[kind as DensitySegment] : null;
};

/** The dummy's one part in the group the attacker's `part` is in (`woundGroups`): vital, the trunk, or a limb of the one part. */
function groupAs(attacker: BodySpec, part: string): Omit<WoundSpec, "hp"> {
  const group = woundGroups(attacker).get(part)!;
  switch (group.kind) {
    case "vital": return { vital: [part], whole: group.whole ? [part] : [], limbs: [] };
    case "trunk": return { vital: [], whole: [], limbs: [] };
    case "limb": return { vital: [], whole: [], limbs: [{ ...group.limb, segments: [part] }] };
    default: {
      const never: never = group;
      throw new Error(`no group ${JSON.stringify(never)}`);
    }
  }
}

/** Parts whose radius or sourced density can construct a dummy, in anatomical order. */
export const dummyParts = (spec: BodySpec): readonly string[] => spec.down.kind === "low" ? [] : spec.segments
  .filter(part => part.shape.kind === "sphere" || part.shape.kind === "capsule" || densityOf(part.name) !== null)
  .map(part => part.name);

/** An available target part, or the body's default high part when a linked part is unavailable. */
export const dummyPart = (spec: BodySpec, requested?: string | null): string =>
  requested && dummyParts(spec).includes(requested) ? requested : spec.marks.high;

/**
 * A ball of the attacker's named part, its radius or the radius holding its mass at its sourced
 * density. Its middle and leg membership follow the source anatomy; its high point and base are
 * the ball itself. The body's frame origin is its centre.
 */
export function dummySpec(attacker: BodySpec, part: string = attacker.marks.high): BodySpec | Refused {
  if (attacker.down.kind === "low") return { refused: `a dummy is down by its attacker's fall bar, and ${attacker.model} has none` };
  const made = segmentOf(attacker, part);
  if (!made) return { refused: `${attacker.model} has no ${part} a ball is made of` };
  const mass = derive("kg", `the attacker's ${part}'s mass`, [made.mass], m => m);
  const density = densityOf(part);
  if (made.shape.kind !== "capsule" && made.shape.kind !== "sphere" && !density)
    return { refused: `${attacker.model}'s ${part} has no radius and no density a ball is made by` };
  const radius = made.shape.kind === "capsule" || made.shape.kind === "sphere"
    ? derive("m", `the attacker's ${part}'s ${made.shape.kind}'s radius`, [made.shape.radius], r => r)
    : derive("m", `the ball that holds the attacker's ${part}'s mass at its density`, [made.mass, si(density!)],
      (m, rho) => ballRadius(m / rho));
  const centre = derive("m", "the ball's centre, its frame's origin", [], (): Vec3 => [0, 0, 0]);
  return {
    model: `${attacker.model}.dummy`, substance: attacker.substance, mass,
    stature: derive("m", "the ball's height, twice its radius", [radius], r => 2 * r),
    segments: [{
      name: part, proximal: centre, mass, centreOfMass: centre,
      distal: derive("m", "the ball's top, its radius over its centre", [radius], (r): Vec3 => [0, r, 0]),
      inertia: derive("kg m2", "a solid ball's moment about each axis", [mass, radius],
        (m, r): Vec3 => [ballMoment(m, r), ballMoment(m, r), ballMoment(m, r)]),
      shape: { kind: "sphere", centre, radius },
      surface: { stiffness: derive("N/m", `the attacker's ${part}'s surface`, [made.surface.stiffness], k => k) },
    }],
    joints: [],
    wounds: { hp: derive("HP", "the attacker's hit points", [attacker.wounds.hp], hp => hp), ...groupAs(attacker, part) },
    attributes: { steadiness: derive("%", "the attacker's steadiness", [attacker.attributes.steadiness], percent => percent),
      haste: derive("%", "the attacker's haste", [attacker.attributes.haste], percent => percent),
      reaction: derive("s", "the attacker's reaction time", [attacker.attributes.reaction], seconds => seconds) },
    down: { kind: "asked", fallen: derive("m", "the attacker's fall bar", [attacker.down.fallen], fallen => fallen) },
    marks: { high: part, middle: attacker.marks.middle.includes(part) ? [part] : [], base: part,
      legs: attacker.marks.legs.includes(part) ? [part] : [], guards: [] },
  };
}
