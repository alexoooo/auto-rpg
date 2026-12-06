import { aimOn } from "../framework/aim-on.ts";
import type { Vec3 } from "../../core/quantity.ts";
import { deepFreeze } from "../../core/state.ts";
import type { AimPart } from "../framework/aim-part.ts";
import { number, optionalChoice } from "../../parts/fields.ts";
import { anyBody } from "../../parts/parts.ts";
import { Vector3 } from "../../core/math/vector.ts";
import { frameOf, localPoint, type SegmentSpec } from "../../core/bodies/spec/body.ts";
import { shapeBounds } from "../../core/bodies/spec/shape-bounds.ts";
import { dot, sub } from "../../core/bodies/spec/vec.ts";
/**
 * **The centre aim**'s config: the centre of the region's nearest segment, led by `lead` s of its
 * motion; or, with `point` "clear", the centre of that segment's own surface clear of the harder
 * places on it (`clearCentre`: a head's face, not its skull), its centre where it states none.
 */
interface CentreConfig { readonly kind: "centre"; readonly lead: number; readonly point?: "clear" }
const validLead = (lead: number) => Number.isFinite(lead) && lead >= 0;
/** Samples a side of a segment's bounds is cut into to find its clear centre (`clearCentre`). */
const SAMPLES = 16;
const CLEAR = new WeakMap<SegmentSpec, Vec3 | null>();
/**
 * **The centre of `segment`'s shape clear of its places** (`SegmentSpec.places`), in its frame's
 * coordinates (`localPoint`): the mean of the points of its shape, sampled on a grid over its
 * bounds, that lie in none of its places. Null where it states no places, a hull (whose inside is
 * not tested), or no point clear: its centre is aimed at instead. Made once a segment.
 */
export function clearCentre(segment: SegmentSpec): Vec3 | null {
  if (CLEAR.has(segment)) return CLEAR.get(segment)!;
  const shape = segment.shape, places = segment.places ?? [], frame = frameOf(segment);
  let found: Vec3 | null = null;
  if (places.length && shape.kind !== "hull") {
    const inside = (p: Vec3): boolean => {
      switch (shape.kind) {
        case "sphere": { const d = sub(p, shape.centre.value); return dot(d, d) <= shape.radius.value * shape.radius.value; }
        case "box": { const d = sub(p, shape.centre.value), half = shape.size.value;
          return Math.abs(dot(d, frame.x)) <= half[0] / 2 && Math.abs(dot(d, frame.y)) <= half[1] / 2 && Math.abs(dot(d, frame.z)) <= half[2] / 2; }
        case "capsule": { const a = shape.from.value, ab = sub(shape.to.value, a), ap = sub(p, a), t = Math.max(0, Math.min(1, dot(ap, ab) / (dot(ab, ab) || 1)));
          const d: Vec3 = [ap[0] - ab[0] * t, ap[1] - ab[1] * t, ap[2] - ab[2] * t]; return dot(d, d) <= shape.radius.value * shape.radius.value; }
      }
    };
    const placed = (p: Vec3): boolean => places.some((place) => place.within.some((box) => (["x", "y", "z"] as const).every((axis, k) =>
      (box[axis]?.min === undefined || p[k]! >= box[axis].min.value) && (box[axis]?.max === undefined || p[k]! <= box[axis].max.value))));
    const { min, max } = shapeBounds(segment, shape), sum = [0, 0, 0];
    let n = 0;
    for (let i = 0; i < SAMPLES; i++) for (let j = 0; j < SAMPLES; j++) for (let k = 0; k < SAMPLES; k++) {
      const p: Vec3 = [min[0] + (max[0] - min[0]) * (i + .5) / SAMPLES, min[1] + (max[1] - min[1]) * (j + .5) / SAMPLES, min[2] + (max[2] - min[2]) * (k + .5) / SAMPLES];
      if (!inside(p) || placed(p)) continue;
      sum[0] += p[0]; sum[1] += p[1]; sum[2] += p[2]; n++;
    }
    if (n) found = Object.freeze(localPoint(frame, [sum[0]! / n, sum[1]! / n, sum[2]! / n])) as Vec3;
  }
  CLEAR.set(segment, found);
  return found;
}
export const CENTRE_AIM = deepFreeze<AimPart<CentreConfig>>({
  role: "aim", label: "Centre", unit: null, slots: [], defaults: { kind: "centre", lead: 0 }, keys: { kind: true, lead: true, point: true },
  fields: [number<CentreConfig, "lead">("lead", "Prediction", 0, 1, .005, "s"),
    optionalChoice<CentreConfig, "point">("point", "Point", "Its centre", () => [["clear", "Clear of its harder places"]])], fits: anyBody,
  faults: (config: CentreConfig) => [...validLead(config.lead) ? [] : ["invalid prediction"], ...config.point === undefined || config.point === "clear" ? [] : ["point: its centre or clear"]],
  make(_spec, config: CentreConfig) {
    if (!validLead(config.lead)) throw new Error("invalid aim prediction");
    const clear = config.point === "clear", offset = new Vector3();
    return aimOn((view, foe, names) => {
      let chosen: Vec3 | null = null, best = Infinity;
      for (const name of names) {
        const segment = foe.segments.get(name);
        if (!segment) continue;
        const local = clear ? foe.spec.segments.find((one) => one.name === name) : undefined, point = local && clearCentre(local);
        const centre = point ? offset.set(point[0], point[1], point[2]).applyRotationQuaternionToRef(segment.rotation, offset).addInPlace(segment.position) : segment.centre;
        const seconds = config.lead + Math.max(0, view.time - (foe.time ?? view.time));
        const at: Vec3 = [centre.x + segment.velocity.x * seconds, centre.y + segment.velocity.y * seconds, centre.z + segment.velocity.z * seconds];
        const dx = at[0] - view.stance.centre.x, dy = at[1] - view.stance.centre.y, dz = at[2] - view.stance.centre.z, squared = dx * dx + dy * dy + dz * dz;
        if (squared < best) { chosen = at; best = squared; }
      }
      return chosen ? { at: chosen } : null;
    });
  },
});
declare module "../config.ts" {
  interface AimConfigs { readonly "centre": CentreConfig }
}
