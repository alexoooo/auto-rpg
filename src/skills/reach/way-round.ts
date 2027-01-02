import type { BodyView } from "../../control/body.ts";
import { effectorFreedoms } from "../../control/effectors.ts";
import { chainTo, pointAtToRef } from "../../control/kinematics.ts";
import { rigidPoints } from "../../core/bodies/build/rigid.ts";
import { channelName } from "../../core/bodies/muscle/driver.ts";
import { attachment, type ReadBody, type ReadSegment } from "../../core/bodies/read-body.ts";
import { referencePointToRef } from "../../core/bodies/read-motion.ts";
import type { ShapeSpec } from "../../core/bodies/spec/body.ts";
import { carriedAt } from "../../core/bodies/spec/body.ts";
import { boxCorners } from "../../core/bodies/spec/geometry.ts";
import { convexHull } from "../../core/bodies/spec/hull.ts";
import { scale } from "../../core/bodies/spec/vec.ts";
import { Vector3 } from "../../core/math/vector.ts";
import { segmentDistanceSquared } from "../../core/math/segment.ts";
import type { Vec3 } from "../../core/quantity.ts";
import type { RoundState, WayRound } from "../framework/arm-way.ts";

/** How many places along a way, and along what is held, are looked at. */
const PLACES = 10;
const ALONG = 6;
/** How much deeper into the body than it lies now a way may take what is held, m: what flesh gives and a servo strays. */
const SLACK = .015;
/** How near a place an arm is there, rad, the furthest of its freedoms. */
const THERE = .35;
/** How far off the body the way on from a place on the way round keeps what is held, m: an arm's freedoms do not all get there together. */
const ROOM = .03;
/** An arm is caught once it has come no nearer where it is going, by this far, rad, for this long, s. */
const NEARER = .05;
const CAUGHT = .25;
/** How long a way round is kept to, and then the way on from there, s, before the straight way is taken again. */
const PATIENCE = .6;
/** How many places on the way round are looked at, spread evenly over the arm's ranges. */
const STOPS = 96;

/** The `n`th place of the sequence that spreads evenly over [0, 1) in base `base`. */
function spread(n: number, base: number): number {
  let share = 1;
  let out = 0;
  for (let i = n; i > 0; i = Math.floor(i / base)) {
    share /= base;
    out += share * (i % base);
  }
  return out;
}

/** The bases an arm's freedoms are spread in, in their order. */
const PRIMES = [2, 3, 5, 7, 11, 13, 17, 19];

/** How deep the line from `a` to `b` goes into a part's shape, m, less than nothing outside it; all in the body frame, reference pose. */
function depthIn(shape: ShapeSpec, axes: readonly [Vec3, Vec3, Vec3]): (a: Vec3, b: Vec3) => number {
  if (shape.kind === "capsule" || shape.kind === "sphere") {
    const from = shape.kind === "capsule" ? shape.from.value : shape.centre.value;
    const to = shape.kind === "capsule" ? shape.to.value : shape.centre.value;
    const radius = shape.radius.value;
    return (a, b) => radius - Math.sqrt(segmentDistanceSquared(a, b, from, to));
  }
  const { planes } = convexHull(shape.kind === "hull" ? shape.points.map((point) => point.value)
    : boxCorners(shape.centre.value, [...axes], scale(shape.size.value, .5)));
  return (a, b) => {
    let deepest = -Infinity;
    for (let i = 0; i <= ALONG; i++) {
      const t = i / ALONG;
      const x = a[0] + t * (b[0] - a[0]);
      const y = a[1] + t * (b[1] - a[1]);
      const z = a[2] + t * (b[2] - a[2]);
      let depth = Infinity;
      for (const { normal, offset } of planes) depth = Math.min(depth, offset - normal[0] * x - normal[1] * y - normal[2] * z);
      deepest = Math.max(deepest, depth);
    }
    return deepest;
  };
}

/**
 * **The way of `hand`'s arm to where it is posed, round `built`'s own body** (`WayRound`), where it holds something with a length it
 * covers with, as a blade or a haft; null where it does not. An arm posed goes straight there, each freedom by itself. Where that would
 * take what it holds through the trunk or a leg, as a blade swept behind the back is, it is caught on them and held there. So once the arm
 * comes no nearer, and the straight way goes deeper into the body than what is held lies already, it goes first to the nearest place that
 * it can reach, and go on from to where it is posed, without that.
 */
