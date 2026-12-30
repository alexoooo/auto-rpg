import type { FootClearance, SensedObstacle } from "../obstacle.ts";
import { cos, hypot, sin } from "../../../core/math/real.ts";
import type { Vec3 } from "../../../core/quantity.ts";
import type { SolidSense } from "../../../core/bodies/object-senses.ts";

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

/** A box on the ground round what lies there, grown by what a walk's feet keep from it: its lowest and highest x and z, m. */
interface Envelope {
  readonly low: readonly [number, number];
  readonly high: readonly [number, number];
}

/** The box round one of a body's colliders, as its bounds give it, grown by a foot's `radius` and by `margin` m. */
function envelopeOf(bounds: SolidSense, radius: number, margin: number): Envelope {
  if (bounds.kind !== "box") throw new Error("collider bounds must be boxes");
  const { centre: [x, , z], size: [w, , d] } = bounds;
  return {
    low: [x - w / 2 - radius - margin, z - d / 2 - radius - margin],
    high: [x + w / 2 + radius + margin, z + d / 2 + radius + margin],
  };
}

/** The box round all of `boxes`. */
const around = (boxes: readonly Envelope[]): Envelope => ({
  low: [Math.min(...boxes.map(({ low }) => low[0])), Math.min(...boxes.map(({ low }) => low[1]))],
  high: [Math.max(...boxes.map(({ high }) => high[0])), Math.max(...boxes.map(({ high }) => high[1]))],
});

/** What a way past a body lying goes round: the envelopes it is given, of the boxes round its colliders (`envelopeOf`). */
interface Round {
  readonly label: string;
  readonly envelopes: (colliders: readonly Envelope[]) => readonly Envelope[];
  /** Whether a way may turn at a corner inside another envelope: of many that overlap, those outside them all are enough. */
  readonly inside: boolean;
  /** Whether a way costs the turn onto it from the way the body walks already (`WayRules.begins`). */
  readonly turns: boolean;
}

/**
 * **What a way past a body lying goes round** (`groundRoute`): one box round all of it, alone or with the turn onto a way
 * counted, or a box round each of its limbs.
 */
export const ROUNDS = {
  body: { label: "All of it", envelopes: (colliders) => [around(colliders)], inside: true, turns: false },
  steady: { label: "All of it, a turn off its way counted", envelopes: (colliders) => [around(colliders)], inside: true, turns: true },
  limbs: { label: "Each limb", envelopes: (colliders) => colliders, inside: false, turns: false },
} as const satisfies Readonly<Record<string, Round>>;

/** What a way goes round, by name (`ROUNDS`). */
export type RoundName = keyof typeof ROUNDS;

/** Whether (`x`, `z`) is inside `envelope`. */
const inside = ({ low, high }: Envelope, x: number, z: number): boolean => x > low[0] && x < high[0] && z > low[1] && z < high[1];

/**
 * Where the line from `to` along (`dirX`, `dirZ`) leaves `envelope`, which it is inside of: how far along x and along z its
 * edge is, the nearer.
 */
function leaves({ low, high }: Envelope, to: Vec3, dirX: number, dirZ: number): readonly [number, number] {
  const alongX = dirX > 0 ? (high[0] - to[0]) / dirX : dirX < 0 ? (low[0] - to[0]) / dirX : Infinity;
  const alongZ = dirZ > 0 ? (high[1] - to[2]) / dirZ : dirZ < 0 ? (low[1] - to[2]) / dirZ : Infinity;
  const out = Math.min(alongX, alongZ);
  return [to[0] + dirX * out, to[2] + dirZ * out];
}

/**
 * A leg a search has met, from the point `by` to the point `to`: `begun` m from the start where it begins, `cost` m where it
 * ends, and `least` m to the goal at best.
 */
interface Leg {
  readonly by: number;
  readonly begun: number;
  readonly to: number;
  readonly cost: number;
  readonly least: number;
  /** Whether `cost` has its toll in it. */
  readonly tolled: boolean;
}

/**
 * Whether a search takes `a` before `b`: the one that may reach the goal soonest, and of equals the shorter so far, then the
 * one begun soonest, then the one from the point named first. So of two ways as long, always the same one is found.
 */
function sooner(a: Leg, b: Leg): boolean {
  if (a.least !== b.least) return a.least < b.least;
  if (a.cost !== b.cost) return a.cost < b.cost;
  return a.begun !== b.begun ? a.begun < b.begun : a.by < b.by;
}

/** What a way keeps (`groundRoute`): the same for every way of one body among the same bodies lying. */
export interface WayRules {
  /** A foot's radius, how high over the ground it is kept clear, and how far either side of the way it stands, m. */
  readonly radius: number;
  readonly column: number;
  readonly spread: number;
  /** Whether the body has room at a ground point: a way turns at none without. */
  readonly room: (x: number, z: number) => boolean;
  /** What a way goes round (`ROUNDS`). */
  readonly round: RoundName;
  /** What setting off toward a ground point costs besides the way there, m. */
  readonly begins: (x: number, z: number) => number;
}

