import type { SensedObstacle, FootClearance } from "../../../perception/obstacle.ts";
import { segmentDistanceSquared } from "../../../../core/math/segment.ts";
import type { BodyView, StepReading } from "../../../../control/body.ts";
import { Vector3 } from "../../../../core/math/vector.ts";
import { rigidOf } from "../../../../core/bodies/build/rigid.ts";
import {
  frameOf,
  configurationShapeAt,
  type ConfigurationName,
  type BodySpec,
  type SegmentSpec,
  type ShapeSpec,
} from "../../../../core/bodies/spec/body.ts";
import type { Vec3 } from "../../../../core/quantity.ts";
import { add, dot, scale, sub } from "../../../../core/bodies/spec/vec.ts";
import type { SolidSense } from "../../../../core/bodies/object-senses.ts";
import { blocks, SWEEP } from "./clear-step.ts";
import type { BodySense } from "../../../../core/bodies/senses.ts";

/** Immutable collider support points, including attached items, in the segment's local frame. */
/** A collider as points, in its segment's frame, and the radius it is swept with around them. */
interface LocalShape {
  readonly points: readonly Vec3[];
  readonly radius: number;
}

/** A collider as points in the world, with the segment it is of. */
interface WorldShape {
  name: string;
  points: Vec3[];
  radius: number;
}

const LOCAL = new WeakMap<BodySpec, ReadonlyMap<string, readonly LocalShape[]>>();
const POSES = new WeakMap<BodySpec, ReadonlyMap<string, Readonly<Record<string, LocalShape>>>>();

function pointsOf(shape: ShapeSpec, segment: SegmentSpec): { points: readonly Vec3[]; radius: number } {
  switch (shape.kind) {
    case "sphere": return { points: [shape.centre.value], radius: shape.radius.value };
    case "capsule": return { points: [shape.from.value, shape.to.value], radius: shape.radius.value };
    case "hull": return { points: shape.points.map(p => p.value), radius: 0 };
    case "box": {
      const frame = frameOf(segment);
      const points: Vec3[] = [];
      for (const x of [-1 / 2, 1 / 2]) for (const y of [-1 / 2, 1 / 2]) for (const z of [-1 / 2, 1 / 2])
        points.push(add(shape.centre.value, add(
          scale(frame.x, x * shape.size.value[0]),
          add(scale(frame.y, y * shape.size.value[1]), scale(frame.z, z * shape.size.value[2])),
        )));
      return { points, radius: 0 };
    }
    default: {
      const never: never = shape;
      throw new Error(`unknown collider ${never}`);
    }
  }
}

/** Each spec's clearance (`bodyClearance`), found once. */
const CLEARANCES = new WeakMap<BodySpec, number>();

/** Conservative horizontal body extent includes hull and box anatomy rather than capsule-only radii. */
export function bodyClearance(spec: BodySpec): number {
  let radius = CLEARANCES.get(spec);
  if (radius === undefined) CLEARANCES.set(spec, radius = clearanceOf(spec));
  return radius;
}

function clearanceOf(spec: BodySpec): number {
  let radius = 0;
  const central = new Set([spec.marks.base]);
  const children = new Map<string, number>();
  for (const joint of spec.joints) children.set(joint.parent, (children.get(joint.parent) ?? 0) + 1);
  for (const [name, count] of children) if (count > 1) central.add(name);
  for (const segment of spec.segments.filter(segment => central.has(segment.name))) {
    const shape = pointsOf(segment.shape, segment);
    for (const p of shape.points) radius = Math.max(radius, Math.sqrt(p[0] * p[0] + p[2] * p[2]) + shape.radius);
  }
  return radius;
}

