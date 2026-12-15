import type { BodySense } from "../../core/bodies/senses.ts";
import type { Vec3 } from "../../core/quantity.ts";
import { surfaceContains, surfaceEntry } from "./openings.ts";

/** The same points of a striking surface at each sample, in world coordinates, seconds from the observation. */
export interface SweepSample {
  readonly time: number;
  readonly points: readonly Vec3[];
}

/** The first surface crossed by the stroke, with the speed into it in metres per second. */
export interface Crossing {
  readonly segment: string;
  readonly at: Vec3;
  readonly normal: Vec3;
  readonly time: number;
  readonly closing: number;
}

/** Intersect in the translating frame of each sensed part, carrying the earliest crossing back to world space. */
export function firstCrossing(foe: BodySense, path: readonly SweepSample[]): Crossing | null {
  for (let i = 1; i < path.length; i++) {
    const start = path[i - 1]!;
    const end = path[i]!;
    const dt = end.time - start.time;
    let first: Crossing | null = null;
    for (const [segment, { velocity }] of foe.segments) {
      const shift = (p: Vec3, t: number): Vec3 => [p[0] + t * velocity.x, p[1] + t * velocity.y, p[2] + t * velocity.z];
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
        first = { segment, at: shift(at, time), normal, time, closing };
      }
    }
    if (first) return first;
  }
  return null;
}
