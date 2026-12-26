import type { Clearance } from "../../../framework/navigation.ts";
import { cos, hypot, sin } from "../../../../core/math/real.ts";
import type { Vec3 } from "../../../../core/quantity.ts";
import type { SolidSense } from "../../../../core/bodies/object-senses.ts";
import type { BodyView } from "../../../../control/body.ts";
import { segmentOf, type BodySpec } from "../../../../core/bodies/spec/body.ts";
import { bodyClearance } from "./sensed-bounds.ts";
import type { Intent } from "../../../framework/intent.ts";
import { directMovement } from "../../../framework/movement.ts";


/**
 * How far a body keeps its centre beyond its sensed clearance (`bodyClearance`), and how far ahead
 * a walk is kept clear, m: the stock navigators'.
 */
const KEEP_CLEAR = Object.freeze({ margin: .08, ahead: .5 });

/** Any solid above the supporting floor can obstruct the feet, even when it is below the trunk. */
function obstructs(solid: SolidSense, height: number, floor: number): boolean {
  switch (solid.kind) {
    case "box": return solid.centre[1] + solid.size[1] / 2 > floor + .02 && solid.centre[1] - solid.size[1] / 2 < 2 * height - floor;
    case "hull": {
      let low = Infinity;
      let high = -Infinity;
      for (const point of solid.points) {
        low = Math.min(low, point[1]);
        high = Math.max(high, point[1]);
      }
      return high > floor + .02 && low < 2 * height - floor;
    }
    default: {
      const never: never = solid;
      throw new Error(`unknown sensed solid ${never}`);
    }
  }
}

/** A solid's footprint: the solid at `height`, 2 m tall where it is a box. */
function footprint(solid: SolidSense, height: number): SolidSense {
  switch (solid.kind) {
    case "box": return { ...solid, centre: [solid.centre[0], height, solid.centre[2]], size: [solid.size[0], 2, solid.size[2]] };
    case "hull": return { ...solid, points: solid.points.map(p => [p[0], height, p[2]] as Vec3) };
    default: {
      const never: never = solid;
      throw new Error(`unknown sensed solid ${never}`);
    }
  }
}

export function footprints(solids: readonly SolidSense[], height: number, floor = 0): readonly SolidSense[] {
  const result: SolidSense[] = [];
  for (const solid of solids) if (obstructs(solid, height, floor)) result.push(footprint(solid, height));
  return result;
}

/** No solid sensed. */
export const NO_SOLIDS: readonly SolidSense[] = Object.freeze([]);

/**
 * `footprints` in objects made once for each solid of the array sensed and moved to each call's
 * height in place: what it gives is read before the next call, and nothing keeps it.
 */
export function footprinter() {
  let source: readonly SolidSense[] | null = null;
  let made: readonly SolidSense[] = [];
  const result: SolidSense[] = [];
  return (solids: readonly SolidSense[], height: number, floor = 0): readonly SolidSense[] => {
    if (solids !== source) {
      source = solids;
      made = solids.map(solid => footprint(solid, height));
    }
    result.length = 0;
    for (let i = 0; i < solids.length; i++) {
      if (!obstructs(solids[i]!, height, floor)) continue;
      const print = made[i]!;
      switch (print.kind) {
        case "box":
          (print.centre as [number, number, number])[1] = height;
          break;
        case "hull":
          for (let k = 0; k < print.points.length; k++) (print.points[k] as [number, number, number])[1] = height;
          break;
        default: {
          const never: never = print;
          throw new Error(`unknown sensed solid ${never}`);
        }
      }
      result.push(print);
    }
    return result;
  };
}

/**
 * The stock navigators' clearance for a body of `spec` (`Clearance`): its centre
 * `KEEP_CLEAR.margin` m beyond its clearance, over the next `KEEP_CLEAR.ahead` m.
 */
export function stockClearance(spec: BodySpec): Clearance {
  const radius = bodyClearance(spec) + KEEP_CLEAR.margin;
  const printsOf = footprinter();
  const solidsOf = (view: BodyView) => printsOf(view.senses.solids ?? NO_SOLIDS, view.legs.centre.y, view.legs.support.y);
  return {
    keepClear: (view, heading, move) => clearMove(view.legs.centre, solidsOf(view), heading, move, radius, KEEP_CLEAR.ahead),
    exit: (view) => {
      const centre = view.legs.centre;
      return clearanceExit([centre.x, centre.y, centre.z], radius, solidsOf(view));
    },
    room: (view) => roomAmong(solidsOf(view), view.legs.centre.y, radius),
    feet: standingFeet(spec),
  };
}

