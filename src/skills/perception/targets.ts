import { atan2, hypot } from "../../core/math/real.ts";
import type { Vec3 } from "../../core/quantity.ts";
import { nearSurface } from "./openings.ts";
import { regionSegments } from "../framework/action-aim.ts";
import type { Region } from "../framework/action.ts";
import type { BodySense, Senses } from "../../core/bodies/senses.ts";

/**
 * **The nearest body of another side** to `from`, across the ground, the first of equals in the
 * senses' order: `standing` takes only one still in the fight; `standing-first` takes one that is
 * out only when none stands.
 */
export function nearestFoe(
  senses: Senses,
  from: { readonly x: number; readonly z: number },
  rule: "standing" | "standing-first",
): BodySense | null {
  let foe: BodySense | null = null;
  let near = Infinity;
  for (const other of senses.others) {
    if (other.side === senses.side) continue;
    switch (rule) {
      case "standing":
        if (other.out) continue;
        break;
      case "standing-first": break;
      default: {
        const never: never = rule;
        throw new Error(`no foe rule ${JSON.stringify(never)}`);
      }
    }
    const d = hypot(other.centre.x - from.x, other.centre.z - from.z);
    if (foe === null || (foe.out && !other.out) || (foe.out === other.out && d < near)) {
      foe = other;
      near = d;
    }
  }
  return foe;
}

/** A point of a surface, and its squared distance from where it was sought. */
interface Surface {
  readonly at: Vec3;
  readonly squared: number;
  readonly foe: string;
  readonly part: string
}

/** **The nearest point of `foe`'s surface** to `from` that `accept` takes, of every segment, if nearer than `best`; `best` otherwise. */
function surfaceOn(
  foe: BodySense,
  from: Vec3,
  accept: (at: Vec3) => boolean,
  best: Surface | null = null,
  region?: Region,
): Surface | null {
  const within = region === undefined ? null : regionSegments(foe.spec, region);
  for (const segment of foe.spec.segments) {
    if (within !== null && !within.includes(segment.name)) continue;
    const at = nearSurface(foe, segment.name, from);
    if (!at || !accept(at)) continue;
    const dx = at[0] - from[0];
    const dy = at[1] - from[1];
    const dz = at[2] - from[2];
    const squared = dx * dx + dy * dy + dz * dz;
    if (squared < (best?.squared ?? Infinity)) best = { at, squared, foe: foe.id, part: segment.name };
  }
  return best;
}

/**
 * **The nearest point of a standing foe's surface** to `from` that `accept` takes, of every
 * segment of every one, with its squared distance; null where there is none.
 */
export function nearestSurface(senses: Senses, from: Vec3, accept: (at: Vec3) => boolean, id?: string, region?: Region): Surface | null {
  let best: Surface | null = null;
  for (const foe of senses.others) {
    if (!foe.out && foe.side !== senses.side && (id === undefined || foe.id === id)) best = surfaceOn(foe, from, accept, best, region);
  }
  return best;
}

/**
 * **The way a foe lies**: the heading of its long axis, from its base to its high mark
 * (`BodySpec.marks`), or its first middle one where its high one is cut off, rad about up.
 */
export function lyingAxis(foe: BodySense): number {
  const { high, middle } = foe.spec.marks;
  const h = (foe.segments.get(high) ?? foe.segments.get(middle[0]!))?.centre ?? foe.centre;
  const p = foe.segments.get(foe.spec.marks.base)?.centre ?? foe.centre;
  return atan2(h.x - p.x, h.z - p.z);
}
