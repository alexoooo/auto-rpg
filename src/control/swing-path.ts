/** A swing's way along its path, by its progress in time (`swingProgressToRef`). */
import type { Vector3 } from "../core/math/vector.ts";
import { hypot } from "../core/math/real.ts";

/**
 * The peak of a swing's acceleration along its path, as a multiple of the way over the time squared: minimum jerk's (`swingProgressToRef`).
 */
export const SWING_PEAK = 10 / Math.sqrt(3);

/**
 * **A swing's progress** at `tau`, its share of the swing's time, into `out`: x the share of the
 * way, y its rate per share of the time, z that rate's. Minimum jerk, 10 tau^3 - 15 tau^4 + 6 tau^5
 * (Flash and Hogan 1985), whose acceleration peaks at 5.77 times the way over the time squared.
 */
export function swingProgressToRef(tau: number, out: Vector3): Vector3 {
  if (tau >= 1) return out.set(1, 0, 0);
  return out.set(
    tau * tau * tau * (10 - 15 * tau + 6 * tau * tau),
    30 * tau * tau * (1 - tau) * (1 - tau),
    60 * tau * (1 - tau) * (1 - 2 * tau),
  );
}

/** Minimum jerk's way at `s` of its time, its rate's own way: the integral of 10 s^3 - 15 s^4 + 6 s^5 from 0 to `s`. */
const easedWay = (s: number): number => s * s * s * s * (2.5 - 3 * s + s * s);

/**
 * **A launched swing's progress** at `tau`, its share of the launch and the swing together, into
 * `out` as `swingProgressToRef` gives it: its rate rising as minimum jerk's way does to its peak at
 * `peak` of the time, then falling as it over the rest, so that the brake is spread over all that
 * follows the peak, where minimum jerk's is as hard as its throw. A person's swing brakes over its
 * whole second half and more, its throw made in the double support (Winter 1991, "The
 * Biomechanics and Motor Control of Human Gait").
 */
export function launchedProgressToRef(tau: number, peak: number, out: Vector3): Vector3 {
  if (tau <= 0) return out.set(0, 0, 0);
  if (tau >= 1) return out.set(1, 0, 0);
  if (tau <= peak) {
    const x = tau / peak;
    return out.set(2 * peak * easedWay(x), 2 * eased(x), 60 * x * x * (1 - x) * (1 - x) / peak);
  }
  const y = (tau - peak) / (1 - peak);
  return out.set(peak + 2 * (1 - peak) * (y - easedWay(y)), 2 * (1 - eased(y)), -60 * y * y * (1 - y) * (1 - y) / (1 - peak));
}

/** A swing as its progress reads it: its time, s, and the double support before its lift and its peak, where launched. */
export interface Timed {
  readonly seconds: number;
  /** How long the foot had been in the air as its step began, s (`WalkSwing.aloft`): its path began then. */
  readonly aloft?: number;
  readonly transfer?: number;
  readonly peak?: number;
}

/** A swing's whole time, s: its own and, begun in the air (`Timed.aloft`), what it had flown before it. */
export const wholeSeconds = (swing: Timed): number => (swing.aloft ?? 0) + swing.seconds;

/** A swing's time since its foot lifted, s, `time` s into its step. */
export const sinceLifted = (swing: Timed, time: number): number => (swing.aloft ?? 0) + time;

/**
 * **A swing's way along its path** at `time` s after its lift, into `out`: x its share of the way
 * from where the foot lifted, y its rate per second and z that rate's. A launched swing
 * (`Timed.peak`, with a double support) began its progress as the double support did, the foot's
 * way to the lift made turning up about its front edge (`launchToRef`): its path from the lift is the rest
 * of that progress, as a share of what was left. Any other's is minimum jerk over its time.
 */
export function swingWayToRef(swing: Timed, time: number, out: Vector3): Vector3 {
  const T = wholeSeconds(swing);
  const launch = swing.peak === undefined ? 0 : swing.transfer ?? 0;
  if (launch <= 0) {
    swingProgressToRef(Math.min(1, sinceLifted(swing, time) / T), out);
    return out.set(out.x, out.y / T, out.z / (T * T));
  }
  const total = launch + T;
  const lifted = launchedProgressToRef(launch / total, swing.peak!, out).x;
  launchedProgressToRef(Math.min(1, (launch + time) / total), swing.peak!, out);
  const left = 1 - lifted;
  return out.set((out.x - lifted) / left, out.y / (total * left), out.z / (total * total * left));
}

/**
 * **A launched swing's launch** `held` s into its double support (`swingWayToRef`), into `out`: x
 * its share of the whole way from where the foot stood, y its rate per second and z that rate's;
 * none, a swing not launched.
 */
export function launchToRef(swing: Timed, held: number, out: Vector3): Vector3 {
  const launch = swing.peak === undefined ? 0 : swing.transfer ?? 0;
  if (launch <= 0) return out.set(0, 0, 0);
  const total = launch + swing.seconds;
  launchedProgressToRef(Math.min(held, launch) / total, swing.peak!, out);
  return out.set(out.x, out.y / total, out.z / (total * total));
}

