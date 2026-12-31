import type { BodySense } from "../../core/bodies/senses.ts";
import { cos, sin } from "../../core/math/real.ts";
import type { Vec3 } from "../../core/quantity.ts";
import type { Swing } from "../framework/action.ts";
import { surfaceContains, surfaceEntry } from "./openings.ts";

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
}

/** Intersect in the translating frame of each sensed part (at rest, not `moving`), carrying the earliest crossing back to world space. */
export function firstCrossing(foe: BodySense, path: readonly SweepSample[], moving = true): Crossing | null {
  for (let i = 1; i < path.length; i++) {
    const start = path[i - 1]!;
    const end = path[i]!;
    const dt = end.time - start.time;
    let first: Crossing | null = null;
    for (const [segment, { velocity }] of foe.segments) {
      const shift = (p: Vec3, t: number): Vec3 =>
        moving ? [p[0] + t * velocity.x, p[1] + t * velocity.y, p[2] + t * velocity.z] : p;
      for (let k = 0; k < start.points.length; k++) {
        const from = shift(start.points[k]!, -start.time);
        const to = shift(end.points[k]!, -end.time);
        if (i === 1 && surfaceContains(foe, segment, from)) return null;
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
        first = { segment, point: k, at: shift(at, time), normal, time, closing };
      }
    }
    if (first) return first;
  }
  return null;
}
