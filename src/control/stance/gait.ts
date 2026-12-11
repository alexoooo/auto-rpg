/**
 * The steps a stance takes of itself: a walk's (`walkStep`, `transferStep`), the one that ends a
 * walk (`settleStep`) and the one that catches a push (`recoveryStep`), each placed from the
 * body's capture point; and which of them a stance takes, and when (`ownStep`), at the pace its
 * walk has reached (`paceToward`).
 */
import type { StanceGoal, SwingGoal } from "./goal.ts";
import type { Vector3 } from "../../core/math/vector.ts";
import { gravityOf, type Stance } from "./state.ts";
import { STANCE_KNEE_BEND, type GaitTuning, type RecoveryTuning } from "./stance-tuning.ts";
import {
  DOWN, bearingOf, clearAcross, clearAlong, landingHeading, legLength, pivotWithin, pressureRegions, soleHeight, withinSupport,
  type FootState,
} from "../support.ts";
import { swingSeconds, swingWaySeconds, withinReach, reachableSole, landingLean } from "../swing-leg.ts";
import { sin, cos, cosh, exp, hypot, sinh } from "../../core/math/real.ts";

import { type BearingEnd } from "../../core/bodies/spec/body.ts";
import { otherSide, type Side } from "../../core/bodies/bilateral.ts";

/** The feet of a stance that hold it (`holding`): a scratch, read before the next call. */
const HOLDING: FootState[] = [];

/** The foot of `feet` that is the end `name` (`FootState.name`). */
export const named = (feet: readonly FootState[], name: BearingEnd): FootState => feet.find((foot) => foot.name === name)!;

/** The foot of the two `feet` that is not the end `name`: the one that bears its step. */
export const otherFoot = (feet: readonly FootState[], name: BearingEnd): FootState => feet.find((foot) => foot.name !== name)!;

/** The least height, m, a centre is taken at over what it falls about: a numeric floor, since a centre at its feet has no pendulum. */
export const LEAST_HEIGHT = 1e-3;

/** The height of `centre` over the middle of the first two of `feet`' soles, m, at least `LEAST_HEIGHT`. */
const overSoles = (feet: readonly FootState[], centre: Vector3): number => {
  const soles = (feet[0]!.middle.y + feet[1]!.middle.y) / 2;
  return Math.max(centre.y - soles, LEAST_HEIGHT);
};

/** The natural frequency, 1/s, of a pendulum `height` m long, at least `LEAST_HEIGHT`, under `g`. */
export const pendulumRate = (g: number, height: number): number => Math.sqrt(g / Math.max(height, LEAST_HEIGHT));

/**
 * A walk's step under way, for its re-aim: its foot, the pivot the body falls about, the swing's
 * time left, and the swing leg's reaction folded over it (`SwingShift.capture`).
 */
interface Underway {
  readonly foot: BearingEnd;
  readonly pivot: Vector3;
  readonly remaining: number;
  readonly shift: readonly [number, number]
}

/**
 * **What a walk's step is planned from**: the `feet`; the body's `centre` of mass and its
 * `velocity`, falling under `g`; the walk's velocity `walk`, world (x, z), m/s, facing `heading`,
 * by the gait `tuning`; the hips `hip` over the soles as the step is planned, and `hipPlan`, the
 * height the plan holds them at, which the foot lands leaning from (`landingLeanOf`); the knees'
 * `bend` (null, straight); the foot that stepped `last`, null starting; and `under`, the step
 * under way it re-aims, null for a new one.
 */
interface WalkAsk {
  readonly feet: readonly FootState[];
  readonly centre: Vector3;
  readonly velocity: Vector3;
  readonly g: number;
  readonly walk: readonly [number, number];
  readonly heading: number;
  readonly tuning: GaitTuning;
  readonly hip: number;
  readonly hipPlan: number;
  readonly bend: number | null;
  readonly last: Side | null;
  readonly under: Underway | null;
  /**
   * The walk asked of a stand, world (x, z), m/s, or with none asked the pace it goes at: what a
   * first step starts by, its foot (`startingSide`) and whether it falls (`fallsToStart`), the pace
   * it is planned at (`walk`) bent toward what the legs reach.
   */
  readonly start: readonly [number, number];
}

/** A walk's step, and whether the leg lands the whole of its landing (`reachableStep`). */
interface Planned {
  readonly step: SwingGoal;
  readonly within: boolean
}

/** The soles' middles' distance apart across `heading` (rad about up, 0 facing +z), m. */
function across(feet: readonly FootState[], heading: number): number {
  const [a, b] = feet;
  return Math.abs((b!.middle.x - a!.middle.x) * cos(heading) - (b!.middle.z - a!.middle.z) * sin(heading));
}

/**
 * The step that ends a walk at the body's own stance: the foot that did not take the walk's last
 * step (`last`) lands `width` from the other's sole's middle across the heading, beside it, after
 * the weight has shifted off it, as a walk's first step does.
 */
function settleStep(feet: readonly FootState[], last: Side, heading: number, width: number, tuning: GaitTuning): SwingGoal {
  const side: Side = otherSide(last);
  const bearer = feet.find((f) => f.side === last)!;
  const b = bearer.middle;
  const sign = side === "right" ? 1 : -1;
  const facing = landingHeading(bearer, heading);
  const rx = cos(facing);
  const rz = -sin(facing);
  return {
    foot: feet.find((f) => f.side === side)!.name,
    to: [b.x + sign * width * rx, b.z + sign * width * rz],
    seconds: tuning.seconds,
    lift: tuning.lift,
    shift: true,
  };
}

/**
 * The step that catches the stance `s`'s body where a recovery steps for it (`unheld`), the body
 * moving at its carried velocity (`carriedVelocity`). The capture point
 * xi = c + v / w (w = sqrt(g / height)), the body falling about the bearing sole's nearest point p,
 * runs to p + (xi - p) exp(w T) by the swing's end T (Kajita et al. 2001); the foot lands past that
 * by `tuning.reach` of its distance from the bearing sole's middle, and at least a sole's width and
 * the swing's clearance out from the bearing foot. The foot nearer the capture point bears the body: the far one would fling
 * it across.
 *
 * Pushed sideways past the nearer foot, the far foot can only step in beside it, and stepping in
 * again and again the body falls off that foot's outer edge. So on both feet, the nearer foot
 * steps out from the far one instead where its landing ends nearer where the capture point will
 * be as it lands, each run about its own bearer: the sideways catch people make (Maki and McIlroy
 * 1997). With one foot holding, the other steps. No catch is longer than `tuning.longest` of the
 * leg, if it is set, in place of the walk's `longest`.
 *
 * `under` re-aims the step under way, as a walk's is (`walkStep`): its foot steps on, and lands
 * where the body's measured capture point, run about the pivot the plan holds for the swing's time
 * left, says it must, past it by `tuning.reach` as at the start. The body lags its plan where the
 * plan's pivot asks of an ankle more than the body gives it, and a landing fixed at the lift is
 * then short of the capture point by the lag, grown by the swing's end: the next step lands shorter
 * still, and the body is not caught. Each landing is kept off the bearing sole (`clearOfBearer`)
 * and within the leg's reach from its hip where the body carries it as the foot lands
 * (`reachableStep`, the body facing as its pelvis does, its hips over the soles as read less the walk's crouch): the leg lands as far
 * as it can, and the step after goes on.
 * A landing the leg cannot reach over the recovery's time is planned over its `fast` time instead:
 * a quicker step lands nearer where the capture point will be.
 * `holding` are the feet that hold the body (`holding`): the one nearer the capture point bears
 * the step; with one, that one, and the other steps, wherever it is: the body has tipped off that
 * foot, and the leg left hanging would land as a strut that throws the body on.
 */