/**
 * How a swing's path bows clear of the bearing sole (`swingBowToRef`): `aside` how far, m, as the
 * world's (x, z), at `at` of the way, or `timed`, of the swing's time, rising from nothing at either end as minimum jerk does.
 */
export interface SwingBow {
  readonly aside: [number, number];
  at: number;
  timed: boolean;
}

/** A `SwingBow` that bends nothing. */
export const makeSwingBow = (): SwingBow => ({ aside: [0, 0], at: 0.5, timed: false });

/** How near either end of the way a bow's peak may be: nearer, the way to it is too short to bend smoothly. */
const BOW_END = 0.1;

/** How many points of the way, from `BOW_END` of it to as near its end, a bow reads against the bearing sole's box. */
const BOW_SAMPLES = 16;

/** Minimum jerk's share of a way at `s` of its time (`swingProgressToRef`). */
const eased = (s: number): number => s * s * s * (10 - 15 * s + 6 * s * s);

/**
 * How far a point of a swing's way at (`across`, `along`) from the bearing sole's middle, in the
 * box's frame, goes along the bow's bend to leave the box of half-width `clear` and half-length
 * `reach`: out through its side on the swinging foot's own side (`nc` of the bend across), or
 * through the end face the bend is toward (`end`, `na` of it along) if that is first. 0 outside.
 */
function wayOut(across: number, along: number, clear: number, reach: number, end: number, nc: number, na: number): number {
  if (across <= -clear || across >= clear || along <= -reach || along >= reach) return 0;
  const way = (clear - across) / nc;
  return na === 0 ? way : Math.min(way, (reach - end * along) / (end * na));
}

/**
 * **A swing's bow**, into `out`: the path from `from` to `to` bent aside where it passes through
 * the box about the bearing sole that the swinging sole's middle keeps out of (`clearAcross`,
 * `clearAlong`): `bearer` its middle, `front` and `heel` its ends' middles, `reach` the box's
 * half-length along the sole and `clear` its half-width across. The bend is nothing at either end,
 * where the feet stand as they do, and rises to its peak, at the middle of the way's run through
 * the box, as minimum jerk, so that the path is as smooth as its way. It bends out across to the
 * swinging foot's own side, `side` (unit, world x and z), when the landing is out there; else
 * toward the box's corner on that side at the end the landing is toward, so that a foot crossing
 * behind the bearing leg rounds its heel: by as much as takes every point of the way read in the
 * box out of it, each by the bend's share there, less what the way's ends lend the point between
 * them (`wayOut`). A foot that stands in the box, or lands on the sole's face, is in it by right,
 * where the bend is nothing: the bow owes only what the way between the ends adds, or a hair of
 * the landing's in the box asks a bend of metres.
 *
 * With `timed`, the swing whose path it is, the bend rises and falls by the swing's time, and the way is read where the foot is at
 * even times (`swingWayToRef`), between the same ends. By the way, itself minimum jerk of the time, the bend is eased twice: early
 * in a swing next to none of it is there, and a little owed asks it metres high. `work` carries nothing between calls.
 */
export function swingBowToRef(
  from: Vector3, to: readonly [number, number], bearer: Vector3, front: Vector3, heel: Vector3, reach: number, clear: number,
  side: readonly [number, number], timed: Timed | null, work: Vector3, out: SwingBow,
): void {
  const dx = to[0] - from.x;
  const dz = to[1] - from.z;
  const lx = front.x - heel.x;
  const lz = front.z - heel.z;
  const long = hypot(lx, lz);
  out.aside[0] = 0;
  out.aside[1] = 0;
  out.at = 0.5;
  out.timed = timed !== null;
  if (long < 1e-6) return;
  const ax = lx / long;
  const az = lz / long;
  let cx = az;
  let cz = -ax;
  if (cx * side[0] + cz * side[1] < 0) {
    cx = -cx;
    cz = -cz;
  }
  const tx = to[0] - bearer.x;
  const tz = to[1] - bearer.z;
  const end = tx * cx + tz * cz >= clear ? 0 : tx * ax + tz * az < 0 ? -1 : 1;
  const nc = end === 0 ? 1 : clear / hypot(clear, reach);
  const na = end === 0 ? 0 : end * reach / hypot(clear, reach);
  const fx = from.x - bearer.x;
  const fz = from.z - bearer.z;
  const lent = wayOut(fx * cx + fz * cz, fx * ax + fz * az, clear, reach, end, nc, na);
  const lands = wayOut(tx * cx + tz * cz, tx * ax + tz * az, clear, reach, end, nc, na);
  const step = (1 - 2 * BOW_END) / (BOW_SAMPLES - 1);
  // The share of the way the foot has gone at `v`, a share of it or of the time; none, which owes nothing, nearer an end than is read.
  const goneAt = (v: number): number => {
    if (!timed) return v;
    const u = swingWayToRef(timed, v * wholeSeconds(timed) - (timed.aloft ?? 0), work).x;
    return u < BOW_END || u > 1 - BOW_END ? 0 : u;
  };
  let first = -1;
  let last = -1;
  for (let k = 0; k < BOW_SAMPLES; k++) {
    const u = goneAt(BOW_END + step * k);
    const px = fx + dx * u;
    const pz = fz + dz * u;
    if (wayOut(px * cx + pz * cz, px * ax + pz * az, clear, reach, end, nc, na) <= lent * (1 - u) + lands * u) continue;
    if (first < 0) first = k;
    last = k;
  }
  if (first < 0) return;
  const at = BOW_END + step * (first + last) / 2;
  let most = 0;
  for (let k = first; k <= last; k++) {
    const v = BOW_END + step * k;
    const u = goneAt(v);
    const px = fx + dx * u;
    const pz = fz + dz * u;
    const owed = wayOut(px * cx + pz * cz, px * ax + pz * az, clear, reach, end, nc, na) - lent * (1 - u) - lands * u;
    if (owed <= 0) continue;
    const bend = owed / eased(v <= at ? v / at : (1 - v) / (1 - at));
    if (bend > most) most = bend;
  }
  out.at = at;
  out.aside[0] = (cx * nc + ax * na) * most;
  out.aside[1] = (cz * nc + az * na) * most;
}