/**
 * Bounded visibility search around the envelopes of the bodies lying, `foes` (`sensedObstacle`), each all of a body or one
 * limb (`WayRules.round`): from `from`, setting off as dear as it is (`WayRules.begins`), to `to` by each envelope's
 * corners and, where `to` is inside one, by the point where the line straight
 * back from `to`, as a body standing there faces (`facing`, rad), leaves it. A place between a body's
 * limbs is open the way it faces, and no corner of the whole body's sees into it. An envelope is
 * grown by the foot's radius and by its spread, so the nearer foot of a walk along its side clears it. Every
 * edge checks every body's actual colliders along the feet's lines either side of it
 * (`feetClearance`), at `from`'s height and at the middle and the top of the column over it: one not clear is
 * no edge, or, `forced`, costs more (`TIGHT`, `OVER`), so a body shut in among bodies lying has a way out. The leg that may
 * reach `to` soonest is checked first, and only legs that come up are checked. Null where `to` itself is not clear or no way
 * leads there.
 */
export function groundRoute(
  foes: readonly SensedObstacle[],
  from: Vec3,
  to: Vec3,
  facing: number,
  forced: boolean,
  { radius, column, spread, room, round, begins }: WayRules,
): GroundWay | null {
  const line: FootClearance = (a, b, r) => foes.every((foe) => foe.clear(a, b, r));
  const feet = feetClearance(line, spread);
  const lift = (at: Vec3, by: number): Vec3 => [at[0], at[1] + by, at[2]];
  const clear = (sweep: FootClearance, a: Vec3, b: Vec3): boolean =>
    [0, column / 2, column].every((up) => sweep(lift(a, up), lift(b, up), radius));
  const toll = (a: Vec3, b: Vec3): number => clear(feet, a, b) ? 0 : !forced ? Infinity : clear(line, a, b) ? TIGHT : OVER;
  const length = (a: Vec3, b: Vec3): number => hypot(a[0] - b[0], a[2] - b[2]);
  if (!clear(line, to, to)) return null;
  if (clear(feet, from, to)) return { points: [to], cost: length(from, to) + begins(to[0], to[2]) };
  const rule: Round = ROUNDS[round];
  const margin = spread + ROUTE_MARGIN;
  const envelopes = foes.flatMap(({ bounds }) => rule.envelopes(bounds.map((one) => envelopeOf(one, radius, margin))));
  const nodes: Vec3[] = [from, to];
  const turn = (x: number, z: number): void => {
    if (room(x, z)) nodes.push([x, from[1], z]);
  };
  for (const envelope of envelopes) {
    const { low, high } = envelope;
    for (const x of [low[0], high[0]]) for (const z of [low[1], high[1]]) {
      if (rule.inside || !envelopes.some((other) => inside(other, x, z))) turn(x, z);
    }
    if (inside(envelope, to[0], to[2])) turn(...leaves(envelope, to, -sin(facing), -cos(facing)));
  }
  // The legs met and not yet taken, the soonest (`sooner`) last.
  const legs: Leg[] = [];
  const meet = (leg: Leg): void => {
    let at = legs.length;
    legs.push(leg);
    while (at > 0 && sooner(legs[at - 1]!, leg)) {
      legs[at] = legs[at - 1]!;
      at--;
    }
    legs[at] = leg;
  };
  const previous = nodes.map(() => -1);
  const leave = (by: number, cost: number): void => {
    for (let k = 1; k < nodes.length; k++) if (previous[k]! < 0) {
      const [x, , z] = nodes[k]!;
      const there = cost + length(nodes[by]!, nodes[k]!) + (by === 0 ? begins(x, z) : 0);
      meet({ by, begun: cost, to: k, cost: there, least: there + length(nodes[k]!, to), tolled: false });
    }
  };
  leave(0, 0);
  for (let leg = legs.pop(); leg; leg = legs.pop()) {
    if (previous[leg.to]! >= 0) continue;
    const extra = leg.tolled ? 0 : toll(nodes[leg.by]!, nodes[leg.to]!);
    if (extra > 0) {
      if (extra < Infinity) meet({ ...leg, cost: leg.cost + extra, least: leg.least + extra, tolled: true });
      continue;
    }
    previous[leg.to] = leg.by;
    if (leg.to !== 1) {
      leave(leg.to, leg.cost);
      continue;
    }
    const path: Vec3[] = [];
    for (let k = 1; k !== 0; k = previous[k]!) path.unshift(nodes[k]!);
    return { points: path, cost: leg.cost };
  }
  return null;
}
