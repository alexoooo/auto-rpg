import type { Vec3 } from "../../core/quantity.ts";
import { dot } from "../../core/bodies/spec/vec.ts";

interface Sample {
  readonly time: number;
  readonly position: Vec3;
  readonly velocity: Vec3;
}
interface Plane {
  readonly point: Vec3;
  readonly normal: Vec3;
}

/** The vector whose component `k` is `at(k)`. */
const each = (at: (k: 0 | 1 | 2) => number): Vec3 => [at(0), at(1), at(2)];

/** Earliest closing plane crossing under a measured constant acceleration, with sample-age compensation. */
export function predictIntercept(sample: Sample, acceleration: Vec3, plane: Plane, now: number, horizon: number) {
  const age = Math.max(0, now - sample.time);
  const position = each((k) => sample.position[k] + sample.velocity[k] * age + acceleration[k] * age * age / 2);
  const velocity = each((k) => sample.velocity[k] + acceleration[k] * age);
  const offset = each((k) => position[k] - plane.point[k]);
  const d = dot(offset, plane.normal);
  const v = dot(velocity, plane.normal);
  const a = dot(acceleration, plane.normal);
  if (!(d > 0 && v < 0 && horizon > 0)) return null;
  const discriminant = v * v - 2 * a * d;
  if (discriminant < 0) return null;
  const seconds = 2 * d / (-v + Math.sqrt(discriminant));
  if (!(seconds > 0 && seconds <= horizon) || v + a * seconds >= 0) return null;
  return { seconds, position: each((k) => position[k] + velocity[k] * seconds + acceleration[k] * seconds * seconds / 2) };
}
