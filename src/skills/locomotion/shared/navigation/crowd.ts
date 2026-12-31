import type { GaitLimits } from "../../../framework/locomotion-part.ts";
import { stoppingWithin } from "../travel.ts";
import { cos, hypot, sin } from "../../../../core/math/real.ts";
import { gaitPace } from "../../../../control/balance/walk-envelope.ts";
import { bodyClearance, sensedHeights } from "./sensed-bounds.ts";
import type { GroundPoint } from "../../../framework/movement.ts";
import type { SolidSense } from "../../../../core/bodies/object-senses.ts";
import { liesInTheWay, type Senses } from "../../../../core/bodies/senses.ts";

/**
 * How a body keeps clear of its own side's standing bodies and every fallen one (`crowdWalk`,
 * `fallenSolids`); navigation
 * preferences, not anatomy:
 *
 * - `margin`, m: the room it keeps between its own clearance and another standing body's;
 * - `horizon`, s: how far ahead it judges where a walk takes it at least, in `samples` steps, and
 *   farther, at as fine a step, where it takes longer to stop;
 * - `turns`: the candidate ways, in sixteenths of a turn either side of the way its route asks;
 * - `left`, (m/s)² a rad: what turning to its left costs over turning to its right, so that two bodies
 *   that meet both pass the same side;
 * - `conflict`, (m/s)²: what a walk that comes within another's room inside the horizon costs, the
 *   sooner the more;
 * - `near`, m: how far past both bodies' reach in the horizon another body is looked at at all;
 * - `reach`, m: how far a fallen body's parts reach past their centres; `grid`, m: the step its
 *   footprint is rounded out to; `settled`, m: how far a fallen body's centre goes from where its
 *   footprint was taken before it is taken afresh, so a body twitching where it lies changes no
 *   route.
 */
export const CROWD = Object.freeze({
  margin: .15,
  horizon: 2,
  samples: 20,
  turns: 6,
  left: .05,
  conflict: 100,
  near: 1,
  reach: .15,
  grid: .1,
  settled: .3,
});

/** What crowd steering reads of a view: its centre and velocity, and what its senses carry. */
interface CrowdView {
  readonly legs: {
    readonly centre: { readonly x: number; readonly y: number; readonly z: number };
    readonly velocity: { readonly x: number; readonly z: number };
  };
  readonly senses: Pick<Senses, "side" | "others">;
}

/** A standing body of the walker's side as it is judged: where it is, how it goes, and the room it takes, m. */
interface Neighbour {
  readonly x: number;
  readonly z: number;
  readonly vx: number;
  readonly vz: number;
  readonly room: number
}

/** The walk chosen and whether the crowd held it back from the walk asked. */
interface CrowdWalk {
  /** The ground velocity, m/s. */
  readonly x: number;
  readonly z: number;
  /** Whether another body of its side kept it from the walk asked, as its gait takes it: slower, turned, or with none clear. */
  readonly held: boolean;
}

type Other = Senses["others"][number];

/**
 * `read` of a sensed body, kept while the body keeps its observation time (`BodySense.time`), so a mind that asks many times in a
 * step reads it once. A body with no observation time is read at every ask.
 */
function onceSensed<T>(read: (other: Other) => T): (other: Other) => T {
  const kept = new WeakMap<Other, { time: number; value: T }>();
  return (other) => {
    if (other.time === undefined) return read(other);
    const found = kept.get(other);
    if (found && found.time === other.time) return found.value;
    const value = read(other);
    if (found) {
      found.time = other.time;
      found.value = value;
    } else kept.set(other, { time: other.time, value });
    return value;
  };
}

/** How far a body's parts reach about its centre of mass across the ground, m: its trunk's clearance, or farther where a part is. */
const reachOf = onceSensed((other) => {
  let most = bodyClearance(other.spec);
  for (const segment of other.segments.values()) {
    most = Math.max(most, hypot(segment.centre.x - other.centre.x, segment.centre.z - other.centre.z));
  }
  return most;
});

/**
 * The ground a fallen body lies on now, m: the box about its parts' centres, `CROWD.reach` wider, rounded out to `CROWD.grid`,
 * spanning its sensed colliders' height; null for one with no part or no collider sensed.
 */
const footprintOf = onceSensed((other) => {
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const segment of other.segments.values()) {
    minX = Math.min(minX, segment.centre.x);
    maxX = Math.max(maxX, segment.centre.x);
    minZ = Math.min(minZ, segment.centre.z);
    maxZ = Math.max(maxZ, segment.centre.z);
  }
  const { low, high } = sensedHeights(other);
  if (!Number.isFinite(minX) || !Number.isFinite(low)) return null;
  const g = CROWD.grid;
  return {
    x0: Math.floor((minX - CROWD.reach) / g) * g,
    x1: Math.ceil((maxX + CROWD.reach) / g) * g,
    y0: low,
    y1: high,
    z0: Math.floor((minZ - CROWD.reach) / g) * g,
    z1: Math.ceil((maxZ + CROWD.reach) / g) * g,
  };
});