function recoveryStep(s: Stance, { recovery: tuning, holding, under }: {
  readonly recovery: RecoveryTuning; readonly holding: readonly FootState[]; readonly under: Underway | null;
}): SwingGoal {
  const { feet } = s;
  const { reading, gait: walking } = s.state;
  const centre = reading.centre;
  const velocity = carriedVelocity(s);
  const g = gravityOf(s);
  const facing = reading.facing;
  const hip = hipHeight(s) - walking.crouch;
  const gait = tuning.longest === undefined ? walking : { ...walking, longest: tuning.longest };
  const { clearance, effort } = gait;
  const rx = cos(facing);
  const rz = -sin(facing);
  const w = pendulumRate(g, overSoles(feet, centre));
  const xi = centre.x + velocity.x / w;
  const zi = centre.z + velocity.z / w;
  // Where a step of `foot` lands from `bearer` over `seconds`: the
  // capture point run about the pivot (`px`, `pz`) of the bearing sole, past by the reach; kept
  // off the bearer's sole (`clearOfBearer`). A landing kept off as a crossover is stepped where
  // the leg reaches the whole of it as the foot lands (`reachableStep`); else the foot steps to
  // its own side of the bearer, within its reach and kept off again, and the next step goes on
  // from there: a crossover the hip cannot reach lands on the bearing leg.
  // Whether the last landing found was cut to what the leg reaches (`reachableStep`).
  let short = false;
  const landing = (bearer: FootState, foot: FootState, px: number, pz: number, seconds: number, reserve: number): [number, number] => {
    const b = bearer.middle;
    const grow = exp(w * seconds);
    const ex = px + (xi - px) * grow;
    const ez = pz + (zi - pz) * grow;
    const ax = ex + (ex - b.x) * tuning.reach;
    const az = ez + (ez - b.z) * tuning.reach;
    const [cx, cz] = centreAtLanding(b, centre, velocity, w, px, pz, 0, px, pz, seconds);
    const side = foot.side === "right" ? 1 : -1;
    const reach = (x: number, z: number) => reachableStep({
      foot,
      dx: x - b.x,
      dz: z - b.z,
      cx,
      cz,
      rx,
      rz,
      sign: side,
      tuning: gait,
      hip,
      bend: null,
      reserve,
      bends: true,
    });
    let [lx, lz] = clearOfBearer(bearer, foot, ax, az, clearance);
    const kept = lx !== ax || lz !== az;
    if (kept) {
      const [kx, kz] = crossOverBearer(bearer, foot, ax, az, clearance);
      if ((kx !== lx || kz !== lz) && reach(kx, kz)[2]) return [kx, kz];
    }
    const [sx, sz, whole] = reach(lx, lz);
    if (!whole) {
      short = true;
      [lx, lz] = clearOfBearer(bearer, foot, b.x + sx, b.z + sz, clearance);
    }
    return [lx, lz];
  };
  if (under) {
    const foot = named(feet, under.foot);
    const bearer = feet.find((f) => f !== foot)!;
    const p = under.pivot;
    const [tx, tz] = landing(bearer, foot, p.x, p.z, Math.max(under.remaining, 0), 1);
    return { foot: foot.name, to: [tx, tz], seconds: tuning.seconds, lift: tuning.lift, shift: false, early: true };
  }
  // The step of `foot` from `bearer`, about the point of the bearing sole nearest the capture
  // point: over the recovery's time, or longer if the swing hip needs it for the way
  // (`swingWaySeconds`), the landing then where the capture point will be by then. It ends as the
  // sole meets the ground: a foot that steps from the air comes down to it.
  const planned = (bearer: FootState, foot: FootState, seconds: number): [number, number] => {
    const [px, pz] = withinSupport([bearingOf(bearer)], xi, zi, 0);
    return landing(bearer, foot, px, pz, seconds, gait.reserve);
  };
  const stepOf = (bearer: FootState, foot: FootState): SwingGoal => {
    short = false;
    let seconds = tuning.seconds;
    let [tx, tz] = planned(bearer, foot, seconds);
    // A landing the leg cannot reach by then lands nearer, sooner.
    if (short && tuning.fast !== undefined) {
      seconds = tuning.fast;
      [tx, tz] = planned(bearer, foot, seconds);
    }
    const need = swingWaySeconds(foot.leg, hypot(tx - foot.middle.x, tz - foot.middle.z), effort);
    if (need > seconds) {
      seconds = need;
      [tx, tz] = planned(bearer, foot, seconds);
    }
    return { foot: foot.name, to: [tx, tz], seconds, lift: tuning.lift, shift: false, early: true };
  };
  // How far a step's landing is from where the capture point will be as it lands, run about the
  // point of its bearer's sole nearest it, m.
  const missed = (bearer: FootState, goal: SwingGoal): number => {
    const [px, pz] = withinSupport([bearingOf(bearer)], xi, zi, 0);
    const grow = exp(w * goal.seconds);
    return hypot(px + (xi - px) * grow - goal.to[0], pz + (zi - pz) * grow - goal.to[1]);
  };
  // The holding foot nearer the capture point bears the body; the other steps.
  const off = (foot: FootState) => {
    const [qx, qz] = withinSupport([bearingOf(foot)], xi, zi, 0);
    return hypot(xi - qx, zi - qz);
  };
  const near = holding.length < 2 || off(holding[0]!) <= off(holding[1]!) ? holding[0]! : holding[1]!;
  const far = feet.find((other) => other !== near)!;
  const step = stepOf(near, far);
  if (holding.length < feet.length) return step;
  // On both feet either may bear: the nearer stepping out from the far one is taken where its
  // landing ends nearer where the capture point will be.
  const out = stepOf(far, near);
  return missed(far, out) < missed(near, step) ? out : step;
}

/**
 * Where a landing (x, z) of `foot` lies about `bearer`'s sole: the sole's way along (`ax`, `az`) and
 * across toward the foot's own side (`cx`, `cz`), how far the landing is out across and along, how far
 * it must be across and along to be out of the box about the sole the swing's path keeps out of
 * (`clearAcross`, `clearAlong`), and whether it is.
 */
function aboutBearer(bearer: FootState, foot: FootState, x: number, z: number, clearance: number) {
  const b = bearer.middle;
  const { front, heel } = bearer.ends;
  const lx = front.middle.x - heel.middle.x;
  const lz = front.middle.z - heel.middle.z;
  const long = hypot(lx, lz);
  const ax = lx / long;
  const az = lz / long;
  // Across the bearer's sole, toward the foot's own side of it.
  let cx = az;
  let cz = -ax;
  if (foot.side === "left") {
    cx = -cx;
    cz = -cz;
  }
  const out = (x - b.x) * cx + (z - b.z) * cz;
  const along = (x - b.x) * ax + (z - b.z) * az;
  const across = clearAcross(foot, clearance);
  const need = clearAlong(bearer, foot, clearance);
  return { ax, az, cx, cz, out, along, across, need, clear: out >= across || Math.abs(along) >= need };
}

/**
 * A landing (x, z) of `foot` kept off `bearer`'s sole beside it (`aboutBearer`): one within the box
 * is moved out across to the foot's own side.
 */
function clearOfBearer(bearer: FootState, foot: FootState, x: number, z: number, clearance: number): [number, number] {
  const { cx, cz, out, across, clear } = aboutBearer(bearer, foot, x, z, clearance);
  return clear ? [x, z] : [x + (across - out) * cx, z + (across - out) * cz];
}

/**
 * A landing (x, z) of `foot` kept off `bearer`'s sole as a crossover (`aboutBearer`): one within the
 * box beyond what the bearer's ankle holds across (`bearingOf`) is moved along the bearer's sole past
 * its end, the foot crossed over the bearing leg, and one short of that out across as beside it
 * (`clearOfBearer`): the crossover step catches a push toward the bearing side, where a step in
 * beside the bearer never reaches. It crosses ahead of the bearer or behind by which way the hip's
 * range leans the thigh further (`SwingLeg.range`): a human hip flexes far and extends little, and
 * crosses in front. The foot's own side is the bearer's sole's, as it faces, a left foot's left: a
 * foot that swings from the far side, its feet crossed, lands back on its own unless its landing is
 * clear of the box there, and a crossover under way stays one, its landing clear of the box or past
 * the sole's end.
 */
function crossOverBearer(bearer: FootState, foot: FootState, x: number, z: number, clearance: number): [number, number] {
  const b = bearer.middle;
  const { ax, az, cx, cz, out, along, across, need, clear } = aboutBearer(bearer, foot, x, z, clearance);
  if (clear) return [x, z];
  let hold = 0;
  for (const corner of bearingOf(bearer).corners) hold = Math.max(hold, (b.x - corner.x) * cx + (b.z - corner.z) * cz);
  if (out >= -hold) return [x + (across - out) * cx, z + (across - out) * cz];
  const end = foot.leg.range.ahead >= foot.leg.range.behind ? need : -need;
  return [x + (end - along) * ax, z + (end - along) * az];
}

/**
 * The body's velocity with what its angular momentum about its centre of mass brings it as it
 * returns (`StanceReading.momentum`), into the scratch's `carried`. A trunk swung toward a push
 * slows the centre of mass while it swings (the hip strategy), and brings it on again as it is
 * brought back, by the momentum over the mass and the centre's height; a recovery reads its
 * capture point by this velocity, so a push the trunk has taken up for the moment reads as the
 * push it is, and the step it needs is taken then and lands where it will be needed.
 */