/**
 * **A swing's path**: the sole's middle from `from` to `to` by `u` of the way (`swingProgressToRef`),
 * lifted `lift` m by the quartic 16 tau^2 (1 - tau)^2 of `tau`, its share of the swing's `T` s, and
 * bowed `bow` aside, by minimum jerk of the way, or of the time (`SwingBow.timed`), to the bow's peak and from it: into `point`, with
 * its velocity into `velocity` and its acceleration into `accel` from the way's rates `du` and
 * `ddu`, per second. `work` carries nothing between calls. The path keeps the height the foot left
 * at; the swing carries its sole's lowest corner from there to the ground (`swingFoot`).
 */
export function swingPathToRef(
  from: Vector3, to: readonly [number, number], lift: number, bow: SwingBow, tau: number, T: number, u: number, du: number, ddu: number,
  point: Vector3, velocity: Vector3, accel: Vector3, work: Vector3,
): void {
  const dx = to[0] - from.x;
  const dz = to[1] - from.z;
  const bump = 16 * tau * tau * (1 - tau) * (1 - tau);
  const dbump = 32 * tau * (1 - tau) * (1 - 2 * tau) / T;
  const ddbump = tau < 1 ? 32 * (1 - 6 * tau + 6 * tau * tau) / (T * T) : 0;
  // The bow's share of its height, by the share gone, of the way or the time, to its peak or from it, and that share's rates by it.
  const gone = bow.timed ? tau : u;
  const rate = bow.timed ? 1 / T : du;
  const gain = bow.timed ? 0 : ddu;
  const rising = gone <= bow.at;
  const span = rising ? bow.at : 1 - bow.at;
  const s = rising ? gone / span : (1 - gone) / span;
  swingProgressToRef(s, work);
  const q = work.x;
  const dq = (rising ? 1 : -1) * work.y / span;
  const ddq = work.z / (span * span);
  const [bx, bz] = bow.aside;
  const ddb = ddq * rate * rate + dq * gain;
  point.set(from.x + dx * u + bx * q, from.y + lift * bump, from.z + dz * u + bz * q);
  velocity.set(dx * du + bx * dq * rate, lift * dbump, dz * du + bz * dq * rate);
  accel.set(dx * ddu + bx * ddb, lift * ddbump, dz * ddu + bz * ddb);
}

/** How many even parts of a swing's time its path's acceleration is read at (`askedWay`). */
const ASK_PARTS = 32;

/**
 * **The straight way that asks as much** of a swinging foot as its path from `from` to `to`, m, begun at rest and bowed `bow` aside
 * by its time: what a swing's least time is reckoned on (`swingWaySeconds`). The way itself where the path is straight, and never
 * less. The scratches carry nothing between calls.
 */
export function askedWay(
  from: Vector3, to: readonly [number, number], bow: SwingBow, progress: Vector3, point: Vector3, velocity: Vector3, accel: Vector3,
): number {
  const way = hypot(to[0] - from.x, to[1] - from.z);
  if (bow.aside[0] === 0 && bow.aside[1] === 0) return way;
  let most = 0;
  for (let k = 0; k <= ASK_PARTS; k++) {
    const tau = k / ASK_PARTS;
    swingProgressToRef(tau, progress);
    swingPathToRef(from, to, 0, bow, tau, 1, progress.x, progress.y, progress.z, point, velocity, accel, progress);
    most = Math.max(most, hypot(accel.x, accel.z));
  }
  return Math.max(way, most / SWING_PEAK);
}
