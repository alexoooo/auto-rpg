import type { Vec3 } from "../quantity.ts";
import { cos, sin } from "../math/real.ts";
import { segmentDistanceSquared } from "../math/segment.ts";
import type { SolidSense } from "./object-senses.ts";
import { add, dot, scale, sub } from "./spec/vec.ts";

/**
 * A foot's sweep against a body's colliders: exact against round colliders, against conservative
 * bounds for polyhedral ones, admitting a sweep that separates outward.
 */
export type FootClearance = (from: Vec3, to: Vec3, radius: number) => boolean;

/** An upright or turned box, as a sensed solid gives one. */
export type SolidBox = Extract<SolidSense, { readonly kind: "box" }>;

/** A collider as points in the world and the radius it is swept with around them, with the segment it is of. */
export interface WorldShape {
  readonly name: string;
  readonly points: readonly Vec3[];
  readonly radius: number;
}

/** **A body's colliders in the world**, each with its bounds (`boundsOf`): plain data. */
export interface Colliders {
  readonly shapes: readonly WorldShape[];
  readonly bounds: readonly SolidBox[];
}

/** A body's colliders read once, and a foot's sweep against them. */
export interface SensedObstacle {
  readonly colliders: Colliders;
  readonly clear: FootClearance;
}

/** The box about `shape` along the world's axes. */
export function boundsOf(shape: WorldShape): SolidBox {
  const low = [Infinity, Infinity, Infinity];
  const high = [-Infinity, -Infinity, -Infinity];
  for (const at of shape.points) for (let k = 0; k < 3; k++) {
    low[k] = Math.min(low[k]!, at[k]! - shape.radius);
    high[k] = Math.max(high[k]!, at[k]! + shape.radius);
  }
  return {
    name: shape.name,
    kind: "box",
    centre: [(low[0]! + high[0]!) / 2, (low[1]! + high[1]!) / 2, (low[2]! + high[2]!) / 2],
    size: [high[0]! - low[0]!, high[1]! - low[1]!, high[2]! - low[2]!],
  };
}

/**
 * A sweep from (`fx`, `fy`, `fz`) to (`tx`, `ty`, `tz`) in `solid`'s frame, written into `out`:
 * the sweep's start at 0-2, its end at 3-5, and the solid's lowest corner at 6-8 and highest at
 * 9-11. A box's frame is its own, turned and centred; a hull's is the world's, about its points'
 * bounds.
 */
export const SWEEP = 12;

/** Each turned box's turn as its cosine and sine, found once (`turnOf`): a sensed solid is frozen. */
const TURNS = new WeakMap<SolidSense, readonly [number, number]>();
/** An unturned box's cosine and sine, `cos(0)` and `sin(0)`. */
const UNTURNED = Object.freeze([1, 0] as const);

/** The cosine and sine of `solid`'s turn about up. */
export function turnOf(solid: SolidBox): readonly [number, number] {
  const turn = solid.turn ?? 0;
  if (Object.is(turn, 0)) return UNTURNED;
  let found = TURNS.get(solid);
  if (!found) TURNS.set(solid, found = Object.freeze([cos(turn), sin(turn)] as const));
  return found;
}

function sweepBounds(
  out: Float64Array,
  solid: SolidSense,
  fx: number,
  fy: number,
  fz: number,
  tx: number,
  ty: number,
  tz: number,
): Float64Array {
  switch (solid.kind) {
    case "box": {
      const turn = turnOf(solid);
      const c = turn[0];
      const s = turn[1];
      const cx = solid.centre[0];
      const cy = solid.centre[1];
      const cz = solid.centre[2];
      let x = fx - cx;
      let z = fz - cz;
      out[0] = c * x - s * z;
      out[1] = fy - cy;
      out[2] = s * x + c * z;
      x = tx - cx;
      z = tz - cz;
      out[3] = c * x - s * z;
      out[4] = ty - cy;
      out[5] = s * x + c * z;
      for (let k = 0; k < 3; k++) {
        out[6 + k] = -solid.size[k]! / 2;
        out[9 + k] = solid.size[k]! / 2;
      }
      break;
    }
    case "hull":
      out[0] = fx;
      out[1] = fy;
      out[2] = fz;
      out[3] = tx;
      out[4] = ty;
      out[5] = tz;
      for (let k = 0; k < 3; k++) {
        let low = Infinity;
        let high = -Infinity;
        for (let i = 0; i < solid.points.length; i++) {
          const p = solid.points[i]![k]!;
          low = Math.min(low, p);
          high = Math.max(high, p);
        }
        out[6 + k] = low;
        out[9 + k] = high;
      }
      break;
    default: {
      const never: never = solid;
      throw new Error(`unknown sensed solid ${never}`);
    }
  }
  return out;
}