function carriedVelocity(s: Stance): Vector3 {
  const { reading } = s.state;
  const { carried } = s.scratch;
  const { feet } = s;
  const L = reading.momentum;
  const c = reading.centre;
  const v = reading.velocity;
  const over = s.parts().mass * overSoles(feet, c);
  return carried.set(v.x - L.z / over, v.y, v.z + L.x / over);
}

/**
 * How far the capture point of the stance's body moving at `velocity` is outside the region the
 * ankles of `of`, of its feet, hold (`bearingOf`), m.
 */
function outside(s: Stance, velocity: Vector3, of: readonly FootState[]): number {
  const centre = s.state.reading.centre;
  const w = pendulumRate(gravityOf(s), overSoles(s.feet, centre));
  const xi = centre.x + velocity.x / w;
  const zi = centre.z + velocity.z / w;
  const [hx, hz] = withinSupport(pressureRegions(of), xi, zi, 0);
  return hypot(xi - hx, zi - hz);
}

/**
 * **Whether a step planned from `ask` falls to start** (`GaitTuning.fallsToStart`): its gait's
 * does, from a stand: no step before it (`last`) or under way, the body's capture point over its
 * feet, and its bearing sole (the foot it does not start with, `startingSide`) reaching back to
 * the centre or behind it the way it walks, so that falling about it the body falls the way it
 * walks. A body taken over moving, with no stride of its own, is not standing, and is caught as it
 * goes; one stood on a foot ahead of it, as a step back leaves it, would fall back off it.
 */
function fallsToStart({ feet, centre, velocity, g, start, heading, tuning, last, under }: WalkAsk): boolean {
  if (!tuning.fallsToStart || last || under) return false;
  const w = pendulumRate(g, overSoles(feet, centre));
  const xi = centre.x + velocity.x / w;
  const zi = centre.z + velocity.z / w;
  const [hx, hz] = withinSupport(pressureRegions(feet), xi, zi, 0);
  if (hx !== xi || hz !== zi) return false;
  const { front, heel } = feet.find((f) => f.side !== startingSide(feet, start, heading, tuning))!.ends;
  const along = (point: Vector3): number => (point.x - centre.x) * start[0] + (point.z - centre.z) * start[1];
  return Math.min(along(front.middle), along(heel.middle)) <= 0;
}

/** How far the stance's body's capture point, at `velocity`, is from `handover`, m. */
function fromHandover(s: Stance, velocity: Vector3, handover: readonly [number, number]): number {
  const centre = s.state.reading.centre;
  const w = pendulumRate(gravityOf(s), overSoles(s.feet, centre));
  return hypot(centre.x + velocity.x / w - handover[0], centre.z + velocity.z / w - handover[1]);
}

/**
 * Whether a recovery steps for the stance's body held by `holding` of its feet (`holding`): a foot
 * holds nothing, or its capture point, at its carried velocity (`carriedVelocity`), is more than
 * `margin` outside what they hold (`outside`).
 */
function unheld(s: Stance, holding: readonly FootState[], margin: number): boolean {
  return holding.length < s.feet.length || outside(s, carriedVelocity(s), holding) > margin;
}

/**
 * How far outside what the soles hold a body's capture point may be and its assist hold it there
 * with no step, m: the share `RecoveryTuning.assisted` of what the assist's ceiling (`Assist.most`)
 * holds against the fall of a pendulum of the centre of mass's height h over the soles, a force F
 * at the centre of mass F h / (m g) and a moment M about it M / (m g), each as the pendulum's pivot
 * moved against the fall. None with no assist, or none on: the step is the soles' own.
 */
function assistReach(s: Stance): number {
  const { assist, feet } = s;
  const total = s.parts().mass;
  const { recovery } = s.tuning;
  const c = s.state.reading.centre;
  if (!assist || !assist.on || !recovery || recovery.assisted <= 0) return 0;
  const height = overSoles(feet, c);
  return recovery.assisted * (assist.most.force * height + assist.most.moment) / (total * gravityOf(s));
}

/** The hips' height over the soles, m, as read: the centre's over the support and the hips' over the centre (`FootMemory.hip`). */
function hipHeight(s: Stance): number {
  const { feet } = s;
  const { reading } = s.state;
  return reading.centre.y - reading.support.y + (feet[0]!.memory.hip.y + feet[1]!.memory.hip.y) / 2;
}

/**
 * The feet that hold a stance on both feet: those the ground has pressed within the height's
 * constant (`FootMemory.lifted`, `seconds.height`) whose sole is still down on the ground it
 * stood on (`soleHeight`, `DOWN`), but never the foot a step is swinging (`step.lifted`,
 * `reading.own`); all of them if neither holds. A landed sole that bounces holds; a foot the
 * body has tipped off, or lifts as it falls, holds nothing: the capture point is read against
 * the other's, and it is the one that steps. Into `HOLDING`.
 */
function holding(s: Stance): readonly FootState[] {
  const { feet } = s;
  const { height } = s.tuning.seconds;
  const { step, reading } = s.state;
  const swung = step.lifted && reading.own ? reading.own.foot : null;
  HOLDING.length = 0;
  for (const foot of feet) if (foot.name !== swung && foot.memory.lifted <= height && soleHeight(foot) <= DOWN) HOLDING.push(foot);
  if (HOLDING.length === 0) for (const foot of feet) HOLDING.push(foot);
  return HOLDING;
}

/**
 * Each gait with a step length its steady walk takes (`GaitTuning.steadyAfter`), without it: the gait its walk steps by while it adjusts.
 */
const UNSTEADY = new WeakMap<GaitTuning, GaitTuning>();

/**
 * The gait `gait` steps by now, given the walk asked `walk` (none when standing), tracked in
 * `state.steady` over `dt`.
 *
 * It is the gait's own once the walk asked has held within `steadyWithin` of where it was for
 * `steadyAfter` s with the body travelling, but no faster than the gait's own steps walk it.
 * Travelling means the body's velocity over the ground is above `steadyWithin`; no faster means
 * within `steadyWithin` of the gait's `fastestPace` that way, facing `heading`, with the hips `hip`
 * over the soles less its crouch (the height its long steps stand up to). The velocity is smoothed
 * over the time of the step under way and its transfer. Until then it is the same gait with no
 * `stepLength` and no `vaults`: its quick steps.
 *
 * Why it is read this way:
 * - No faster than the long steps walk: a body handed them faster than that is past what they
 *   brake. The strides, lengthened at 1.3 to 1.5 m/s where their long steps hold 1.24, ran on to
 *   2.5 and fell.
 * - Read as the body goes each step, not over a stride: read over the gate's time, the strides
 *   asked 1.39 were handed the long steps with their stride's speed past them, and ran on to 1.73.
 * - Smoothed, as the body's centre surges and slows each step: read at each tick, a walk's centre
 *   missed the pace by 0.16 to 0.31 m/s at its steps' median, and the strides took no long step on
 *   six walks of the look. Smoothed, they took them on 35 to 49% of commands at 0.5 to 0.9 m/s,
 *   none falling.
 * - Smoothed over the step under way, not the gait's quick one: smoothed over 0.38 s, a long step's
 *   surge handed the strides at 0.5 m/s their quick steps back about every second.
 * - Taken once the body travels and held until it goes faster than the long steps walk, while a
 *   walk asked faster is paced no faster than they walk (`paceToward`, at the same height). Taken
 *   only once the body had come up to their pace, a walk asked 1.39 m/s took four or five quick,
 *   crouched steps first. Taken from a stand, the first step, falling to start (`fallsToStart`),
 *   fell a long step's way before it lifted (0.6 s), and the walks kept their pace worse.
 * - A long step's surge carried a walk asked 0.5 to 0.9 m/s past the gate, and the quick steps it
 *   was handed back took it crouched 45 to 70 degrees at the knee. A walk asked 1.39 m/s, past the
 *   long steps' 1.23, fell back to its quick steps for most of its way, crouched 41 to 52 degrees;
 *   held on the long steps and paced at 1.23, it took them for 52 to 62% of its way, crouched 36 to
 *   47 degrees. Held on them at a walk asked faster, without its pace held to theirs, one walk
 *   surged to 2.1 m/s and fell.
 */
