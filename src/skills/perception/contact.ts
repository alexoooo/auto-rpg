import type { BodyView } from "../../control/body.ts";
import { localPoint, segmentOf, frameOf, type BodySpec, type SegmentSpec, type ShapeSpec } from "../../core/bodies/spec/body.ts";
import { rigidOf } from "../../core/bodies/build/rigid.ts";
import { localShapeBounds } from "../../core/bodies/spec/shape-bounds.ts";
import type { BodySense } from "../../core/bodies/senses.ts";
import type { Vec3 } from "../../core/quantity.ts";
import { hypot } from "../../core/math/real.ts";
import { Vector3 } from "../../core/math/vector.ts";

/**
 * **A touch a sensed body is on its way to making** (`contactReader`): which of its segments, with
 * what it holds, meets which of this body's, how soon, s, how fast the two close where they meet,
 * m/s, and the segment's mass with what it holds, kg. What it is not told is which segments a
 * body strikes with or where a blow is aimed: a step, a fist and a tail are read alike.
 */
export interface Contact {
  readonly part: string;
  readonly onto: string;
  readonly seconds: number;
  readonly closing: number;
  readonly kg: number;
}

/** A shape as a ball carried along a line, in its segment's own frame: a capsule as it is, a box or a hull by its longest side. */
interface Swept {
  readonly from: Vec3;
  readonly to: Vec3;
  readonly radius: number;
}

/** A segment's shapes swept (`Swept`), and its mass with what it holds, kg. */
interface Part {
  readonly name: string;
  readonly kg: number;
  /** Its own shapes, which a touch can wound. */
  readonly flesh: readonly Swept[];
  /** The balls its shapes and its items' are met as: each line's points no further apart than `SPACING`. */
  readonly balls: readonly { readonly at: Vec3; readonly radius: number }[];
}

/** How far apart the points a moving shape is read at lie at most, m: less than a limb is thick. */
const SPACING = .1;

function sweptOf(segment: SegmentSpec, shape: ShapeSpec): Swept {
  const frame = frameOf(segment);
  if (shape.kind === "capsule") {
    return { from: localPoint(frame, shape.from.value), to: localPoint(frame, shape.to.value), radius: shape.radius.value };
  }
  const { min, max } = localShapeBounds(segment, shape);
  const half = [0, 1, 2].map((k) => (max[k]! - min[k]!) / 2);
  const long = half.indexOf(Math.max(...half));
  const radius = (half[0]! + half[1]! + half[2]! - half[long]!) / 2;
  const end = (way: number): Vec3 => {
    const at = (k: number): number => (max[k]! + min[k]!) / 2 + (k === long ? way * Math.max(0, half[long]! - radius) : 0);
    return [at(0), at(1), at(2)];
  };
  return { from: end(-1), to: end(1), radius };
}

function ballsOf({ from, to, radius }: Swept): Part["balls"] {
  const pieces = Math.ceil(hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]) / SPACING);
  return Array.from({ length: pieces + 1 }, (_, i) => {
    const s = pieces ? i / pieces : 0;
    return { at: [from[0] + s * (to[0] - from[0]), from[1] + s * (to[1] - from[1]), from[2] + s * (to[2] - from[2])], radius };
  });
}

/** Each spec's parts, found once: a spec is immutable. */
const PARTS = new WeakMap<BodySpec, readonly Part[]>();

function partsOf(spec: BodySpec): readonly Part[] {
  let parts = PARTS.get(spec);
  if (!parts) {
    parts = spec.segments.map(({ name }) => {
      const segment = segmentOf(spec, name)!;
      const { mass, shapes, owners } = rigidOf(spec, segment);
      const swept = shapes.map((shape) => sweptOf(segment, shape));
      const own = (i: number): boolean => owners[i]!.kind === "segment" || owners[i]!.kind === "region";
      return { name, kg: mass, flesh: swept.filter((_, i) => own(i)), balls: swept.flatMap(ballsOf) };
    });
    PARTS.set(spec, parts);
  }
  return parts;
}

/** When a point at `o` moving at `u` comes within `radius` of the origin, s; `Infinity` where it does not. */
function entry(ox: number, oy: number, oz: number, ux: number, uy: number, uz: number, radius: number): number {
  const c = ox * ox + oy * oy + oz * oz - radius * radius;
  if (c <= 0) return 0;
  const a = ux * ux + uy * uy + uz * uz;
  const b = ox * ux + oy * uy + oz * uz;
  const h = b * b - a * c;
  return b < 0 && h >= 0 ? (-b - Math.sqrt(h)) / a : Infinity;
}

/** This body's flesh as it lies in the world: seven numbers a shape, its line's start, its way along it, and its radius. */
interface Laid {
  readonly numbers: Float64Array;
  readonly names: readonly string[];
}