/**
 * Whether a body of clearance `radius` at (`x`, `y`, `z`) is within `solid`'s clearance margin,
 * with `w` (`SWEEP` long) to work in.
 */
export function occupies(w: Float64Array, solid: SolidSense, x: number, y: number, z: number, radius: number): boolean {
  sweepBounds(w, solid, x, y, z, x, y, z);
  if (w[10]! <= w[1]! - radius || w[7]! >= w[1]! + radius) return false;
  return !(w[0]! < w[6]! - radius || w[0]! > w[9]! + radius || w[2]! < w[8]! - radius || w[2]! > w[11]! + radius);
}

/**
 * Whether `solid` blocks a body of clearance `radius` sweeping from (`fx`, `fy`, `fz`) to
 * (`tx`, `ty`, `tz`), with `w` (`SWEEP` long) to work in.
 */
export function blocks(
  w: Float64Array,
  solid: SolidSense,
  fx: number,
  fy: number,
  fz: number,
  tx: number,
  ty: number,
  tz: number,
  radius: number,
): boolean {
  sweepBounds(w, solid, fx, fy, fz, tx, ty, tz);
  if (w[10]! <= Math.min(w[1]!, w[4]!) - radius || w[7]! >= Math.max(w[1]!, w[4]!) + radius) return false;
  let first = 0;
  let last = 1;
  let inside = true;
  let inset = Infinity;
  let escape = Infinity;
  for (let k = 0; k <= 2; k += 2) {
    const a = w[k]!;
    const lower = w[6 + k]! - radius;
    const upper = w[9 + k]! + radius;
    const d = w[3 + k]! - a;
    inside &&= a >= lower && a <= upper;
    // A body inside the clearance margin may reduce its nearest penetration without crossing the solid.
    inset = Math.min(inset, a - lower, upper - a);
    if (a !== (lower + upper) / 2 && (a - (lower + upper) / 2) * d >= 0) escape = Math.min(escape, a - lower, upper - a);
    if (d === 0) { if (a < lower || a > upper) {
      first = 1;
      last = 0;
    } }
    else {
      const u = (lower - a) / d;
      const v = (upper - a) / d;
      first = Math.max(first, Math.min(u, v));
      last = Math.min(last, Math.max(u, v));
    }
  }
  return first <= last && !(inside && escape <= inset);
}

/** How far beyond touching a box a sweep passes it by, m: more than the rounding of what is swept exactly. */
const PASS_SLACK = 1e-6;

/** Whether a sweep of `radius` from `from` to `to` stays off the box along some axis, so off what the box holds. */
function passes({ centre, size }: SolidBox, from: Vec3, to: Vec3, radius: number): boolean {
  for (let k = 0; k < 3; k++) {
    const half = size[k]! / 2 + radius + PASS_SLACK;
    if (Math.max(from[k]!, to[k]!) < centre[k]! - half || Math.min(from[k]!, to[k]!) > centre[k]! + half) return true;
  }
  return false;
}

/**
 * **The foot's sweep against `shapes`**, one whose box it stays off passed by (`passes`), a polyhedral one swept against its
 * bounds in `bounds` (`boundsOf`, found once) as `blocks` sweeps one solid, in a work array made once.
 */
export function footClearanceOf({ shapes, bounds }: Colliders): FootClearance {
  const work = new Float64Array(SWEEP);
  return (from: Vec3, to: Vec3, radius: number): boolean => shapes.every((shape, i) => {
    const box = bounds[i]!;
    if (passes(box, from, to, radius)) return true;
    if (!shape.radius) {
      if (from.every((v, k) => v === to[k])) return [0, 1, 2].some(k => Math.abs(from[k]! - box.centre[k]!) >= box.size[k]! / 2 + radius);
      if (!(radius >= 0) || !Number.isFinite(radius)) throw new Error("invalid body clearance radius");
      return !blocks(work, box, from[0], from[1], from[2], to[0], to[1], to[2], radius);
    }
    const a = shape.points[0]!;
    const b = shape.points[shape.points.length - 1]!;
    const r = radius + shape.radius;
    const near = segmentDistanceSquared(from, to, a, b);
    if (near > r * r) return true;
    const before = segmentDistanceSquared(from, from, a, b);
    const after = segmentDistanceSquared(to, to, a, b);
    const axis = sub(b, a);
    const squared = dot(axis, axis);
    const nearest = add(a, scale(axis, squared ? Math.max(0, Math.min(1, dot(sub(from, a), axis) / squared)) : 0));
    return before <= r * r && after > before && dot(sub(from, nearest), sub(to, from)) >= 0;
  });
}