export function steadyGait(
  s: Stance,
  gait: GaitTuning,
  walk: readonly [number, number] | null | undefined,
  heading: number,
  hip: number,
  dt: number,
): GaitTuning {
  const { state } = s;
  const { from, going: v } = state.steady;
  const within = gait.steadyWithin ?? Infinity;
  const now = state.reading.velocity;
  const own = state.reading.own;
  const share = Math.min(1, dt / ((own?.seconds ?? gait.seconds) + (own?.transfer ?? gait.transfer)));
  if (Number.isNaN(v[0])) {
    v[0] = now.x;
    v[1] = now.z;
  } else {
    v[0] += (now.x - v[0]) * share;
    v[1] += (now.z - v[1]) * share;
  }
  const going = (): boolean => {
    const p = hypot(walk![0], walk![1]);
    const fastest = p > 0 ? fastestPace(s.feet, walk![0] / p, walk![1] / p, heading, gait, hip - gait.crouch, STANCE_KNEE_BEND) : 0;
    const speed = hypot(v[0], v[1]);
    return speed > within && speed <= fastest + within;
  };
  if (!walk) from.fill(NaN);
  else if (
    !(hypot(walk[0] - from[0], walk[1] - from[1]) <= within)
    || (gait.stepLength !== undefined && gait.steadyAfter !== undefined && !going())
  ) {
    from[0] = walk[0];
    from[1] = walk[1];
    state.steady.held = 0;
  } else state.steady.held += dt;
  if (gait.stepLength === undefined || gait.steadyAfter === undefined || (walk && state.steady.held > gait.steadyAfter)) return gait;
  let unsteady = UNSTEADY.get(gait);
  if (!unsteady) {
    const { stepLength: _, vaults: __, ...rest } = gait;
    UNSTEADY.set(gait, unsteady = Object.freeze(rest));
  }
  return unsteady;
}

/**
 * The gravity a walk's step length is reckoned under (`GaitTuning.stepLength`), m/s^2: the Earth's, by which a person's walk was measured.
 */
const STEP_GRAVITY = 9.81;

/** A step's swing and transfer times, s (`stepTimes`). */
interface StepTimes {
  readonly swing: number;
  readonly transfer: number;
}

/**
 * A step's swing and transfer times, s. The swing is the gait's, or longer if the swing hip needs
 * it at the walk's `pace`, m/s (`swingSeconds`); the transfer is the gait's.
 *
 * With `stepLength`, each is longer by the square of the share of the pace that goes ahead along
 * the facing (`ahead`, negative going back). They move toward a step (swing and transfer) as long
 * as a person's at that pace. The swing is no longer than `swingMost`, or, where that is not set,
 * than the leg's own swing as a pendulum (half its period); the rest of the step is spent on both
 * feet, as a person walking slowly stands longer on both. A person's steps lengthen with the pace
 * ahead; a step to the side (the body drifts aside the longer it swings) and a step back keep the
 * gait's times.
 *
 * Nor is the step longer than the leg can reach it, with the pace `aside` across the facing as well
 * (`reachSeconds`): past that, the steps quicken instead, as a person's cadence rises with the
 * pace. With the swing cut short at `swingMost` and the transfer the gait's, a walk asked 0.5 m/s
 * stepped 0.35 m every 0.70 s, where a person's walk ratio steps it 0.42 m every 0.85 s
 * (huber-2022).
 */
function stepTimes(foot: FootState, pace: number, tuning: GaitTuning, ahead = pace, aside = 0): StepTimes {
  const least = Math.max(tuning.seconds, swingSeconds(foot.leg, pace, tuning.transfer, tuning.effort));
  if (tuning.stepLength === undefined || ahead <= 0) return { swing: least, transfer: tuning.transfer };
  const leg = foot.leg.length;
  const length = tuning.stepLength * leg * Math.sqrt(pace / Math.sqrt(STEP_GRAVITY * leg));
  const share = ahead / pace;
  const k = share * share;
  const whole = Math.min(length / pace, reachSeconds(foot, ahead, aside, tuning));
  const most = tuning.swingMost ?? Math.PI * Math.sqrt(2 * leg / (3 * STEP_GRAVITY));
  const swing = Math.max(least, Math.min(whole - tuning.transfer, most));
  return { swing: least + (swing - least) * k, transfer: tuning.transfer + Math.max(0, whole - swing - tuning.transfer) * k };
}

/**
 * The longest a step and its transfer may take, s, for the leg to reach it (`longest`): the step
 * `ahead` and `aside` m/s over the time along and across the facing, out by its width across
 * (`stepWidth`, itself wider the longer it takes); 0 where the width alone is past it.
 */
function reachSeconds(foot: FootState, ahead: number, aside: number, tuning: GaitTuning): number {
  const R = tuning.longest * (foot.lengths[0] + foot.lengths[1]);
  // The longest T with hypot(ahead T, across T + out) within R: the larger root of a quadratic in T.
  const most = (across: number, out: number): number => {
    const a = ahead * ahead + across * across;
    const b = across * out;
    const c = out * out - R * R;
    return c > 0 ? 0 : (Math.sqrt(b * b - a * c) - b) / a;
  };
  return Math.min(most(aside, tuning.width), most(2 * aside, foot.width + tuning.clearance));
}

/**
 * The soles' middles' distance apart across the heading in a walk going `across` it, m/s, m: the
 * gait's width, or a sole's width, the swing's clearance and the walk's distance across the heading
 * over `T` if that is more, so that the feet do not cross and the swing clears the bearing foot.
 */
function stepWidth(foot: FootState, across: number, T: number, tuning: GaitTuning): number {
  return Math.max(tuning.width, foot.width + tuning.clearance + across * T);
}

/**
 * A walk's landing (`x`, `z`) on `foot`'s own side of the bearing sole's middle `b`, across the
 * heading whose right is (`rx`, `rz`) (`sign` +1 the right): no less than the swing's clearance
 * out from the bearing sole (`clearAcross`). A walk does not cross its feet: a capture point that
 * asks it to is caught by the steps after, each foot on its side. Only a catch crosses over
 * (`clearOfBearer`), and a walk's foot that swings from the far side, as a turn leaves it, lands
 * on its own.
 */
function ownSide(
  foot: FootState, b: Vector3, x: number, z: number, rx: number, rz: number, sign: number, clearance: number,
): [number, number] {
  const out = ((x - b.x) * rx + (z - b.z) * rz) * sign;
  const least = clearAcross(foot, clearance);
  return out >= least ? [x, z] : [x + (least - out) * sign * rx, z + (least - out) * sign * rz];
}

/**
 * **What `reachableStep` is asked**: the `foot` and the step asked of it, (`dx`, `dz`) from the
 * bearing sole's middle; the body's centre as the foot lands, (`cx`, `cz`) from that middle; the
 * pelvis's right across the ground (`rx`, `rz`) and the foot's side of it (`sign`); the gait
 * `tuning`; the hips' height `hip` over the landing sole's middle; the knee's least `bend` (null,
 * straight); the share of the leg's reach it keeps within (`reserve`); and whether the knee
 * `bends` further behind for the reach.
 */
interface StepReach {
  readonly foot: FootState;
  readonly dx: number;
  readonly dz: number;
  readonly cx: number;
  readonly cz: number;
  readonly rx: number;
  readonly rz: number;
  readonly sign: number;
  readonly tuning: GaitTuning;
  readonly hip: number;
  readonly bend: number | null;
  readonly reserve: number;
  readonly bends: boolean;
}

/**
 * Where `foot` lands a step asked at (`dx`, `dz`) from the bearing sole's middle, and whether it
 * lands it there: within `reserve` of its leg's reach from its hip where the body carries it
 * (`reachableSole`, `FootMemory.hip`, `GaitTuning.reserve`), from the body's centre at (`cx`,
 * `cz`) from that middle as the foot lands, `hip` over the landing sole's middle, its knee bent no
 * less than `bend` (null, straight) and bending further behind for it if it `bends`; and no
 * further than `longest` of the leg, drawn toward the bearing sole for that.
 */
function reachableStep({ foot, dx, dz, cx, cz, rx, rz, sign, tuning, hip, bend, reserve, bends }: StepReach): [number, number, boolean] {
  const [sx, sz, within] = reachableSole({
    leg: foot.leg,
    dx,
    dz,
    cx,
    cz,
    at: foot.memory.hip,
    rx,
    rz,
    sign,
    hip: hip - foot.ankle,
    long: legLength(foot, bend),
    back: foot.back,
    reserve,
    bends,
    falls: tuning.vaults === true,
  });
  const longest = tuning.longest * (foot.lengths[0] + foot.lengths[1]);
  const far = hypot(sx, sz);
  return far > longest ? [sx * longest / far, sz * longest / far, false] : [sx, sz, within];
}

/**
 * How `foot`'s leg leans as it lands a step of (`dx`, `dz`) from the bearing sole's middle, the
 * body's centre at (`cx`, `cz`) from it then and the hips `hip` over the soles, rad, ahead and out
 * (`landingLean`): what the foot lands turned by (`SwingGoal.lean`).
 */
function landingLeanOf(
  foot: FootState, dx: number, dz: number, cx: number, cz: number, rx: number, rz: number, sign: number, hip: number,
): [number, number] {
  return landingLean(foot.leg, dx, dz, cx, cz, foot.memory.hip, rx, rz, sign, hip - foot.ankle, foot.back);
}