/** Each segment's colliders, with what it holds, in its own frame (`LOCAL`), and a hand's by its pose (`POSES`): found once a spec. */
function localsOf(spec: BodySpec): ReadonlyMap<string, readonly LocalShape[]> {
  let locals = LOCAL.get(spec);
  if (!locals) {
    locals = new Map(spec.segments.map(segment => {
      const frame = frameOf(segment);
      return [segment.name, rigidOf(spec, segment).shapes.map(shape => {
        const data = pointsOf(shape, segment);
        return Object.freeze({ radius: data.radius, points: Object.freeze(data.points.map(p => {
          const d = sub(p, frame.origin);
          return [dot(d, frame.x), dot(d, frame.y), dot(d, frame.z)] as Vec3;
        })) });
      })];
    }));
    LOCAL.set(spec, locals);
    POSES.set(spec, new Map(spec.segments.filter(s => s.configurations).map(segment => {
      const frame = frameOf(segment);
      return [segment.name, Object.fromEntries((Object.keys(segment.configurations!.shapes) as ConfigurationName[]).map(pose => {
        const data = pointsOf(configurationShapeAt(spec, segment, pose), segment);
        return [pose, { radius: data.radius, points: data.points.map(p => {
          const d = sub(p, frame.origin);
          return [dot(d, frame.x), dot(d, frame.y), dot(d, frame.z)] as Vec3;
        }) }];
      }))];
    })));
  }
  return locals;
}

/** Detached current world bounds for body and held colliders; no visual geometry or engine handles. */
function worldShapes(foe: BodySense): WorldShape[] {
  const locals = localsOf(foe.spec);
  const scratch = new Vector3();
  const shapes: WorldShape[] = [];
  for (const [name, localsOf] of locals) {
    const sensed = foe.segments.get(name);
    if (!sensed) continue;
    localsOf.forEach((original, index) => {
      const shape = index === 0 ? POSES.get(foe.spec)?.get(name)?.[sensed.configuration ?? ""] ?? original : original;
      shapes.push({ name: `${foe.id}/${name}/${index}`, radius: shape.radius,
        points: shape.points.map(p => {
          scratch.set(...p).applyRotationQuaternionToRef(sensed.rotation, scratch).addInPlace(sensed.position);
          return [scratch.x, scratch.y, scratch.z];
        }) });
    });
  }
  return shapes;
}