/**
 * Where a walker keeps each fallen body lying (`fallenSolids`), by id: its
 * footprint's least and most x and z, m, and where its centre of mass was when the footprint was
 * taken afresh. Its state (`src/core/state.ts`), a new one each step (`lyingNow`).
 */
export type FallenMemory = ReadonlyMap<string, Lying>;
interface Lying {
  readonly x0: number;
  readonly x1: number;
  readonly y0: number;
  readonly y1: number;
  readonly z0: number;
  readonly z1: number;
  readonly x: number;
  readonly z: number;
}

/**
 * The footprint of each fallen body of either side, down or out of the fight and in the way (`liesInTheWay`), as `senses`
 * show it now, `was` being what was kept of them (`footprintOf`).
 * It writes nothing of `was`: whoever steps keeps the answer for the next step, and whoever only asks lets it go.
 *
 * A footprint grows from the one kept to take in where the parts lie now, so a body twitching where it lies comes to one footprint
 * that holds; it is taken afresh once the body's centre is more than `CROWD.settled` from where it was when last taken, and
 * forgotten once the body is up.
 */
export function lyingNow(senses: Pick<Senses, "others">, was: FallenMemory): FallenMemory {
  let now: Map<string, Lying> | null = null;
  for (const other of senses.others) {
    if (!liesInTheWay(other)) continue;
    const lies = footprintOf(other);
    if (!lies) continue;
    const { x0, x1, y0, y1, z0, z1 } = lies;
    const kept = was.get(other.id);
    (now ??= new Map()).set(other.id, kept && hypot(other.centre.x - kept.x, other.centre.z - kept.z) <= CROWD.settled ? {
      x0: Math.min(kept.x0, x0),
      x1: Math.max(kept.x1, x1),
      y0: Math.min(kept.y0, y0),
      y1: Math.max(kept.y1, y1),
      z0: Math.min(kept.z0, z0),
      z1: Math.max(kept.z1, z1),
      x: kept.x,
      z: kept.z,
    } : { x0, x1, y0, y1, z0, z1, x: other.centre.x, z: other.centre.z });
  }
  return now ?? (was.size ? new Map() : was);
}

/** Each body of `lying` but `exempt` as a fixed solid a route keeps clear of. None where none lies. */
export function lyingSolids(lying: FallenMemory, exempt: string | null): readonly SolidSense[] {
  let solids: SolidSense[] | null = null;
  for (const [id, { x0, x1, y0, y1, z0, z1 }] of lying) {
    if (id === exempt) continue;
    (solids ??= []).push({
      name: `fallen:${id}`,
      kind: "box",
      centre: [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2],
      size: [x1 - x0, y1 - y0, z1 - z0],
    });
  }
  return solids ?? NONE;
}

/** The fallen bodies `senses` show but `exempt` (`lyingNow`), as solids (`lyingSolids`). */
export const fallenSolids = (senses: Pick<Senses, "others">, exempt: string | null, was: FallenMemory): readonly SolidSense[] =>
  lyingSolids(lyingNow(senses, was), exempt);
const NONE: readonly SolidSense[] = Object.freeze([]);

/**
 * **A walk that keeps clear of its own side's standing bodies**: of the walks that go the way `want`
 * asks (a ground velocity, m/s) or turned from it by up to `CROWD.turns` sixteenths of a turn either
 * side, or none, the one nearest `want` that keeps `CROWD.margin` clear of every such body over
 * the next `CROWD.horizon` s, or the time it takes to stop, if longer; with none clear, the one
 * that comes within another's room the latest.
 *
 * - **Where a walk takes the body** is judged from its velocity now, not from the walk asked: its
 *   velocity changes toward the walk no faster than its gait stops within `CROWD.margin` (`Locomotion.stops`), so a
 *   body still going one way sweeps that way while it brakes.
 * - **Each walk is as fast** as `want`, no faster than its gait holds that way from `heading`
 *   (`gaitPace` on its envelope), and no faster than it stops from before another body ahead of
 *   it on that way, at its gait's stopping rate, plus that body's own speed away.
 * - **Another body** goes on at its velocity now. A body already within another's room may move
 *   away from it. A body behind it, on the way it is asked, it leaves to give way: in a queue the
 *   one behind waits, and the one in front goes on.
 *
 * It reads one sensed moment, the same for every mind of the fight, and no other body's choice, so
 * two bodies that meet decide alike in either order, each passing to its right (`CROWD.left`).
 * Null where no body of its side is near enough to matter: `want` as it is.
 */