/**
 * The share of the body's centre's way to (`cx`, `cz`) from the bearing sole's middle, as the other
 * foot lands, that the bearing leg of `foot` (`sign` +1 the right) keeps its sole over, 1 if all
 * of it: its hip `hip` over the sole and its knee bent no less than `bend`, within `reserve` of its
 * reach (`withinReach`, the hip fallen to it if it `falls`), the knee bending for it. At the end of
 * a step the trailing leg is the one stretched: its hip has gone ahead of its ankle by the body's
 * way and the ankle's set behind the sole's middle.
 */
function bearingShare(
  foot: FootState, cx: number, cz: number, rx: number, rz: number, sign: number, hip: number, bend: number | null, reserve: number,
  falls: boolean,
): number {
  return withinReach(
    foot.leg, 0, 0, cx / reserve, cz / reserve, foot.memory.hip, rx, rz, sign, hip - foot.ankle, legLength(foot, bend), foot.back, falls,
  );
}

/**
 * Where the body's centre comes to as a step lands, from the bearing sole's middle `b`: the
 * pendulum from `centre` at `velocity`, about the double support's pivot (`qx`, `qz`) for `shift` s,
 * then about the swing's (`px`, `pz`) for `swing` s.
 */
function centreAtLanding(
  b: Vector3, centre: Vector3, velocity: Vector3, w: number,
  qx: number, qz: number, shift: number, px: number, pz: number, swing: number,
): [number, number] {
  let x = centre.x;
  let z = centre.z;
  let vx = velocity.x;
  let vz = velocity.z;
  for (const [ox, oz, t] of [[qx, qz, shift], [px, pz, swing]] as const) {
    const ch = cosh(w * t);
    const sh = sinh(w * t);
    const dx = x - ox;
    const dz = z - oz;
    x = ox + dx * ch + vx / w * sh;
    z = oz + dz * ch + vz / w * sh;
    vx = dx * w * sh + vx * ch;
    vz = dz * w * sh + vz * ch;
  }
  return [x - b.x, z - b.z];
}

/**
 * Whether the legs, their hips `hip` over the soles, can take whole a walk's steady steps at `v`
 * m/s the way (`ux`, `uz`), unit, facing `heading`: `transferStep`'s, each the pace over the swing's
 * own times, its swing and transfer (`stepTimes`), the width (`stepWidth`) across, the body midway
 * between the soles as the foot lands; the landing leg reaching the step straight (`reachableStep`)
 * and the bearing leg keeping its sole (`bearingShare`). A steady step back is not taken further by
 * the knee's bend, which a catch or a stop may take: a swing reaching behind past the hip's range on
 * a bent knee rides the ankle's dorsiflexion stop with its toes hung under the sole, and at a pace
 * that needs it they meet the ground short of the landing step after step.
 */
function stepsWithin(
  feet: readonly FootState[], v: number, ux: number, uz: number, heading: number, tuning: GaitTuning, hip: number, bend: number | null,
): boolean {
  const rx = cos(heading);
  const rz = -sin(heading);
  for (let k = 0; k < feet.length; k++) {
    const foot = feet[k]!;
    const bearer = feet[1 - k]!;
    const sign = foot.side === "right" ? 1 : -1;
    const ahead = v * (ux * sin(heading) + uz * cos(heading));
    const aside = v * Math.abs(ux * rx + uz * rz);
    const { swing, transfer } = stepTimes(foot, v, tuning, ahead, aside);
    const T = swing + transfer;
    const W = stepWidth(foot, aside, T, tuning);
    const dx = v * ux * T + sign * W * rx;
    const dz = v * uz * T + sign * W * rz;
    const reached = reachableStep({
      foot,
      dx,
      dz,
      cx: dx / 2,
      cz: dz / 2,
      rx,
      rz,
      sign,
      tuning,
      hip,
      bend,
      reserve: tuning.reserve,
      bends: false,
    });
    if (!reached[2]) return false;
    if (bearingShare(bearer, dx / 2, dz / 2, rx, rz, -sign, hip, bend, tuning.reserve, tuning.vaults === true) < 1) return false;
  }
  return true;
}

/** The fastest pace `fastestPace` tries, m/s, and how finely it and `walkHeight` are found: numeric settings. */
const PACE_MOST = 10;
const PACE_STEP = 0.01;
const HEIGHT_STEP = 0.001;

/**
 * The fastest walk the legs can step the way (`ux`, `uz`), unit, facing `heading`, with their hips
 * `hip` over the soles, m/s (`stepsWithin`); by bisection.
 */
function fastestPace(
  feet: readonly FootState[], ux: number, uz: number, heading: number, tuning: GaitTuning, hip: number, bend: number | null,
): number {
  let low = 0;
  let high = PACE_MOST;
  while (high - low > PACE_STEP) {
    const v = (low + high) / 2;
    if (stepsWithin(feet, v, ux, uz, heading, tuning, hip, bend)) low = v; else high = v;
  }
  return low;
}

/**
 * The highest the hips may stand over the soles, m, from `low` to `high`, for the legs to take a
 * walk's steady steps at `v` m/s the way (`ux`, `uz`), unit, facing `heading` (`stepsWithin`); `low`
 * if they cannot there either. By bisection.
 */
function walkHeight(
  feet: readonly FootState[], ux: number, uz: number, v: number, heading: number,
  tuning: GaitTuning, bend: number | null, low: number, high: number,
): number {
  if (stepsWithin(feet, v, ux, uz, heading, tuning, high, bend)) return high;
  if (!stepsWithin(feet, v, ux, uz, heading, tuning, low, bend)) return low;
  while (high - low > HEIGHT_STEP) {
    const hip = (low + high) / 2;
    if (stepsWithin(feet, v, ux, uz, heading, tuning, hip, bend)) low = hip; else high = hip;
  }
  return low;
}

/**
 * How much further one foot's first landing is the walk's way than the other's, m, under which a
 * walk starts as if they were as far (`startingSide`).
 */
const START_EVEN = .01;

/**
 * The foot a walk at `walk`, world (x, z), m/s, facing `heading`, starts with: the one behind, if
 * the feet stand split fore and aft by more than a sole's length and the walk goes ahead or back;
 * else the one on the side the walk goes (the right, going straight). From a split stance the walk
 * goes on from the foot ahead the way it goes: started on its side, the foot ahead steps back
 * beside the other, and a leg reaching ahead with its heel down drags back on it, the knee straight
 * under the body's weight.
 *
 * Where its tuning starts toward (`GaitTuning.startsToward`), it is first the foot whose landing is the further the
 * walk's way from where it stands. A first landing is the other sole's middle, the walk's distance
 * over a swing on and the step's width out to its own side (`walkStep`), so the left's is further
 * than the right's by twice what the feet stand wider than the step's width, times the walk's
 * share to the right, and the right stands ahead of the left, times its share ahead. Feet wider
 * than a walk's steps so start a walk to a side with the foot that trails, which comes in the
 * walk's way as the weight goes the walk's way off it; started on the walk's own side, that foot
 * comes in against the walk, the weight going against it first. Within `START_EVEN` the two are
 * as far, and the rule above chooses.
 */
function startingSide(feet: readonly FootState[], walk: readonly [number, number], heading: number, tuning: GaitTuning): Side {
  const left = feet.find((f) => f.side === "left")!;
  const right = feet.find((f) => f.side === "right")!;
  const { front, heel } = right.ends;
  const fx = sin(heading);
  const fz = cos(heading);
  const sole = hypot(front.middle.x - heel.middle.x, front.middle.z - heel.middle.z);
  const split = (right.middle.x - left.middle.x) * fx + (right.middle.z - left.middle.z) * fz;
  const ahead = walk[0] * fx + walk[1] * fz;
  const pace = hypot(walk[0], walk[1]);
  if (tuning.startsToward && pace > 0) {
    const aside = walk[0] * fz - walk[1] * fx;
    const T = stepTimes(right, pace, tuning, walk[0] * fx + walk[1] * fz, Math.abs(aside)).swing;
    const W = stepWidth(right, Math.abs(aside), T, tuning);
    const wide = (right.middle.x - left.middle.x) * fz - (right.middle.z - left.middle.z) * fx;
    const further = ((wide - W) * aside + split * ahead) / pace;
    if (Math.abs(further) > START_EVEN) return further > 0 ? "left" : "right";
  }
  if (ahead !== 0 && Math.abs(split) > sole) return split * ahead > 0 ? "left" : "right";
  return walk[0] * cos(heading) - walk[1] * sin(heading) < 0 ? "left" : "right";
}

