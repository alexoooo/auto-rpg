import type { FootClearance, SensedObstacle } from "../obstacle.ts";
import { cos, hypot, sin } from "../../../core/math/real.ts";
import type { Vec3 } from "../../../core/quantity.ts";

/**
 * What a leg of a way costs besides its length, m of walking: where the feet's lines meet a body lying but the way's own line is
 * clear, a squeeze between two bodies; and where that is not clear either, a step over one, which may cost a fall and getting up.
 */
const TIGHT = 1;
const OVER = 4;

/** A way over the ground: its corners and end, and its cost: its length and its legs' tolls (`TIGHT`, `OVER`), m. */
export interface GroundWay {
  readonly points: readonly Vec3[];
  readonly cost: number;
}

/** How far outside the envelope, grown by the foot's radius and the feet's spread, the visibility graph's nodes stand, m. */
const ROUTE_MARGIN = .02;

/**
 * **`clear` as a walk's feet meet it**: a leg swept along two lines `spread` m either side of its
 * own, where the feet of a body walking it stand either side of its centre; a leg of no length, at
 * its point alone.
 */
export function feetClearance(clear: FootClearance, spread: number): FootClearance {
  if (spread === 0) return clear;
  return (from, to, radius) => {
    const dx = to[0] - from[0];
    const dz = to[2] - from[2];
    const length = hypot(dx, dz);
    if (!(length > 0)) return clear(from, to, radius);
    const x = -dz / length * spread;
    const z = dx / length * spread;
    return clear([from[0] + x, from[1], from[2] + z], [to[0] + x, to[1], to[2] + z], radius)
      && clear([from[0] - x, from[1], from[2] - z], [to[0] - x, to[1], to[2] - z], radius);
  };
}

/**
 * Bounded visibility search around the envelopes of the bodies lying, `foes` (`sensedObstacle`): from `from` to
 * `to` by each envelope's corners and, where `to` is inside one, by the point where the
 * line straight back from `to`, as a body standing there faces (`facing`, rad), leaves it. A place
 * between a body's limbs is open the way it faces, and no corner sees into it. An envelope is
 * grown by `radius` and by `spread`, so the nearer foot of a walk along its side clears it. Every
 * edge checks every body's actual colliders along the feet's lines `spread` m either side of it
 * (`feetClearance`), at `from`'s height and at the middle and the top of `column` over it: one not clear is
 * no edge, or, `forced`, costs more (`TIGHT`, `OVER`), so a body shut in among bodies lying has a way out. It turns at no
 * point `room` refuses. Null where `to` itself is not clear or no way leads there.
 */
export function groundRoute(
  foes: readonly SensedObstacle[],
  from: Vec3,
  to: Vec3,
  facing: number,
  radius: number,
  column: number,
  spread: number,
  room: (x: number, z: number) => boolean,
  forced: boolean,
): GroundWay | null {
  const line: FootClearance = (a, b, r) => foes.every((foe) => foe.clear(a, b, r));
  const feet = feetClearance(line, spread);
  const lift = (at: Vec3, by: number): Vec3 => [at[0], at[1] + by, at[2]];
  const clear = (sweep: FootClearance, a: Vec3, b: Vec3): boolean =>
    [0, column / 2, column].every((up) => sweep(lift(a, up), lift(b, up), radius));
  const toll = (a: Vec3, b: Vec3): number => clear(feet, a, b) ? 0 : !forced ? Infinity : clear(line, a, b) ? TIGHT : OVER;
  const length = (a: Vec3, b: Vec3): number => hypot(a[0] - b[0], a[2] - b[2]);
  if (!clear(line, to, to)) return null;
  if (clear(feet, from, to)) return { points: [to], cost: length(from, to) };
  const margin = spread + ROUTE_MARGIN;
  const nodes: Vec3[] = [from, to];
  for (const { bounds } of foes) {
    const low = [Infinity, Infinity];
    const high = [-Infinity, -Infinity];
    for (const b of bounds) {
      if (b.kind !== "box") throw new Error("collider bounds must be boxes");
      for (const [i, k] of [[0, 0], [1, 2]] as const) {
        low[i] = Math.min(low[i]!, b.centre[k] - b.size[k] / 2 - radius - margin);
        high[i] = Math.max(high[i]!, b.centre[k] + b.size[k] / 2 + radius + margin);
      }
    }
    for (const x of [low[0]!, high[0]!]) for (const z of [low[1]!, high[1]!]) if (room(x, z)) nodes.push([x, from[1], z]);
    if (to[0] > low[0]! && to[0] < high[0]! && to[2] > low[1]! && to[2] < high[1]!) {
      // How far straight back from `to` the envelope's edge is, along x and along z: the nearer is where the line leaves it.
      const backX = -sin(facing);
      const backZ = -cos(facing);
      const alongX = backX > 0 ? (high[0]! - to[0]) / backX : backX < 0 ? (low[0]! - to[0]) / backX : Infinity;
      const alongZ = backZ > 0 ? (high[1]! - to[2]) / backZ : backZ < 0 ? (low[1]! - to[2]) / backZ : Infinity;
      const out = Math.min(alongX, alongZ);
      const x = to[0] + backX * out;
      const z = to[2] + backZ * out;
      if (room(x, z)) nodes.push([x, from[1], z]);
    }
  }
  const distance = nodes.map(() => Infinity);
  const previous = nodes.map(() => -1);
  const done = nodes.map(() => false);
  distance[0] = 0;
  for (let count = 0; count < nodes.length; count++) {
    let next = -1;
    for (let k = 0; k < nodes.length; k++) if (!done[k] && (next < 0 || distance[k]! < distance[next]!)) next = k;
    if (next < 0 || !Number.isFinite(distance[next]!)) return null;
    if (next === 1) {
      const path: Vec3[] = [];
      for (let k = 1; k !== 0; k = previous[k]!) path.unshift(nodes[k]!);
      return { points: path, cost: distance[1]! };
    }
    done[next] = true;
    for (let k = 0; k < nodes.length; k++) if (!done[k]) {
      const a = nodes[next]!;
      const b = nodes[k]!;
      const bare = distance[next]! + length(a, b);
      // The leg's lines are swept only where it would be the shortest way there without a toll.
      if (bare >= distance[k]!) continue;
      const cost = bare + toll(a, b);
      if (cost < distance[k]!) {
        distance[k] = cost;
        previous[k] = next;
      }
    }
  }
  return null;
}