/** Where each foot or paw of `spec`'s body bears about its centre, built square (`Clearance.feet`). */
const standingFeet = (spec: BodySpec): Clearance["feet"] => (spec.ends ?? []).flatMap((end) => {
  if (end.kind !== "foot" && end.kind !== "paw") return [];
  const [x, , z] = segmentOf(spec, end.segment)!.points![end.kind === "paw" ? end.point : "sole"]!.value;
  return [[x, z] as const];
});

/**
 * Whether a body of `spec` can bring its weight over a ground point: no solid sensed within its own clearance of it
 * (`bodyClearance`). Nearer a wall than that, its trunk meets the wall before its weight is over the foot.
 */
export function weightRoom(spec: BodySpec): (view: BodyView, x: number, z: number) => boolean {
  const radius = bodyClearance(spec);
  const printsOf = footprinter();
  return ({ senses, legs: { centre, support } }, x, z) =>
    roomAmong(printsOf(senses.solids ?? NO_SOLIDS, centre.y, support.y), centre.y, radius)(x, z);
}

/** Whether a ground point is out of the clearance `radius` of every one of `solids`, footprints at `height` (`Clearance.room`). */
export function roomAmong(solids: readonly SolidSense[], height: number, radius: number): (x: number, z: number) => boolean {
  const w = new Float64Array(SWEEP);
  return (x, z) => {
    for (let i = 0; i < solids.length; i++) if (occupies(w, solids[i]!, x, height, z, radius)) return false;
    return true;
  };
}

/** What a walk asks of the legs: a movement goal under a ceiling, and a facing. */
type Walk = Pick<Intent, "move" | "face" | "movement" | "pace" | "travelFacing">;

/**
 * **A walk kept out of what the body must keep clear of**: where the body stands in the clearance
 * of a solid or of a fallen body other than `exempt` (the body it means to be near), as `clearance`
 * finds it (`Clearance.exit`), the walk out of it, facing as `asked` faces, at `pace` where one is given; else `asked`.
 * A walk to a place or a range is `asked` as it is: the navigator's way there leads out of what it starts in.
 */