/**
 * A walk's next step at the velocity `walk`, world (x, z), m/s: the foot other than `last`'s steps,
 * or, starting, the one `startingSide` gives for the walk it starts by (`start`).
 *
 * The capture point xi = c + v / w, the body falling about a point p of the bearing sole, runs to
 * e = p + (xi - p) exp(w T) by the swing's end T (Kajita et al. 2001). In a steady walk, each step
 * about its sole's middle b, e is ahead of the new foot by the walk's distance over a swing over
 * exp(w T) - 1 and in from it by the width over exp(w T) + 1 (Englsberger et al. 2011). The pivot p
 * is chosen, within what the bearing ankle holds (`bearingOf`), to bring e to where the
 * steady landing wants it, and the foot lands at e less that offset. A pivot fixed at b would let a
 * landing's miss grow by exp(w T) each step, until the feet cannot reach.
 *
 * The swing's time is the step's own (`stepTimes`) and the width the walk's (`stepWidth`); the
 * step is what the leg can take (`reachableStep`), and at least a sole's width and the swing's
 * clearance out to its own side.
 * Walking nowhere, the steps stop a walk under
 * way. `under` re-aims a step under way: its foot, the pivot the body falls about, and the swing's
 * time left. The step is planned with the hips `hip` over the soles, the walk's crouch; the foot
 * lands leaning from `hipPlan`, the height the plan holds them at (`landingLeanOf`).
 */
function walkStep(ask: WalkAsk): Planned {
  const { feet, centre, velocity, g, walk, heading, tuning, hip, hipPlan, bend, last, under, start } = ask;
  const side: Side = under ? named(feet, under.foot).side : last ? otherSide(last) : startingSide(feet, start, heading, tuning);
  const foot = feet.find((f) => f.side === side)!;
  const bearer = feet.find((f) => f !== foot)!;
  const b = bearer.middle;
  const sign = side === "right" ? 1 : -1;
  // The pelvis's right across the ground at the heading the step lands facing: +x at heading 0.
  const facing = landingHeading(bearer, heading);
  const rx = cos(facing);
  const rz = -sin(facing);
  const T = stepTimes(foot, hypot(walk[0], walk[1]), tuning, walk[1] * rx - walk[0] * rz, Math.abs(walk[0] * rx + walk[1] * rz)).swing;
  const w = pendulumRate(g, centre.y - b.y);
  const grow = exp(w * T);
  const W = stepWidth(foot, Math.abs(walk[0] * rx + walk[1] * rz), T, tuning);
  // Under way, the capture point runs from the pivot the body falls about for what is left of the
  // swing; the pivot is chosen while no less than the horizon is left, and held after
  // (`GaitTuning.horizon`, as `planAcross` chooses it).
  const run = under ? exp(w * Math.max(under.remaining, 0)) : grow;
  const xi = centre.x + velocity.x / w;
  const zi = centre.z + velocity.z / w;
  // Ahead of the new foot by the walk's distance over a swing over exp(w T) - 1, and in from it by
  // the width over exp(w T) + 1: along the walk each step goes the same way, across it they alternate.
  const nx = walk[0] * T / (grow - 1) - sign * W * rx / (grow + 1);
  const nz = walk[1] * T / (grow - 1) - sign * W * rz / (grow + 1);
  // The steady landing.
  const sx = b.x + walk[0] * T + sign * W * rx;
  const sz = b.z + walk[1] * T + sign * W * rz;
  const shx = under?.shift[0] ?? 0;
  const shz = under?.shift[1] ?? 0;
  const [px, pz] = under && under.remaining < tuning.horizon ? [under.pivot.x, under.pivot.z]
    : pivotWithin([bearingOf(bearer)], xi, zi, (sx + nx + shx - xi * run) / (1 - run), (sz + nz + shz - zi * run) / (1 - run), 0);
  const ex = px + (xi - px) * run - shx;
  const ez = pz + (zi - pz) * run - shz;
  // Starting from a stand, the weight is shifted first and the foot lands where a steady walk puts it;
  // falling to start (`GaitTuning.fallsToStart`), the shift brings the capture point to where, run
  // about the bearing sole over the swing, it reaches the capture as the foot lands (`SwingGoal.handover`).
  const steady = last || under;
  let tx = steady ? ex - nx : sx;
  let tz = steady ? ez - nz : sz;
  // The body's centre as the foot lands: about the pivot from the body as it is; starting from a
  // stand, midway to the landing, as a steady walk has it.
  const at = (dx: number, dz: number): [number, number] => {
    if (!steady) return [dx / 2, dz / 2];
    const swing = under ? Math.max(under.remaining, 0) : T;
    return centreAtLanding(b, centre, velocity, w, px, pz, 0, px, pz, swing);
  };
  [tx, tz] = ownSide(foot, b, tx, tz, rx, rz, sign, tuning.clearance);
  const [cx0, cz0] = at(tx - b.x, tz - b.z);
  // A step lands within the whole of the leg's reach: the gait's reserve is the steady walk's
  // (`stepsWithin`), left for this step's corrections.
  const [wx, wz, within] = reachableStep({
    foot,
    dx: tx - b.x,
    dz: tz - b.z,
    cx: cx0,
    cz: cz0,
    rx,
    rz,
    sign,
    tuning,
    hip,
    bend,
    reserve: 1,
    bends: true,
  });
  [tx, tz] = clearOfBearer(bearer, foot, b.x + wx, b.z + wz, tuning.clearance);
  const [lx, lz] = at(tx - b.x, tz - b.z);
  const capture: [number, number] = steady ? [ex, ez] : [tx + nx, tz + nz];
  return {
    step: {
      foot: foot.name,
      to: [tx, tz],
      seconds: T,
      lift: tuning.lift,
      shift: !steady,
      capture,
      ...(steady || !fallsToStart(ask) ? {} : {
        handover: [b.x + (capture[0] - b.x) / grow, b.z + (capture[1] - b.z) / grow] as [number, number],
      }),
      lean: landingLeanOf(foot, tx - b.x, tz - b.z, lx, lz, rx, rz, sign, hipPlan),
    },
    within,
  };
}

/**
 * How many footsteps past the step under way a walk with a double support plans (`transferStep`):
 * the capture point's reference assumes the body at rest over the last, and each step back shrinks
 * what that assumption moves by exp(-w T), about a quarter at 0.4 s steps; over eight, by 1e-4.
 * A numeric setting: where the series is cut off.
 */
const PREVIEW_STEPS = 8;

/**
 * **A walk's steady step with a double support** (`GaitTuning.transfer`): the foot that trails
 * lifts after both soles have borne the body for the transfer's time, and swings for the gait's.
 * Its landing and the capture point's reference are planned with the steps after it (Englsberger
 * et al. 2015, "Three-dimensional bipedal walking control based on Divergent Component of Motion",
 * IEEE T-RO): the footsteps go along the walk by its distance over a step's whole time and alternate
 * across by the width; the capture point comes to rest over the last of `PREVIEW_STEPS` and is run
 * back from there, on one sole about its middle, on both about a point going from the trailing
 * sole's middle to the leading one's. `capture` is where it is as the foot lands and `handover`
 * where it is as the foot lifts. The landing moves by what the body's measured capture point,
 * run as the stance will run it (`planAcross`: through the double support about the point of both
 * soles that brings it to the handover, then through the swing about the point of the bearing sole
 * that brings it to the reference, each within what the ankles hold; under way, about the swing's
 * pivot for its time left), misses the reference by, over the share of the landing the reference
 * moves with. A body on its plan moves nothing; a step planned as if it were, when it is not,
 * lands short of catching it, and the steps after cannot. `hip` and `hipPlan` are as `walkStep`'s.
 */
