import type { FootClearance, SensedObstacle } from "../obstacle.ts";
import { hypot } from "../../../core/math/real.ts";
import type { Vec3 } from "../../../core/quantity.ts";

/** How far outside the envelope's expanded corners the visibility graph's nodes stand, m. */
const ROUTE_MARGIN = .02;

/**
 * **`clear` as a walk's feet meet it**: a leg swept along two lines `spread` m either side of its
 * own, where the feet of a body walking it stand either side of its centre; a leg of no length, at
 * its point alone.
 */
export function feetClearance(clear: FootClearance, spread: number): FootClearance {
  if (spread === 0) return clear;
  return (from, to, radius) => {
    const dx = to[0] - from[0], dz = to[2] - from[2], length = hypot(dx, dz);
    if (!(length > 0)) return clear(from, to, radius);
    const x = -dz / length * spread, z = dx / length * spread;
    return clear([from[0] + x, from[1], from[2] + z], [to[0] + x, to[1], to[2] + z], radius)
      && clear([from[0] - x, from[1], from[2] - z], [to[0] - x, to[1], to[2] - z], radius);
  };
}

/**
 * Bounded visibility search around an observed body's envelope (`sensedObstacle`); every edge
 * checks its actual colliders along the feet's lines `spread` m either side of it (`feetClearance`),
 * at `from`'s height and, with a `column`, at its middle and top over it too.
 */
export function groundRoute(foe: SensedObstacle, from: Vec3, to: Vec3, radius: number, column = 0, spread = 0): readonly Vec3[] | null {
  const sweep = feetClearance(foe.clear, spread), lift = (at: Vec3, by: number): Vec3 => [at[0], at[1] + by, at[2]];
  const clear = column > 0 ? (a: Vec3, b: Vec3, r: number): boolean => sweep(a, b, r) && sweep(lift(a, column / 2), lift(b, column / 2), r) && sweep(lift(a, column), lift(b, column), r)
    : sweep;
  if (!clear(to, to, radius)) return null;
  if (clear(from, to, radius)) return [to];
  const margin = ROUTE_MARGIN;
  const bounds = foe.bounds, low = [Infinity, Infinity], high = [-Infinity, -Infinity];
  for (const b of bounds) {
    if (b.kind !== "box") throw new Error("collider bounds must be boxes");
    for (const [i, k] of [[0, 0], [1, 2]] as const) {
      low[i] = Math.min(low[i]!, b.centre[k] - b.size[k] / 2 - radius - margin);
      high[i] = Math.max(high[i]!, b.centre[k] + b.size[k] / 2 + radius + margin);
    }
  }
  const nodes: Vec3[] = [from, to];
  for (const x of [low[0]!, high[0]!]) for (const z of [low[1]!, high[1]!]) nodes.push([x, from[1], z]);
  const distance = nodes.map(() => Infinity), previous = nodes.map(() => -1), done = nodes.map(() => false);
  distance[0] = 0;
  for (let count = 0; count < nodes.length; count++) {
    let next = -1;
    for (let k = 0; k < nodes.length; k++) if (!done[k] && (next < 0 || distance[k]! < distance[next]!)) next = k;
    if (next < 0 || !Number.isFinite(distance[next]!)) return null;
    if (next === 1) {
      const path: Vec3[] = [];
      for (let k = 1; k !== 0; k = previous[k]!) path.unshift(nodes[k]!);
      return path;
    }
    done[next] = true;
    for (let k = 0; k < nodes.length; k++) if (!done[k]) {
      const a = nodes[next]!, b = nodes[k]!;
      if (!clear(a, b, radius)) continue;
      const cost = distance[next]! + hypot(a[0] - b[0], a[2] - b[2]);
      if (cost < distance[k]!) { distance[k] = cost; previous[k] = next; }
    }
  }
  return null;
}