export function crowdWalk(view: CrowdView, radius: number, heading: number, want: GroundPoint, gait: GaitLimits): CrowdWalk | null {
  // It keeps `CROWD.margin` clear, so it is braked as to stop within that margin, at the slowest of
  // its gait's stretches (`stoppingWithin`).
  const { centre, velocity } = view.legs;
  const { side, others } = view.senses;
  const stopping = gait.stops.length ? Math.min(...gait.stops.map((stop) => stoppingWithin(stop, CROWD.margin))) : 0;
  const speed = hypot(want.x, want.z);
  const going = hypot(velocity.x, velocity.z);
  // It looks as far ahead as it takes to stop from the speed it goes, at least `CROWD.horizon`.
  const H = stopping > 0 ? Math.max(CROWD.horizon, going / stopping) : CROWD.horizon;
  const samples = Math.ceil(H * CROWD.samples / CROWD.horizon);
  let near: Neighbour[] | null = null;
  for (const other of others) {
    if (other.side !== side || other.out || other.down) continue;
    // A body behind it on the way it is asked is the one to give way: it keeps clear of this one.
    if ((other.centre.x - centre.x) * want.x + (other.centre.z - centre.z) * want.z < 0) continue;
    const room = radius + reachOf(other) + CROWD.margin;
    const w = hypot(other.velocity.x, other.velocity.z);
    if (hypot(other.centre.x - centre.x, other.centre.z - centre.z) > room + (Math.max(speed, going) + w) * H + CROWD.near) continue;
    (near ??= []).push({ x: other.centre.x, z: other.centre.z, vx: other.velocity.x, vz: other.velocity.z, room });
  }
  if (!near) return null;
  /** When a walk at (`cx`, `cz`) first comes deeper within another's room, s from now; Infinity, never inside the horizon. */
  const conflict = (cx: number, cz: number): number => {
    const dt = H / samples;
    let px = centre.x;
    let pz = centre.z;
    let vx = velocity.x;
    let vz = velocity.z;
    const last = near!.map((n) => hypot(n.x - px, n.z - pz));
    for (let k = 1; k <= samples; k++) {
      const ax = cx - vx;
      const az = cz - vz;
      const change = hypot(ax, az);
      const most = stopping * dt;
      if (change > most) {
        vx += ax * most / change;
        vz += az * most / change;
      } else {
        vx = cx;
        vz = cz;
      }
      px += vx * dt;
      pz += vz * dt;
      const t = k * dt;
      for (let j = 0; j < near!.length; j++) {
        const n = near![j]!;
        const d = hypot(n.x + n.vx * t - px, n.z + n.vz * t - pz);
        if (d < n.room && d < last[j]!) return t;
        last[j] = d;
      }
    }
    return Infinity;
  };
  /** How fast a walk the unit way (`ux`, `uz`) may go with no body near: `want`'s speed, and what its gait holds that way. */
  const free = (ux: number, uz: number): number => {
    if (!gait.envelope) return speed;
    const forward = ux * sin(heading) + uz * cos(heading);
    const right = ux * cos(heading) - uz * sin(heading);
    return Math.min(speed, gaitPace(gait.envelope, forward, right, gait.turnsOnto));
  };
  /** How fast a walk the unit way (`ux`, `uz`) may go: as `free`, and no faster than it stops from before each body ahead. */
  const fastest = (ux: number, uz: number): number => {
    let most = free(ux, uz);
    for (const n of near!) {
      const dx = n.x - centre.x;
      const dz = n.z - centre.z;
      const along = dx * ux + dz * uz;
      const across = Math.abs(dx * uz - dz * ux);
      if (along <= 0 || across >= n.room) continue;
      const gap = Math.max(0, along - Math.sqrt(n.room * n.room - across * across));
      most = Math.min(most, Math.max(0, Math.sqrt(2 * stopping * gap) + n.vx * ux + n.vz * uz));
    }
    return most;
  };
  const wx = speed > 0 ? want.x / speed : 0;
  const wz = speed > 0 ? want.z / speed : 0;
  let best = { x: 0, z: 0, cost: Infinity };
  const consider = (cx: number, cz: number, turned: number): void => {
    const miss = hypot(cx - want.x, cz - want.z);
    const kept = miss * miss + (turned < 0 ? -turned * CROWD.left : 0);
    // A conflict only adds to the cost: a walk that costs the best's without one is not tried.
    if (!(kept < best.cost)) return;
    const when = conflict(cx, cz);
    const cost = kept + (when === Infinity ? 0 : CROWD.conflict * (1 + (H - when) / H));
    if (cost < best.cost) best = { x: cx, z: cz, cost };
  };
  if (speed > 0) for (let k = 0; k <= 2 * CROWD.turns; k++) {
    // 0, then a sixteenth right, a sixteenth left, two right, ...: right before left at each angle.
    const turned = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * Math.PI / 8;
    const c = cos(turned);
    const s = sin(turned);
    // Turned right by `turned` about up: forward (x, z) goes to (x cos + z sin, z cos - x sin).
    const ux = wx * c + wz * s;
    const uz = wz * c - wx * s;
    const most = fastest(ux, uz);
    if (most > 0) consider(ux * most, uz * most, turned);
  }
  consider(0, 0, 0);
  // Held where the walk chosen is not the one its gait takes the way asked with no body near.
  const straight = speed > 0 ? free(wx, wz) : 0;
  const held = best.x !== wx * straight || best.z !== wz * straight;
  return { x: best.x, z: best.z, held };
}