function transferStep({ feet, centre, velocity, g, walk, heading, tuning, hip, hipPlan, bend, last, under }: WalkAsk): Planned {
  const side: Side = under ? named(feet, under.foot).side : last === "left" ? "right" : "left";
  const foot = feet.find((f) => f.side === side)!;
  const bearer = feet.find((f) => f !== foot)!;
  const b = bearer.middle;
  const sign = side === "right" ? 1 : -1;
  const facing = landingHeading(bearer, heading);
  const rx = cos(facing);
  const rz = -sin(facing);
  const times = stepTimes(foot, hypot(walk[0], walk[1]), tuning, walk[1] * rx - walk[0] * rz, Math.abs(walk[0] * rx + walk[1] * rz));
  const Tss = times.swing;
  const Tds = times.transfer;
  const T = Tss + Tds;
  const w = pendulumRate(g, centre.y - b.y);
  const W = stepWidth(foot, Math.abs(walk[0] * rx + walk[1] * rz), T, tuning);
  const E = exp(-w * Tss);
  const F = exp(-w * Tds);
  const G = (1 - F) / (w * Tds) - F;
  /** The capture point's reference as the foot lands at (x, z): at the end of the swing, on the bearing sole. */
  const reference = (x: number, z: number): [number, number] => {
    const fx = [x];
    const fz = [z];
    for (let k = 1; k < PREVIEW_STEPS; k++) {
      const across = (k % 2 === 1 ? -sign : sign) * W;
      fx.push(fx[k - 1]! + walk[0] * T + across * rx);
      fz.push(fz[k - 1]! + walk[1] * T + across * rz);
    }
    // At rest over the last footstep; back through each double support and single support.
    let xi = fx[PREVIEW_STEPS - 1]!;
    let zi = fz[PREVIEW_STEPS - 1]!;
    for (let k = PREVIEW_STEPS - 1; k >= 1; k--) {
      const ax = F * xi + fx[k - 1]! * (1 - F) + (fx[k]! - fx[k - 1]!) * G;
      const az = F * zi + fz[k - 1]! * (1 - F) + (fz[k]! - fz[k - 1]!) * G;
      xi = fx[k - 1]! + E * (ax - fx[k - 1]!);
      zi = fz[k - 1]! + E * (az - fz[k - 1]!);
    }
    return [F * xi + b.x * (1 - F) + (x - b.x) * G, F * zi + b.z * (1 - F) + (z - b.z) * G];
  };
  // The steady landing, and the reference there; the reference moves with the landing by F + G.
  let tx = b.x + walk[0] * T + sign * W * rx;
  let tz = b.z + walk[1] * T + sign * W * rz;
  const [cx, cz] = reference(tx, tz);
  // The measured capture point as the swing begins: now, under way; else run through the double
  // support about its pivot, chosen as the stance chooses it, to bring it to the handover.
  const xi0 = centre.x + velocity.x / w;
  const zi0 = centre.z + velocity.z / w;
  const Fi = 1 / F;
  const hx = b.x + E * (cx - b.x);
  const hz = b.z + E * (cz - b.z);
  const [qx, qz] = under ? [b.x, b.z]
    : pivotWithin(pressureRegions(feet), xi0, zi0, (hx - xi0 * Fi) / (1 - Fi), (hz - zi0 * Fi) / (1 - Fi), 0);
  const xi = under ? xi0 : qx + (xi0 - qx) * Fi;
  const zi = under ? zi0 : qz + (zi0 - qz) * Fi;
  const swing = under ? Math.max(under.remaining, 0) : Tss;
  const run = exp(w * swing);
  const [shx, shz] = under?.shift ?? [0, 0];
  // The pivot is chosen while no less than the horizon is left, and held after
  // (`GaitTuning.horizon`); the capture point runs from it for what is left.
  const [px, pz] = under && under.remaining < tuning.horizon ? [under.pivot.x, under.pivot.z]
    : pivotWithin([bearingOf(bearer)], xi, zi, (cx + shx - xi * run) / (1 - run), (cz + shz - zi * run) / (1 - run), 0);
  const ex = px + (xi - px) * run - shx;
  const ez = pz + (zi - pz) * run - shz;
  tx += (ex - cx) / (F + G);
  tz += (ez - cz) / (F + G);
  [tx, tz] = ownSide(foot, b, tx, tz, rx, rz, sign, tuning.clearance);
  const [cx0, cz0] = centreAtLanding(b, centre, velocity, w, qx, qz, under ? 0 : Tds, px, pz, swing);
  // A step lands within the whole of the leg's reach: the gait's reserve is the steady walk's
  // (`stepsWithin`), left for this step's corrections.
  const [wx, wz, within] = reachableStep({
    foot,
    dx: tx - b.x,
    dz: tz - b.z,
    cx: cx0,
    cz: cz0,
    rx,
    rz,
    sign,
    tuning,
    hip,
    bend,
    reserve: 1,
    bends: true,
  });
  [tx, tz] = clearOfBearer(bearer, foot, b.x + wx, b.z + wz, tuning.clearance);
  const capture = reference(tx, tz);
  const [lx, lz] = [cx0, cz0];
  return {
    step: {
      foot: foot.name,
      to: [tx, tz],
      seconds: Tss,
      lift: tuning.lift,
      transfer: Tds,
      capture,
      handover: [b.x + E * (capture[0] - b.x), b.z + E * (capture[1] - b.z)],
      lean: landingLeanOf(foot, tx - b.x, tz - b.z, lx, lz, rx, rz, sign, hipPlan),
    },
    within,
  };
}

/**
 * The pace a stance on both feet plans its next step at, world (x, z), m/s: the walk's `pace`, if
 * the step planned at it from the body as it is lands within the leg's reach (`reachableStep`); else
 * the pace nearest it, between it and the body's own (`velocity` over the ground), whose step
 * does; null if none does, the body's own among them. A step that slows the walk lands further
 * out than a steady step, on the capture point to stop it, and the leg reaches only so far:
 * planned past that, the step lands short, the body falls on past its plan by exp(w T) a step
 * and the steps after cannot catch it. So a walk slows only as fast as its steps can, and goes
 * on from the pace planned; and where no pace has a step that holds the body, a walk's step
 * cannot, and a recovery's catches it (`ownStep`). By bisection, to `PACE_STEP`.
 */
function reachablePace(ask: Omit<WalkAsk, "walk" | "hipPlan" | "under">, pace: readonly [number, number]): [number, number] | null {
  const { velocity, tuning, hip, last } = ask;
  const reaches = (x: number, z: number): boolean => {
    const planned: WalkAsk = { ...ask, walk: [x, z], hipPlan: hip, under: null };
    return (tuning.transfer && last ? transferStep(planned) : walkStep(planned)).within;
  };
  if (reaches(pace[0], pace[1])) return [pace[0], pace[1]];
  if (!reaches(velocity.x, velocity.z)) return null;
  const dx = velocity.x - pace[0];
  const dz = velocity.z - pace[1];
  const d = hypot(dx, dz);
  let low = 0;
  let high = 1;
  while ((high - low) * d > PACE_STEP) {
    const k = (low + high) / 2;
    if (reaches(pace[0] + dx * k, pace[1] + dz * k)) high = k; else low = k;
  }
  return [pace[0] + dx * high, pace[1] + dz * high];
}

/**
 * The walk's pace toward `walk` (none: toward standing) at the gait's acceleration, and no faster
 * than the legs can step its way facing `heading` with their hips lowered by the gait's `crouch`
 * from `hip`, the goal's height over the soles (`fastestPace`): a pace asked past that is taken at
 * that, and the steps planned are steps the legs can take. The hips are lowered no further than the
 * steps at the pace need, or at the body's own speed where it goes faster, up to what the legs step
 * (`walkHeight`, into `StanceState.crouch`): a longer step lands further from a lower hip, a walk
 * crouches for its pace, not for the pace asked, and a walk slowing still takes the long steps its
 * speed needs, its hips not raised over legs that brake it.
 */
export function paceToward(s: Stance, walk: readonly [number, number] | null | undefined, heading: number, hip: number, dt: number): void {
  const { state } = s;
  const { pace, gait } = state;
  const bend = STANCE_KNEE_BEND;
  const wx = walk?.[0] || 0;
  const wz = walk?.[1] || 0;
  const dx = wx - pace[0];
  const dz = wz - pace[1];
  const most = gait.accel * dt;
  const d = hypot(dx, dz);
  const k = d > most ? most / d : 1;
  pace[0] += dx * k;
  pace[1] += dz * k;
  const p = hypot(pace[0], pace[1]);
  state.crouch = 0;
  if (p > 0) {
    const ux = pace[0] / p;
    const uz = pace[1] / p;
    const low = hip - gait.crouch;
    const fastest = fastestPace(s.feet, ux, uz, heading, gait, low, bend);
    if (p > fastest) {
      pace[0] *= fastest / p;
      pace[1] *= fastest / p;
    }
    const v = state.reading.velocity;
    const speed = Math.max(Math.min(p, fastest), Math.min(fastest, Math.sqrt(v.x * v.x + v.z * v.z)));
    state.crouch = hip - walkHeight(s.feet, ux, uz, speed, heading, gait, bend, low, hip);
  }
}

/**
 * The catch of a body pushed during a weight shift (`SwingGoal.shift`), its own step's or the
 * goal's, if it is pushed: the step it takes instead (`recoveryStep`), into `reading.own`, and
 * whether it took one. A shift carries the capture point toward the bearing sole, past what both
 * soles hold if need be; one that has left them and goes on away from that sole would not end,
 * and the body falls with both feet down. A walk of the stance's own goes on from the catch, the
 * other foot next. A double support's shift carries it out of both soles by its plan, not by a
 * push; a step from a stand's shift carries it toward its handover (`SwingGoal.handover`), and is
 * pushed when it goes on away from that.
 */