function boundsOf(shape: WorldShape): SolidSense {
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
 * **The points of a sensed body that can be its nearest along a ground direction** (`frontOf`): of the
 * colliders of `segments`, those within `LEVEL` of the nearest along (`ax`, `az`), each where it is on the
 * ground, m, and its collider's radius.
 */
interface Front {
  readonly segments: readonly OwnSegment[];
  readonly ax: number;
  readonly az: number;
  readonly x: readonly number[];
  readonly z: readonly number[];
  readonly radius: readonly number[];
}

/**
 * How near the nearest a point is kept in a `Front`, m: far above what rounding moves a distance by from one
 * place to another, so the nearest from any place is among those kept.
 */
const LEVEL = 1e-6;

/** The fronts found of one body since its viewer's reading last moved (`StepReading`), and the reading they are of. */
interface Fronts {
  stamp: number;
  time: number | undefined;
  found: Front[];
}

/** Each viewer's fronts of each body it senses: a strike tries every part of a foe from one way of facing. A cache. */
const FRONTS = new WeakMap<StepReading, WeakMap<BodySense, Fronts>>();

/**
 * **How far ahead of (`x`, `z`) along the ground direction (`ax`, `az`) `foe`'s body comes nearest**,
 * m, as `view` senses it: the least reach along it of the own colliders of `segments`, some of its spec's
 * (`ownShapesOf`), a hand's as posed, what it holds left out. Negative where the body stands out
 * behind the point toward the direction's start.
 */
export function sensedNearest(view: Pick<BodyView, "reading">, foe: BodySense, segments: readonly OwnSegment[],
  x: number, z: number, ax: number, az: number): number {
  const front = frontAt(view.reading, foe, segments, ax, az);
  let nearest = Infinity;
  for (let n = 0; n < front.x.length; n++) {
    nearest = Math.min(nearest, (front.x[n]! - x) * ax + (front.z[n]! - z) * az - front.radius[n]!);
  }
  return nearest;
}

/** `foe`'s front along (`ax`, `az`), found once while `reading` and the time `foe` is shown at stand. */
function frontAt(reading: StepReading, foe: BodySense, segments: readonly OwnSegment[], ax: number, az: number): Front {
  let bodies = FRONTS.get(reading);
  if (!bodies) FRONTS.set(reading, bodies = new WeakMap());
  let fronts = bodies.get(foe);
  if (!fronts) bodies.set(foe, fronts = { stamp: -1, time: undefined, found: [] });
  if (fronts.stamp !== reading.stamp || fronts.time !== foe.time) {
    fronts.stamp = reading.stamp;
    fronts.time = foe.time;
    fronts.found = [];
  }
  for (const front of fronts.found) if (front.ax === ax && front.az === az && front.segments === segments) return front;
  const front = frontOf(foe, segments, ax, az);
  fronts.found.push(front);
  return front;
}

/** The front of `foe`'s `segments` along (`ax`, `az`), from where each of its colliders' points is. */
function frontOf(foe: BodySense, segments: readonly OwnSegment[], ax: number, az: number): Front {
  const xs: number[] = [];
  const zs: number[] = [];
  const radii: number[] = [];
  let nearest = Infinity;
  for (let k = 0; k < segments.length; k++) {
    const segment = segments[k]!;
    const sensed = foe.segments.get(segment.name);
    if (!sensed) continue;
    const q = sensed.rotation;
    const p = sensed.position;
    for (let m = 0; m < segment.shapes.length; m++) {
      const shape = m === 0 ? segment.poses?.[sensed.configuration ?? ""] ?? segment.shapes[0]! : segment.shapes[m]!;
      const points = shape.points;
      for (let n = 0; n < points.length; n++) {
        const vx = points[n]![0];
        const vy = points[n]![1];
        const vz = points[n]![2];
        // The point turned by the segment's quaternion: v + w t + q × t, t = 2 q × v; its ground part.
        const tx = 2 * (q.y * vz - q.z * vy);
        const ty = 2 * (q.z * vx - q.x * vz);
        const tz = 2 * (q.x * vy - q.y * vx);
        const wx = vx + q.w * tx + (q.y * tz - q.z * ty);
        const wz = vz + q.w * tz + (q.x * ty - q.y * tx);
        const at = (p.x + wx) * ax + (p.z + wz) * az - shape.radius;
        if (at > nearest + LEVEL) continue;
        nearest = Math.min(nearest, at);
        xs.push(p.x + wx);
        zs.push(p.z + wz);
        radii.push(shape.radius);
      }
    }
  }
  // A point kept before a nearer one was met may be far behind it.
  const level = xs.flatMap((_, n) => xs[n]! * ax + zs[n]! * az - radii[n]! <= nearest + LEVEL ? [n] : []);
  return { segments, ax, az, x: level.map((n) => xs[n]!), z: level.map((n) => zs[n]!), radius: level.map((n) => radii[n]!) };
}

/** A segment's own colliders (`localsOf`), what it holds left out, its first a hand's by its pose. */
export interface OwnSegment {
  readonly name: string;
  readonly shapes: readonly LocalShape[];
  readonly poses: Readonly<Record<string, LocalShape>> | undefined
}

const OWN = new WeakMap<BodySpec, readonly OwnSegment[]>();

/** **Each of `spec`'s segments with its own colliders** (`OwnSegment`), found once a spec. */
export function ownShapesOf(spec: BodySpec): readonly OwnSegment[] {
  let own = OWN.get(spec);
  if (!own) {
    const locals = localsOf(spec);
    const poses = POSES.get(spec);
    own = Object.freeze(spec.segments.map(segment => {
      const owners = rigidOf(spec, segment).owners;
      return Object.freeze({
        name: segment.name,
        shapes: Object.freeze((locals.get(segment.name) ?? [])
          .filter((_, index) => owners[index]!.kind === "segment" || owners[index]!.kind === "region")),
        poses: poses?.get(segment.name) });
    }));
    OWN.set(spec, own);
  }
  return own;
}

/**
 * **The least and most height of `foe`'s colliders where it is sensed**, m, what it holds among them: `sensedBounds`' own, to the
 * last digit, with nothing made for any collider. Infinite where it has none.
 */
export function sensedHeights(foe: BodySense): { readonly low: number; readonly high: number } {
  const locals = localsOf(foe.spec);
  const poses = POSES.get(foe.spec);
  let low = Infinity;
  let high = -Infinity;
  for (const [name, shapes] of locals) {
    const sensed = foe.segments.get(name);
    if (!sensed) continue;
    const { x: qx, y: qy, z: qz, w: qw } = sensed.rotation;
    const at = sensed.position.y;
    for (let i = 0; i < shapes.length; i++) {
      const { points, radius } = i === 0 ? poses?.get(name)?.[sensed.configuration ?? ""] ?? shapes[0]! : shapes[i]!;
      let least = Infinity;
      let most = -Infinity;
      for (let n = 0; n < points.length; n++) {
        const p = points[n]!;
        const vx = p[0];
        const vy = p[1];
        const vz = p[2];
        // The height of the point as `Vector3.applyRotationQuaternionToRef` turns it.
        const y = vy + qw * (2 * (qz * vx - qx * vz)) + qz * (2 * (qy * vz - qz * vy)) - qx * (2 * (qx * vy - qy * vx)) + at;
        if (y < least) least = y;
        if (y > most) most = y;
      }
      least -= radius;
      most += radius;
      // By way of the box's centre and size, as `boundsOf` states it, so that the two round alike.
      const centre = (least + most) / 2;
      const half = (most - least) / 2;
      low = Math.min(low, centre - half);
      high = Math.max(high, centre + half);
    }
  }
  return { low, high };
}

/** Detached current world bounds for body and held colliders; no visual geometry or engine handles. */
export function sensedBounds(foe: BodySense): readonly SolidSense[] {
  return worldShapes(foe).map(boundsOf);
}


/** `foe`'s colliders where it is sensed, read once: for a caller that sweeps and bounds the same pose many times. */
function sensedObstacle(foe: BodySense): SensedObstacle {
  const shapes = worldShapes(foe);
  const bounds = shapes.map(boundsOf);
  return { bounds, clear: footClearanceOf(shapes, bounds) };
}

/**
 * Each body's foes' colliders as read (`stepObstacle`), by its step reading: the stamp they were
 * read at, and each foe's, with the time it was observed at.
 */
const READ = new WeakMap<StepReading, { stamp: number; read: Map<BodySense, { time: number; obstacle: SensedObstacle }> }>();

/**
 * **`foe`'s colliders where `view`'s body senses it** (`sensedObstacle`), read once for every caller
 * while the view's reading keeps its stamp and the foe its observation time (`StepReading`). A foe
 * with no observation time is read at every ask.
 */
export function stepObstacle(view: BodyView, foe: BodySense): SensedObstacle {
  if (foe.time === undefined) return sensedObstacle(foe);
  const reading = view.reading;
  let kept = READ.get(reading);
  if (!kept) READ.set(reading, kept = { stamp: reading.stamp, read: new Map() });
  if (kept.stamp !== reading.stamp) {
    kept.stamp = reading.stamp;
    kept.read.clear();
  }
  const found = kept.read.get(foe);
  if (found && found.time === foe.time) return found.obstacle;
  const obstacle = sensedObstacle(foe);
  kept.read.set(foe, { time: foe.time, obstacle });
  return obstacle;
}

/** How far beyond touching a box a sweep passes it by, m: more than the rounding of what is swept exactly. */
const PASS_SLACK = 1e-6;

/** Whether a sweep of `radius` from `from` to `to` stays off the box along some axis, so off what the box holds. */
function passes({ centre, size }: Extract<SolidSense, { kind: "box" }>, from: Vec3, to: Vec3, radius: number): boolean {
  for (let k = 0; k < 3; k++) {
    const half = size[k]! / 2 + radius + PASS_SLACK;
    if (Math.max(from[k]!, to[k]!) < centre[k]! - half || Math.min(from[k]!, to[k]!) > centre[k]! + half) return true;
  }
  return false;
}

/**
 * The foot's sweep against `shapes`, one whose box it stays off passed by (`passes`), a polyhedral one swept against its bounds
 * in `bounds` (`boundsOf`, found once) as `clearStep` sweeps one solid, in a work array made once.
 */
function footClearanceOf(shapes: readonly WorldShape[], bounds: readonly SolidSense[]): FootClearance {
  const work = new Float64Array(SWEEP);
  return (from: Vec3, to: Vec3, radius: number): boolean => shapes.every((shape, i) => {
    const box = bounds[i]!;
    if (box.kind !== "box") throw new Error("collider bounds must be boxes");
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