export function keepOut<A extends Walk>(view: BodyView, clearance: Clearance, asked: A, exempt: string | null, pace?: number): A {
  if (asked.movement && asked.movement.kind !== "direct") return asked;
  const out = clearance.exit(view, exempt);
  if (!out) return asked;
  const { movement: _, pace: __, travelFacing: ___, ...rest } = asked;
  const walk = hypot(out[0], out[1]) > 0
    ? { move: null, face: asked.face, movement: directMovement(out[0], out[1]), ...pace === undefined ? {} : { pace } }
    : { move: null, face: asked.face };
  return { ...rest, ...walk } as A;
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
function turnOf(solid: SolidSense & { readonly kind: "box" }): readonly [number, number] {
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
 * with `w` (`SWEEP` long) to work in: what `clearanceExit` finds an exit from.
 */
export function occupies(w: Float64Array, solid: SolidSense, x: number, y: number, z: number, radius: number): boolean {
  sweepBounds(w, solid, x, y, z, x, y, z);
  if (w[10]! <= w[1]! - radius || w[7]! >= w[1]! + radius) return false;
  return !(w[0]! < w[6]! - radius || w[0]! > w[9]! + radius || w[2]! < w[8]! - radius || w[2]! > w[11]! + radius);
}

/** Closest outward horizontal direction when the body occupies a fixed solid's clearance margin. */
export function clearanceExit(from: Vec3, radius: number, solids: readonly SolidSense[]): readonly [number,number] | null {
  if (!(radius >= 0) || !Number.isFinite(radius)) throw new Error("invalid body clearance radius");
  const w = new Float64Array(SWEEP);
  for (let i = 0; i < solids.length; i++) {
    const solid = solids[i]!;
    if (!occupies(w, solid, from[0], from[1], from[2], radius)) continue;
    let nearest = Infinity;
    let axis = 0;
    let side = 0;
    for (let k = 0; k <= 2; k += 2) for (let direction = -1; direction <= 1; direction += 2) {
      const gap = direction < 0 ? w[k]! - w[6 + k]! + radius : w[9 + k]! + radius - w[k]!;
      if (gap < nearest) {
        nearest = gap;
        axis = k;
        side = direction;
      }
    }
    const x = axis === 0 ? side : 0;
    const z = axis === 2 ? side : 0;
    if (solid.kind === "hull") return [x, z];
    const [c, s] = turnOf(solid);
    return [c * x + s * z, -s * x + c * z];
  }
  return null;
}

/**
 * Whether `solid` blocks a body of clearance `radius` sweeping from (`fx`, `fy`, `fz`) to
 * (`tx`, `ty`, `tz`), with `w` (`SWEEP` long) to work in: what `clearStep` asks of each solid.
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

/** `clearStep` from (`fx`, `fy`, `fz`) to (`tx`, `ty`, `tz`), with `w` to work in. */
function clearSweep(
  w: Float64Array,
  fx: number,
  fy: number,
  fz: number,
  tx: number,
  ty: number,
  tz: number,
  radius: number,
  solids: readonly SolidSense[],
): boolean {
  for (let i = 0; i < solids.length; i++) if (blocks(w, solids[i]!, fx, fy, fz, tx, ty, tz, radius)) return false;
  return true;
}

/**
 * Conservative swept-body clearance against rotated boxes and hull world bounds; floor is below the
 * sweep. A body already inside the margin may move out of it. It is a necessary check on a step,
 * not a plan of the physics to come.
 */
export function clearStep(from: Vec3, to: Vec3, radius: number, solids: readonly SolidSense[]): boolean {
  if (!(radius >= 0) || !Number.isFinite(radius)) throw new Error("invalid body clearance radius");
  return clearSweep(new Float64Array(SWEEP), from[0], from[1], from[2], to[0], to[1], to[2], radius, solids);
}

/**
 * The turns a walk that does not keep clear is tried at, (cos, sin) of each, right then left of it
 * a sixteenth of a turn further each time, to a quarter.
 */
const SLIDES: readonly (readonly [number, number])[] = Object.freeze([1, 2, 3, 4].flatMap((k) =>
  [
    Object.freeze([cos(k * Math.PI / 8), sin(k * Math.PI / 8)] as const),
    Object.freeze([cos(k * Math.PI / 8), -sin(k * Math.PI / 8)] as const),
  ]));

/**
 * **A walk that keeps clear of the solids**: `move` (forward, right, m/s, in the frame of `heading`)
 * where a body at `centre` of clearance `radius` sweeps `ahead` m along it clear (`clearStep`); else
 * the walk turned from it, at its speed, right then left a sixteenth of a turn further each time to
 * a quarter (`SLIDES`), so that a body at a solid's edge slides along it the way it goes, whichever
 * way it faces; or null where none is clear. With nothing sensed it is `move`.
 */
export function clearMove(centre: { readonly x: number; readonly y: number; readonly z: number }, solids: readonly SolidSense[] | undefined,
  heading: number, move: readonly [number, number] | null, radius: number, ahead: number): readonly [number, number] | null {
  if (!move || !solids) return move;
  if (!(radius >= 0) || !Number.isFinite(radius)) throw new Error("invalid body clearance radius");
  const w = new Float64Array(SWEEP);
  const sh = sin(heading);
  const ch = cos(heading);
  for (let candidate = 0; candidate <= SLIDES.length; candidate++) {
    const slide = candidate === 0 ? null : SLIDES[candidate - 1]!;
    const c = slide ? slide[0] : 1;
    const s = slide ? slide[1] : 0;
    // Turned right by the slide's angle: (forward, right) goes to (forward cos - right sin, forward sin + right cos).
    const forward = move[0] * c - move[1] * s;
    const right = move[0] * s + move[1] * c;
    const dx = forward * sh + right * ch;
    const dz = forward * ch - right * sh;
    if (clearSweep(w, centre.x, centre.y, centre.z, centre.x + dx * ahead, centre.y, centre.z + dz * ahead, radius, solids))
      return candidate === 0 ? move : [forward, right];
  }
  return null;
}