export function catchStep(s: Stance): boolean {
  const { feet, state } = s;
  const { reading, step } = state;
  const { recovery } = s.tuning;
  const swing = step.swing;
  if (!recovery || reading.phase !== "shift" || !swing || swing.transfer) return false;
  const bearer = otherFoot(feet, swing.foot);
  const off = swing.handover ? fromHandover(s, reading.velocity, swing.handover) : outside(s, reading.velocity, [bearer]);
  const away = off > step.off;
  step.off = off;
  const assistMargin = assistReach(s);
  const hold = holding(s);
  const carried = carriedVelocity(s);
  if (!away || outside(s, carried, hold) <= recovery.margin + assistMargin) return false;
  reading.own = recoveryStep(s, { recovery, holding: hold, under: null });
  step.recovering = true;
  state.stride = state.striding ? named(feet, reading.own.foot).side : null;
  reading.recoveries += 1;
  return true;
}

/**
 * A recovery step under way (`step.recovering`), re-aimed each control step from the body's
 * measured capture point (`recoveryStep`'s `under`), as a walk's step is (`ownStep`); the catch of
 * a weight shift (`catchStep`) among them, which runs to its landing before any step the goal asks.
 */
export function aimRecovery(s: Stance): void {
  const { feet, state } = s;
  const { reading, step } = state;
  const { recovery } = s.tuning;
  if (!recovery || !reading.own || !step.recovering || reading.phase !== "swing" || !step.lifted || step.swing !== reading.own) return;
  const under: Underway = {
    foot: reading.own.foot,
    pivot: reading.place,
    remaining: reading.own.seconds - step.time,
    shift: step.shift.capture,
  };
  const aimed = recoveryStep(s, { recovery, holding: feet, under });
  reading.own = step.swing = { ...reading.own, to: aimed.to };
}

/** `pace` gone toward `walk` by at most `by`, m/s. */
function leadPace(pace: readonly [number, number], walk: readonly [number, number], by: number): [number, number] {
  const dx = walk[0] - pace[0];
  const dz = walk[1] - pace[1];
  const d = hypot(dx, dz);
  const k = d > by ? by / d : 1;
  return [pace[0] + dx * k, pace[1] + dz * k];
}

/**
 * **What `ownStep` is asked**: the `heading` the stance faces, its hips' height `hip` over the
 * soles by the goal's, whether the walk is `halted` (`StanceGoal.halt`) and the `walk` asked
 * (`StanceGoal.walk`).
 */
interface OwnStepAsk {
  readonly heading: number;
  readonly hip: number;
  readonly halted: boolean;
  readonly walk: StanceGoal["walk"];
}

/**
 * The step a stance on both feet takes of itself (`reading.own`), facing `heading`, its hips `hip`
 * over the soles by the goal's height, less the walk's crouch (`paceToward`). Standing, it steps to
 * walk, each foot in turn, or to catch the body where no walk's step holds it (`reachablePace`);
 * to settle a walk's end at its own stance; or, walking nowhere, once its capture point has left
 * what both its soles hold, to catch it: a foot the body's own motion lifts, a strike's, with the
 * capture point within, is pressed back down where it stood (`holdStance`), not stepped. A catch is
 * planned with the hips lowered by the gait's crouch, as a walk's longest steps are (`paceToward`):
 * a step that catches a body crouches for its reach. A walk's or a recovery's step under way is
 * re-aimed each step. Each step runs to its landing unless the goal asks for one of its own. A
 * walk's step not yet lifted is not taken where the walk asked has turned from the one it was
 * planned at, none of it along that one: it is planned again, so a step from a stand is not fallen
 * into for a walk asked one instant. `halted` (`StanceGoal.halt`), a walk's step not yet lifted is
 * not taken, and no step settles the walk's end: it steps only to catch the body.
 */
export function ownStep(s: Stance, { heading, hip, halted, walk }: OwnStepAsk): void {
  const { feet, rest, state } = s;
  const { reading, pace, step, gait } = state;
  const { recovery } = s.tuning;
  const bend = STANCE_KNEE_BEND;
  const hips = hip - state.crouch;
  const turned = !!walk && !!state.striding && walk[0] * state.striding[0] + walk[1] * state.striding[1] <= 0;
  if ((halted || turned) && reading.own && !step.recovering && reading.phase === "shift") {
    reading.own = null;
    reading.phase = "stand";
  }
  // The height the plan holds the hips at: its own less the centre of mass's rise over them, or the goal's before it has one.
  const hipPlan = state.plan.on ? state.plan.at.y - s.rise : hip;
  // What every walk's step here is planned from but its walk, its planned hip height and its last and under way.
  const asked = {
    feet,
    centre: reading.centre,
    velocity: reading.velocity,
    g: gravityOf(s),
    heading,
    tuning: gait,
    hip: hips,
    bend,
    start: walk ?? [pace[0], pace[1]] as const,
  };
  if (!reading.own && reading.phase === "stand") {
    const going = pace[0] !== 0 || pace[1] !== 0;
    const assistMargin = assistReach(s);
    const hold = holding(s);
    const carried = carriedVelocity(s);
    if (going || (state.stride && recovery && outside(s, carried, hold) > recovery.margin + assistMargin)) {
      // Walking, or stopping a walk still under way: its steps keep their alternation, each at the
      // pace the leg can take it (`reachablePace`), which the walk's pace goes on from.
      // A walk's first step, no stride before it, is planned at the pace the walk will have as it
      // lands, the gait's acceleration over its swing, whether or not it falls to start
      // (`GaitTuning.fallsToStart`): planned at its first instant's, it lands where it stood. The
      // walk's pace still goes toward the one asked at that acceleration, the step planned ahead of it.
      const fromStand = walk !== null && walk !== undefined && !state.stride;
      const reach = reachablePace({ ...asked, last: state.stride }, fromStand ? leadPace(pace, walk, gait.accel * gait.seconds) : pace);
      if (reach && !fromStand) {
        pace[0] = reach[0];
        pace[1] = reach[1];
      }
      state.striding = reach ? [reach[0], reach[1]] : [pace[0], pace[1]];
      const caught = reach || !recovery || !unheld(s, hold, recovery.margin + assistMargin)
        ? null
        : recoveryStep(s, { recovery, holding: hold, under: null });
      if (caught) {
        // No pace between the walk's and the body's own has a step the legs reach: no walk's step
        // holds the body, and a recovery's catches it, which the walk goes on from.
        reading.own = caught;
        step.recovering = true;
        reading.recoveries += 1;
      } else {
        const ask: WalkAsk = { ...asked, walk: state.striding, hipPlan, last: state.stride, under: null };
        reading.own = (gait.transfer && state.stride ? transferStep(ask) : walkStep(ask)).step;
        step.recovering = false;
        reading.strides += 1;
      }
    } else if (!halted && state.stride && across(feet, heading) < rest) {
      // A walk has ended on the gait's width, narrower than the body's own stance: one step
      // puts the feet back at the width it was built standing at.
      state.striding = null;
      reading.own = settleStep(feet, state.stride, heading, rest, gait);
      step.recovering = false;
    } else if (recovery && outside(s, carried, feet) > recovery.margin + assistMargin) {
      state.striding = null;
      reading.own = recoveryStep(s, { recovery, holding: hold, under: null });
      step.recovering = true;
      reading.recoveries += 1;
    }
    state.stride = state.striding && reading.own ? named(feet, reading.own.foot).side : null;
  } else if (reading.own && step.recovering) {
    aimRecovery(s);
  } else if (reading.own && state.striding && reading.phase === "swing" && step.lifted && step.swing === reading.own) {
    // A walk's step under way lands where the body's capture point, measured, says it must: the
    // body lags its plan, and a landing fixed at lift carries the lag into the next step.
    const under: Underway = {
      foot: reading.own.foot,
      pivot: reading.place,
      remaining: reading.own.seconds - step.time,
      shift: step.shift.capture,
    };
    // (`state.striding` is the pace the step was planned at.)
    const ask: WalkAsk = { ...asked, walk: state.striding, hipPlan, last: null, under };
    if (reading.own.transfer) {
      const aimed = transferStep(ask).step;
      reading.own = step.swing = { ...reading.own, to: aimed.to, capture: aimed.capture!, lean: aimed.lean };
    } else {
      const aimed = walkStep(ask).step;
      reading.own = step.swing = { ...reading.own, to: aimed.to, lean: aimed.lean };
    }
  }
}
