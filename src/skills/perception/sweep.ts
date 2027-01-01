import type { BodySense } from "../../core/bodies/senses.ts";
import { cos, hypot, sin } from "../../core/math/real.ts";
import type { Vec3 } from "../../core/quantity.ts";
import type { Swing } from "../framework/action.ts";
import { surfaceBound, surfaceContains, surfaceEntry } from "./openings.ts";

/** The same points of a striking surface at each sample, in world coordinates, seconds from the observation. */
export interface SweepSample {
  readonly time: number;
  readonly points: readonly Vec3[];
}

/** A stroke's path made from the ground point (`x`, `z`) facing `face`. */
export function swungFrom(
  { path, height, after }: Pick<Swing, "path" | "height" | "after">, x: number, z: number, face: number,
): readonly SweepSample[] {
  const forward = sin(face);
  const right = cos(face);
  return path.map(({ time, points }) => ({
    time: time + after,
    points: points.map(([px, h, pz]): Vec3 => [x + px * right + pz * forward, height + h, z - px * forward + pz * right]),
  }));
}

/**
 * What `swing`, made along `samples` (`swungFrom`), strikes of `foe`: the first surface it meets, where one of its parts; else null.
 * `foe` goes on as its parts move now, or, not `moving`, lies as it does: a swing made once a walk is done.
 */
export function struckBy(foe: BodySense, swing: Swing, samples: readonly SweepSample[], moving = true): Crossing | null {
  const hit = firstCrossing(foe, samples, moving);
  return hit && hit.closing > 0 && swing.strikes.includes(hit.segment) ? hit : null;
}

/** The first surface crossed by the stroke, with the speed into it in metres per second. */
export interface Crossing {
  readonly segment: string;
  /** Which of the path's points met it first, by its place among them. */
  readonly point: number;
  readonly at: Vec3;
  readonly normal: Vec3;
  readonly time: number;
  readonly closing: number;
  /** How the point that met it goes past it, m/s. */
  readonly going: Vec3;
}

/**
 * Where the stroke from `start` to `end` first enters `segment` of `foe`, in the frame that goes on with that part, carried back to
 * world space; null where it does not.
 */
function crossedBetween(foe: BodySense, segment: string, start: SweepSample, end: SweepSample, moving: boolean): Crossing | null {
  const { velocity } = foe.segments.get(segment)!;
  const shift = (p: Vec3, t: number): Vec3 =>
    moving ? [p[0] + t * velocity.x, p[1] + t * velocity.y, p[2] + t * velocity.z] : p;
  const dt = end.time - start.time;
  let first: Crossing | null = null;
  for (let k = 0; k < start.points.length; k++) {
    const from = shift(start.points[k]!, -start.time);
    const to = shift(end.points[k]!, -end.time);
    const hit = surfaceEntry(foe, segment, from, to);
    if (!hit) continue;
    const dx = to[0] - from[0];
    const dy = to[1] - from[1];
    const dz = to[2] - from[2];
    const span = dx * dx + dy * dy + dz * dz;
    if (!span) continue;
    const { at, normal } = hit;
    const time = start.time + dt * ((at[0] - from[0]) * dx + (at[1] - from[1]) * dy + (at[2] - from[2]) * dz) / span;
    if (first && time >= first.time) continue;
    const closing = -(dx * normal[0] + dy * normal[1] + dz * normal[2]) / dt;
    first = { segment, point: k, at: shift(at, time), normal, time, closing, going: [dx / dt, dy / dt, dz / dt] };
  }
  return first;
}

/** Whether any point of `start` is on or inside a part of `foe` already. */
function beginsInside(foe: BodySense, start: SweepSample, moving: boolean): boolean {
  for (const [segment, { velocity: v }] of foe.segments) {
    const t = moving ? start.time : 0;
    if (start.points.some((p) => surfaceContains(foe, segment, [p[0] - t * v.x, p[1] - t * v.y, p[2] - t * v.z]))) return true;
  }
  return false;
}

/** Intersect in the translating frame of each sensed part (at rest, not `moving`), carrying the earliest crossing back to world space. */
export function firstCrossing(foe: BodySense, path: readonly SweepSample[], moving = true): Crossing | null {
  if (path.length < 2 || beginsInside(foe, path[0]!, moving)) return null;
  for (let i = 1; i < path.length; i++) {
    let first: Crossing | null = null;
    for (const segment of foe.segments.keys()) {
      const met = crossedBetween(foe, segment, path[i - 1]!, path[i]!, moving);
      if (met && !(first && met.time >= first.time)) first = met;
    }
    if (first) return first;
  }
  return null;
}

/** A ball round `points`: its middle, and how far out of it they go, m. */
function around(points: readonly Vec3[]): { readonly at: Vec3; readonly out: number } {
  const at = [0, 1, 2].map((k) => points.reduce((sum, point) => sum + point[k]!, 0) / points.length) as [number, number, number];
  return { at, out: Math.max(...points.map(([x, y, z]) => hypot(x - at[0], y - at[1], z - at[2]))) };
}

/** **Every part of `foe`, as it lies, that a stroke goes through**, each where first met, in the order met; none begun inside one. */
export function crossings(foe: BodySense, path: readonly SweepSample[]): readonly Crossing[] {
  if (path.length < 2) return [];
  const balls = path.slice(1).map((end, i) => around([...path[i]!.points, ...end.points]));
  const near = [...foe.segments].map(([segment, { position }]) => {
    const bound = surfaceBound(foe, segment);
    return { segment, by: balls.map(({ at: [x, y, z], out }) => hypot(position.x - x, position.y - y, position.z - z) <= out + bound) };
  }).filter(({ by }) => by.includes(true));
  if (near.some(({ segment, by }) => by[0] && path[0]!.points.some((point) => surfaceContains(foe, segment, point)))) return [];
  const met: Crossing[] = [];
  for (const { segment, by } of near) {
    for (let i = 1; i < path.length; i++) {
      if (!by[i - 1]) continue;
      const crossed = crossedBetween(foe, segment, path[i - 1]!, path[i]!, false);
      if (!crossed) continue;
      met.push(crossed);
      break;
    }
  }
  return met.sort((a, b) => a.time - b.time);
}