/**
 * **What a body of `spec` is about to be touched by**, read from relative motion alone. Each of a
 * sensed body's segments is carried on along its velocity and its spin's, from where the senses
 * show it to now and on for `within` s; this body goes on as its centre of mass does, its own limbs'
 * swing left out, since its own blow would else be read as the touch most to be feared. Of each
 * segment the soonest touch is given, in the order the body is built; a segment that meets
 * nothing in that time is left out, and so is any part cut off either body. It costs the two
 * bodies' shapes, whatever either can do.
 */
export function contactReader(spec: BodySpec) {
  const flesh = partsOf(spec).flatMap(({ name, flesh: shapes }) => shapes.map((shape) => ({ name, shape })));
  const laid: Laid = { numbers: new Float64Array(7 * flesh.length), names: flesh.map(({ name }) => name) };
  const point = new Vector3();
  const velocity = new Vector3();
  const lever = new Vector3();

  /** Where this body's flesh lies as `view` shows it; a segment not on the body lies nowhere. */
  const lay = (view: Pick<BodyView, "segments">): void => {
    for (let i = 0; i < flesh.length; i++) {
      const { name, shape } = flesh[i]!;
      const pose = view.segments[name];
      const at = 7 * i;
      if (!pose?.attached) {
        laid.numbers.fill(NaN, at, at + 7);
        continue;
      }
      point.set(...shape.from).applyRotationQuaternionToRef(pose.rotation, point).addInPlace(pose.position);
      lever.set(...shape.to).applyRotationQuaternionToRef(pose.rotation, lever).addInPlace(pose.position);
      laid.numbers[at] = point.x;
      laid.numbers[at + 1] = point.y;
      laid.numbers[at + 2] = point.z;
      laid.numbers[at + 3] = lever.x - point.x;
      laid.numbers[at + 4] = lever.y - point.y;
      laid.numbers[at + 5] = lever.z - point.z;
      laid.numbers[at + 6] = shape.radius;
    }
  };

  return (view: Pick<BodyView, "segments" | "time" | "legs">, foe: BodySense, within: number): readonly Contact[] => {
    lay(view);
    const own = view.legs.velocity;
    const late = Math.max(0, view.time - (foe.time ?? view.time));
    const contacts: Contact[] = [];
    for (const { name, kg, balls } of partsOf(foe.spec)) {
      const sensed = foe.segments.get(name);
      if (!sensed) continue;
      let soonest = within;
      let closing = 0;
      let onto = -1;
      for (const { at, radius } of balls) {
        point.set(...at).applyRotationQuaternionToRef(sensed.rotation, point).addInPlace(sensed.position);
        point.subtractToRef(sensed.centre, lever);
        Vector3.CrossToRef(sensed.spin, lever, velocity).addInPlace(sensed.velocity);
        const px = point.x + late * velocity.x;
        const py = point.y + late * velocity.y;
        const pz = point.z + late * velocity.z;
        const ux = velocity.x - own.x;
        const uy = velocity.y - own.y;
        const uz = velocity.z - own.z;
        for (let i = 0; i < flesh.length; i++) {
          const k = 7 * i;
          const n = laid.numbers;
          const ox = px - n[k]!;
          const oy = py - n[k + 1]!;
          const oz = pz - n[k + 2]!;
          const ax = n[k + 3]!;
          const ay = n[k + 4]!;
          const az = n[k + 5]!;
          const reach = n[k + 6]! + radius;
          // The line's start, its end, then its side, where the way across it is a circle's.
          let seconds = Math.min(entry(ox, oy, oz, ux, uy, uz, reach), entry(ox - ax, oy - ay, oz - az, ux, uy, uz, reach));
          const length = ax * ax + ay * ay + az * az;
          if (length > 0) {
            const o = (ox * ax + oy * ay + oz * az) / length;
            const u = (ux * ax + uy * ay + uz * az) / length;
            const side = entry(ox - o * ax, oy - o * ay, oz - o * az, ux - u * ax, uy - u * ay, uz - u * az, reach);
            if (side < seconds && o + side * u >= 0 && o + side * u <= 1) seconds = side;
          }
          if (!(seconds < soonest)) continue;
          // The speed along the way from this body's line to the point as they meet.
          const cx = ox + seconds * ux;
          const cy = oy + seconds * uy;
          const cz = oz + seconds * uz;
          const s = length > 0 ? Math.max(0, Math.min(1, (cx * ax + cy * ay + cz * az) / length)) : 0;
          const nx = cx - s * ax;
          const ny = cy - s * ay;
          const nz = cz - s * az;
          const far = hypot(nx, ny, nz);
          const speed = far > 0 ? -(ux * nx + uy * ny + uz * nz) / far : hypot(ux, uy, uz);
          // Two that touch now and draw apart are not about to meet.
          if (speed <= 0) continue;
          soonest = seconds;
          closing = speed;
          onto = i;
        }
      }
      if (onto >= 0) contacts.push({ part: name, onto: laid.names[onto]!, seconds: soonest, closing, kg });
    }
    return contacts;
  };
}