export function wayRound(built: ReadBody, hand: string): WayRound | null {
  const base = built.spec.effectors?.find((effector) => effector.segment === hand)?.base;
  const segment = built.segments.get(hand);
  const cover = carriedAt(built.spec, hand)?.item.cover;
  if (!base || !segment || cover?.length !== 2) return null;
  const chain = chainTo(built, segment);
  const free = effectorFreedoms(chain, base);
  if (!free) return null;
  const known = rigidPoints(built.spec, segment.spec);
  const ends = cover.map((point) => known.get(point)!.value);
  const arm = new Set(chain.slice(free[0]!.joint).map((joint) => joint.spec.child));
  const attached = attachment(built);
  const parts = [...built.segments.values()].filter((part) => !arm.has(part.spec.name))
    .map((part) => ({ part, depth: depthIn(part.spec.shape, [part.frame.x, part.frame.y, part.frame.z]) }));
  const stops = Array.from({ length: STOPS }, (_, n) => free.map(({ min, max }, i) => min + (max - min) * spread(n + 1, PRIMES[i]!)));
  const state: RoundState = { to: null, by: null, until: 0, nearest: Infinity, since: 0 };
  const angles = chain.map((joint) => joint.dofs.map(() => 0));
  const at = new Vector3();
  /** The world point `world` in `part`'s reference body frame. */
  const within = (part: ReadSegment, world: Vec3): Vec3 => {
    referencePointToRef(part, world, at);
    return [at.x, at.y, at.z];
  };
  /** How deep what is held goes into the body with the arm at `pose`, m. */
  const depth = (view: BodyView, pose: readonly number[]): number => {
    free.forEach(({ joint, k }, i) => { angles[joint]![k] = pose[i]!; });
    const [a, b] = ends.map((end): Vec3 => {
      pointAtToRef(chain, angles, end, at).applyRotationQuaternionToRef(view.root.rotation, at).addInPlace(view.root.position);
      return [at.x, at.y, at.z];
    });
    let deepest = -Infinity;
    for (const { part, depth: into } of parts) if (attached(part)) deepest = Math.max(deepest, into(within(part, a!), within(part, b!)));
    return deepest;
  };
  /** Whether the straight way from `from` to `to` goes no deeper into the body than `most`, m. */
  const clear = (view: BodyView, from: readonly number[], to: readonly number[], most: number): boolean => {
    for (let n = 1; n <= PLACES; n++) {
      if (depth(view, between(from, to, n / PLACES)) > most) return false;
    }
    return true;
  };
  /** The place the arm goes round by from `now` to `home`; null where the straight way is clear, or no place serves. */
  const round = (view: BodyView, now: readonly number[], home: readonly number[]): number[] | null => {
    chain.forEach((joint, j) => joint.dofs.forEach((_, k) => { angles[j]![k] = view.angles[channelName(joint, k)] ?? 0; }));
    const most = Math.max(0, depth(view, now)) + SLACK;
    if (clear(view, now, home, most)) return null;
    const way = (stop: readonly number[]): number => apart(now, stop) + apart(stop, home);
    return [...stops].sort((a, b) => way(a) - way(b))
      .find((stop) => clear(view, now, stop, most) && clear(view, stop, home, -ROOM)) ?? null;
  };
  const leave = (): void => {
    state.to = null;
    state.by = null;
    state.until = 0;
    state.nearest = Infinity;
  };
  return {
    hand,
    state,
    channels: free.map(({ name }) => name),
    carrying: free.filter(({ joint }) => joint < chain.length - 1).map(({ name }) => name),
    lead(view, posture) {
      const now = free.map(({ name }) => view.angles[name] ?? 0);
      // A freedom posed past its range goes as far as that.
      const home = free.map(({ name, min, max }) => Math.max(min, Math.min(max, posture[name] ?? 0)));
      if (apart(now, home) <= THERE) {
        leave();
        return false;
      }
      if (state.to && apart(home, state.to) > THERE) leave();
      state.to ??= home;
      const left = apart(now, home);
      if (state.by && (view.time >= state.until || apart(now, state.by) <= THERE)) {
        state.by = null;
        state.nearest = Infinity;
      }
      if (left < state.nearest - NEARER) {
        state.nearest = left;
        state.since = view.time;
      }
      if (!state.by && view.time - state.since > CAUGHT) {
        state.by = round(view, now, home);
        state.until = view.time + PATIENCE;
        state.since = view.time;
      }
      if (state.by) free.forEach(({ name }, i) => { posture[name] = state.by![i]!; });
      return state.by !== null;
    },
    leave,
  };
}

/** The way round of every arm of `built` that has one (`wayRound`). */
export const waysRound = (built: ReadBody): readonly WayRound[] =>
  (built.spec.effectors ?? []).flatMap(({ segment }) => wayRound(built, segment) ?? []);

/** The furthest any freedom of `a` is from `b`'s, rad. */
const apart = (a: readonly number[], b: readonly number[]): number =>
  a.reduce((most, angle, i) => Math.max(most, Math.abs(angle - b[i]!)), 0);

/** `share` of the way from `from` to `to`. */
const between = (from: readonly number[], to: readonly number[], share: number): number[] =>
  from.map((angle, i) => angle + share * (to[i]! - angle));
