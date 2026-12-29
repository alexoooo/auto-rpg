/**
 * The steps balance takes of itself: a walk's (`walkStep`, `transferStep`), the one that ends a
 * walk (`settleStep`) and the one that catches a push (`recoveryStep`), each placed from the
 * body's capture point; and which of them balance takes, and when (`ownStep`), at the pace its
 * walk has reached (`paceToward`).
 */
import type { BalanceGoal, SwingGoal, TransferSwing, WalkSwing } from "./goal.ts";
import { Vector3 } from "../../core/math/vector.ts";
import {
  gravityOf, recovering, type BalanceBody, type BalanceState, type BalanceWork, type Shifting, type StepUnderway, type Taken, type Whose,
} from "./state.ts";
import { BALANCE_KNEE_BEND, RUN_BRAKE, type StepTuning, type RecoveryTuning } from "./tuning.ts";
import {
  DOWN, bearingOf, clearAcross, clearAlong, landingHeading, legLength, pivotWithin, plantedHeading,
  outwardOf, pressureRegions, soleHeight, turnedOver, turnedToward, withinSupport,
  type FootState, type Sole,
} from "../support.ts";
import { askedWay, swingBowToRef } from "../swing-path.ts";
import { swingSeconds, swingWaySeconds, withinReach, reachableSole, landingLean, reachAt } from "../swing-leg.ts";
import { sin, cos, cosh, exp, hypot, sinh } from "../../core/math/real.ts";
import { wrap } from "../../core/math/turn.ts";

import { type BearingEnd } from "../../core/bodies/spec/body.ts";
import { otherSide, type Side } from "../../core/bodies/bilateral.ts";

/**
 * **What the step piece is handed**: balance's body; its own memory, the step under way and the
 * walk's pace; the reading; the plan, whose crouch it sets for its pace; and the step pattern asked.
 */
type StepPiece = BalanceBody & {
  readonly state: Pick<BalanceState, "step" | "pace" | "reading" | "plan">;
  readonly work: Pick<BalanceWork, "stepTuning" | "height">;
};

/** The feet of balance that hold it (`holding`): a scratch, read before the next call. */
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
  /** Whether no sole bears (`Swinging.flown`): the body flies on to the landing and its capture point with it. */
  readonly flown?: boolean;
  /** The step's whole time, as planned (`SwingGoal.seconds`): a flying step's stance and flight (`flyingStep`). */
  readonly seconds?: number;
}

/**
 * **What a walk's step is planned from**: the `feet`; the body's `centre` of mass and its
 * `velocity`, falling under `g`; the walk's velocity `walk`, world (x, z), m/s, facing `heading`,
 * by the step `tuning`; the hips `hip` over the soles as the step is planned, and `hipPlan`, the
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
  readonly tuning: StepTuning;
  readonly hip: number;
  readonly hipPlan: number;
  readonly bend: number | null;
  readonly last: Side | null;
  /** The side a first step put off had begun with, that it goes on with whatever way it is now asked. */
  readonly begun: Side | null;
  readonly under: Underway | null;
  /** The share of the leg's reach the step's landing is within (`reachableStep`); none, the whole of it. */
  readonly reserve?: number;
  /**
   * The walk asked of a stand, world (x, z), m/s, or with none asked the pace it goes at: what a
   * first step starts by, its foot (`startingSide`) and whether it falls (`fallsToStart`), the pace
   * it is planned at (`walk`) bent toward what the legs reach.
   */
  readonly start: readonly [number, number];
  /** What bounds the step's turn where the walk turns by its steps (`BalanceTuning.stepwise`); null where it does not. */
  readonly stepwise: Turning | null;
}

/** The legs a turn is held to (`steppedToward`): the walk's own steps, the hips `low` over the soles, m, the lowest they go. */
interface Legs {
  readonly feet: readonly FootState[];
  readonly tuning: StepTuning;
  readonly low: number;
}

/**
 * **What a step that turns the body goes on from** (`BalanceTuning.stepwise`): the heading `from` it was last turned to
 * (`turnedToward`), the velocity it is `carried` at (`Walked.carried`; null, not bound by it) and the `legs` that step at it.
 */
interface Turning {
  readonly from: number;
  readonly carried: readonly [number, number] | null;
  readonly legs: Legs;
}

/** How finely `steppedToward` finds a facing, rad: a numeric setting. */
const TURN_STEP = 0.01;

/**
 * As far from facing `from` toward `to` as the `legs` can still take a walk's steady steps at the velocity (`x`, `z`)
 * (`stepsWithin`); `from` where they can nowhere nearer. A body turned across a speed its legs step only forward is not caught
 * by the steps after. `to` is tried first: the legs are slowest across, and a turn may step over that. By bisection.
 */
function steppedToward({ feet, tuning, low }: Legs, [x, z]: readonly [number, number], from: number, to: number): number {
  const v = hypot(x, z);
  const turn = wrap(to - from);
  const holds = (facing: number): boolean => stepsWithin(feet, v, x / v, z / v, facing, tuning, low, BALANCE_KNEE_BEND);
  if (v === 0 || turn === 0 || holds(to)) return to;
  let near = 0;
  let far = 1;
  while ((far - near) * Math.abs(turn) > TURN_STEP) {
    const k = (near + far) / 2;
    if (holds(from + k * turn)) near = k; else far = k;
  }
  return from + near * turn;
}

/** The heading `ask`'s step lands facing over `bearer`, no further than its hip lets it, nor than its legs step at the speed it goes. */
function landsFacing(bearer: FootState, ask: WalkAsk): number {
  const { heading, stepwise } = ask;
  if (!stepwise) return landingHeading(bearer, heading);
  const { from, carried, legs } = stepwise;
  const to = turnedOver(bearer, heading, from);
  return carried ? steppedToward(legs, carried, landingHeading(bearer, from), to) : to;
}

/**
 * `plan`'s step for `ask`, no further turned than the legs step at the speed it carries the body (`Walked.carried`): the speed of the
 * same step planned facing the way the body was last turned to.
 */
function turnedStep<T extends WalkSwing | TransferSwing>(plan: (ask: WalkAsk) => Planned<T>, ask: WalkAsk): Planned<T> {
  const { heading, stepwise } = ask;
  if (!stepwise || stepwise.carried || stepwise.from === heading) return plan(ask);
  const { carried = null } = plan({ ...ask, heading: stepwise.from }).step;
  return plan({ ...ask, stepwise: { ...stepwise, carried } });
}

/** How finely, s, a walk's step under way finds the time left it lands sooner by, and the least it is left (`ownStep`). */
const LANDS_SOONER = 0.01;

/** A walk's step, and whether the leg lands the whole of its landing (`reachableStep`). */
interface Planned<S extends SwingGoal> {
  readonly step: S;
  readonly within: boolean
}

/** The soles' middles' distance apart across `heading` (rad about up, 0 facing +z), m. */
function across(feet: readonly FootState[], heading: number): number {
  const [a, b] = feet;
  return Math.abs((b!.middle.x - a!.middle.x) * cos(heading) - (b!.middle.z - a!.middle.z) * sin(heading));
}

/**
 * The step that ends a walk at the body's own balance: the foot that did not take the walk's last
 * step (`last`) lands `width` from the other's sole's middle across the heading, beside it, after
 * the weight has shifted off it, as a walk's first step does.
 */
function settleStep(feet: readonly FootState[], last: Side, heading: number, width: number, tuning: StepTuning): SwingGoal {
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
 * The step that catches the balance `s`'s body where a recovery steps for it (`unheld`), the body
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
 * leg, if it is set, in place of the walk's `longest`. A step tuning's own catch (`StepTuning.catch`)
 * sets its longest, its effort and its reach past the capture point over the recovery's and the walk's.
 *
 * `under` re-aims the step under way, as a walk's is (`walkStep`): its foot steps on, and lands
 * where the body's measured capture point, run about the pivot the plan holds for the swing's time
 * left, says it must, past it by `tuning.reach` as at the start. The body lags its plan where the
 * plan's pivot asks of an ankle more than the body gives it, and a landing fixed at the lift is
 * then short of the capture point by the lag, grown by the swing's end: the next step lands shorter
 * still, and the body is not caught. Each landing is kept off the bearing sole (`clearOfBearer`)
 * and within the leg's reach from its hip where the body carries it as the foot lands
 * (`reachableStep`, the body facing `facing` over its bearer, its hips over the soles as read less the walk's crouch): the leg lands
 * as far as it can, and the step after goes on.
 * A landing the leg cannot reach over the recovery's time is planned over its `fast` time instead:
 * a quicker step lands nearer where the capture point will be.
 * `holding` are the feet that hold the body (`holding`): the one nearer the capture point bears
 * the step; with one, that one, and the other steps, wherever it is: the body has tipped off that
 * foot, and the leg left hanging would land as a strut that throws the body on.
 */
function recoveryStep(s: StepPiece, { recovery: tuning, holding, under, facing }: {
  readonly recovery: RecoveryTuning; readonly holding: readonly FootState[]; readonly under: Underway | null;
  readonly facing: (bearer: FootState) => number;
}): SwingGoal {
  const { feet } = s;
  const { reading } = s.state;
  const { stepTuning: walking } = s.work;
  const centre = reading.centre;
  const velocity = carriedVelocity(s);
  const g = gravityOf(s);
  const hip = hipHeight(s) - walking.crouch;
  const own = walking.catch;
  const longest = own?.longest ?? tuning.longest;
  const strength = own?.effort ?? tuning.effort;
  const stepping = {
    ...walking, ...(longest === undefined ? {} : { longest }), ...(strength === undefined ? {} : { effort: strength }),
  };
  const past = own?.reach ?? tuning.reach;
  const { clearance, effort } = stepping;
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
    const heading = facing(bearer);
    const rx = cos(heading);
    const rz = -sin(heading);
    const grow = exp(w * seconds);
    const ex = px + (xi - px) * grow;
    const ez = pz + (zi - pz) * grow;
    const ax = ex + (ex - b.x) * past;
    const az = ez + (ez - b.z) * past;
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
      tuning: stepping,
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
  // (`swingWaySeconds`, `wayTo`), the landing then where the capture point will be by then. It ends as the
  // sole meets the ground: a foot that steps from the air comes down to it.
  const planned = (bearer: FootState, foot: FootState, seconds: number): [number, number] => {
    const [px, pz] = withinSupport([bearingOf(bearer)], xi, zi, 0);
    return landing(bearer, foot, px, pz, seconds, stepping.reserve);
  };
  // The way a step of `foot` over `seconds` is reckoned to go, m: straight, or round `bearer` as its swing will
  // (`BalanceTuning.roundly`).
  const wayTo = (bearer: FootState, foot: FootState, x: number, z: number, seconds: number): number => {
    if (!s.tuning.roundly) return hypot(x - foot.middle.x, z - foot.middle.z);
    const { bow, progress, path, along, accel } = s.scratch;
    swingBowToRef(
      foot.middle, [x, z], bearer.middle, bearer.ends.front.middle, bearer.ends.heel.middle,
      clearAlong(bearer, foot, clearance), clearAcross(foot, clearance), outwardOf(foot, facing(bearer)), { seconds }, along, bow,
    );
    return askedWay(foot.middle, [x, z], bow, progress, path, along, accel);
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
    const need = swingWaySeconds(foot.leg, wayTo(bearer, foot, tx, tz, seconds), effort);
    if (need > seconds) {
      seconds = need;
      [tx, tz] = planned(bearer, foot, seconds);
    }
    const turned = s.tuning.stepwise ? { facing: facing(bearer) } : {};
    return { foot: foot.name, to: [tx, tz], seconds, lift: tuning.lift, shift: false, early: true, ...turned };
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

/** The legs of `s` as its walk steps at their lowest (`StepTuning.crouch`). */
const legsOf = ({ feet, rise, work: { height, stepTuning } }: StepPiece): Legs =>
  ({ feet, tuning: stepTuning, low: height - rise - stepTuning.crouch });

/**
 * The heading the body was last turned to, where the walk turns by its steps: its last step's, as far as its planted feet let it
 * face that, or with none, the nearest to `heading` they do.
 */
const turnedLast = ({ feet, state: { step: { underway } } }: StepPiece, heading: number): number =>
  plantedHeading(feet, underway.swing?.facing ?? heading);

/**
 * The way a catch lands facing over the foot that bears it: as the pelvis faces, or where the walk turns by its steps
 * (`BalanceTuning.stepwise`), as the step in its place would toward `heading`, at the speed the body falls at: from the
 * facing it has, its last step's, or the pelvis's own where none turned it or one not yet lifted still does.
 */
const catchFacing = (s: StepPiece, heading: number) => (bearer: FootState): number => {
  if (!s.tuning.stepwise) return s.state.reading.facing;
  const { x, z } = carriedVelocity(s);
  const { reading, step } = s.state;
  const from = step.underway.phase === "shift" ? reading.facing : turnedLast(s, reading.facing);
  return steppedToward(legsOf(s), [x, z], landingHeading(bearer, from), turnedOver(bearer, heading, from));
};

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
 * returns (`BalanceReading.momentum`), into the scratch's `carried`. A trunk swung toward a push
 * slows the centre of mass while it swings (the hip strategy), and brings it on again as it is
 * brought back, by the momentum over the mass and the centre's height; a recovery reads its
 * capture point by this velocity, so a push the trunk has taken up for the moment reads as the
 * push it is, and the step it needs is taken then and lands where it will be needed.
 */
function carriedVelocity(s: StepPiece): Vector3 {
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
 * How far the capture point of the balance's body moving at `velocity` is outside the region the
 * ankles of `of`, of its feet, hold (`bearingOf`), m.
 */
function outside(s: StepPiece, velocity: Vector3, of: readonly FootState[]): number {
  return offSoles(s, velocity, pressureRegions(of));
}

/** `outside`, of what `soles` hold. */
function offSoles(s: StepPiece, velocity: Vector3, soles: readonly Sole[]): number {
  const centre = s.state.reading.centre;
  const w = pendulumRate(gravityOf(s), overSoles(s.feet, centre));
  const xi = centre.x + velocity.x / w;
  const zi = centre.z + velocity.z / w;
  const [hx, hz] = withinSupport(soles, xi, zi, 0);
  return hypot(xi - hx, zi - hz);
}

/**
 * **Whether a step planned from `ask` falls to start** (`StepTuning.fallsToStart`): its step tuning's
 * does, from a stand: no step before it (`last`) or under way, the body's capture point over its
 * feet, and the shift, pushing off both soles for the swing's time (`grow`, how far the capture point runs from a pivot over
 * it), bringing the capture point toward the step's `handover` as far as the back of its bearing sole (the foot it does not
 * start with, `firstSide`) or past it the way it walks, so that falling about it the body falls the way it
 * walks. A body taken over moving, with no stride of its own, is not standing, and is caught as it
 * goes; one stood on a foot too far ahead of it to be pushed over, as a long step back leaves it, would fall back off it.
 */
function fallsToStart(ask: WalkAsk, handover: readonly [number, number], grow: number): boolean {
  const { feet, centre, velocity, g, start, tuning, last, under } = ask;
  if (!tuning.fallsToStart || last || under) return false;
  const w = pendulumRate(g, overSoles(feet, centre));
  const xi = centre.x + velocity.x / w;
  const zi = centre.z + velocity.z / w;
  const regions = pressureRegions(feet);
  const [hx, hz] = withinSupport(regions, xi, zi, 0);
  if (hx !== xi || hz !== zi) return false;
  const [px, pz] = pivotWithin(regions, xi, zi, (handover[0] - xi * grow) / (1 - grow), (handover[1] - zi * grow) / (1 - grow), 0);
  const { front, heel } = feet.find((f) => f.side !== firstSide(ask))!.ends;
  const past = (point: Vector3): number =>
    (px + (xi - px) * grow - point.x) * start[0] + (pz + (zi - pz) * grow - point.z) * start[1];
  return Math.max(past(front.middle), past(heel.middle)) >= 0;
}

/** How far the balance's body's capture point, at `velocity`, is from `handover`, m. */
function fromHandover(s: StepPiece, velocity: Vector3, handover: readonly [number, number]): number {
  const centre = s.state.reading.centre;
  const w = pendulumRate(gravityOf(s), overSoles(s.feet, centre));
  return hypot(centre.x + velocity.x / w - handover[0], centre.z + velocity.z / w - handover[1]);
}

/**
 * Whether a recovery steps for the balance's body held by `holding` of its feet (`holding`): a foot
 * holds nothing, or its capture point, at its carried velocity (`carriedVelocity`), is more than
 * `margin` outside what they hold (`outside`).
 */
function unheld(s: StepPiece, holding: readonly FootState[], margin: number): boolean {
  return holding.length < s.feet.length || outside(s, carriedVelocity(s), holding) > margin;
}

/**
 * The body's `velocity` past the `walk` asked (x, z), m/s, into the scratch's `pastWalk`: less what it already goes of that
 * walk. A body walking steadily has its capture point ahead of its feet by its pace alone, out past what they hold with
 * nothing wrong.
 */
function pastWalk(s: StepPiece, velocity: Vector3, walk: readonly [number, number]): Vector3 {
  const pace = hypot(walk[0], walk[1]);
  if (pace === 0) return velocity;
  const ux = walk[0] / pace;
  const uz = walk[1] / pace;
  const goes = Math.min(pace, Math.max(0, velocity.x * ux + velocity.z * uz));
  return s.scratch.pastWalk.set(velocity.x - goes * ux, velocity.y, velocity.z - goes * uz);
}

/**
 * How far outside what the soles hold a body's capture point may be and its assist hold it there
 * with no step, m: the share `RecoveryTuning.assisted` of what the assist's ceiling (`Assist.most`)
 * holds against the fall of a pendulum of the centre of mass's height h over the soles, a force F
 * at the centre of mass F h / (m g) and a moment M about it M / (m g), each as the pendulum's pivot
 * moved against the fall. None with no assist, or none on: the step is the soles' own.
 */
function assistReach(s: StepPiece): number {
  const { assist, feet } = s;
  const total = s.parts().mass;
  const { recovery } = s.tuning;
  const c = s.state.reading.centre;
  if (!assist || !assist.on || !recovery || recovery.assisted <= 0) return 0;
  const height = overSoles(feet, c);
  return recovery.assisted * (assist.most.force * height + assist.most.moment) / (total * gravityOf(s));
}

/** The hips' height over the soles, m, as read: the centre's over the support and the hips' over the centre (`FootMemory.hip`). */
function hipHeight(s: StepPiece): number {
  const { feet } = s;
  const { reading } = s.state;
  return reading.centre.y - reading.support.y + (feet[0]!.memory.hip.y + feet[1]!.memory.hip.y) / 2;
}

/** Whether `foot`'s sole is down on the ground it stood on, whatever it bears. */
const isDown = (foot: FootState): boolean => soleHeight(foot) <= DOWN;

/**
 * The feet that hold balance on both feet: those the ground has pressed within the height's
 * constant (`FootMemory.lifted`, `seconds.height`) whose sole is still down on the ground it
 * stood on (`soleHeight`, `DOWN`), but never the foot a step of its own is swinging
 * (`Swinging.lifted`); all of them if neither holds. A landed sole that bounces holds; a foot the
 * body has tipped off, or lifts as it falls, holds nothing: the capture point is read against
 * the other's, and it is the one that steps. Into `HOLDING`.
 */
function holding(s: StepPiece): readonly FootState[] {
  const { feet } = s;
  const { height } = s.tuning.seconds;
  const { underway } = s.state.step;
  const swung = underway.phase === "swing" && underway.lifted && underway.whose !== "asked" ? underway.swing.foot : null;
  HOLDING.length = 0;
  for (const foot of feet) if (foot.name !== swung && foot.memory.lifted <= height && isDown(foot)) HOLDING.push(foot);
  if (HOLDING.length === 0) for (const foot of feet) HOLDING.push(foot);
  return HOLDING;
}

/** The feet that may bear a catch of a thrown body: those whose soles are down, bearing or not; what holds it where none is. */
function standing(s: StepPiece): readonly FootState[] {
  const down = s.feet.filter(isDown);
  return down.length > 0 ? down : holding(s);
}

/** A walk's step's lift at its `pace`, m/s: the step tuning's, and its rise with the pace (`StepTuning.rise`). */
const liftAt = (tuning: StepTuning, pace: number): number => tuning.lift + (tuning.rise ?? 0) * pace;

/** A step's swing and transfer times, s (`stepTimes`). */
interface StepTimes {
  readonly swing: number;
  readonly transfer: number;
}

/**
 * A step's swing and transfer times, s: the swing the step tuning's, or longer if the swing hip needs it
 * at the walk's `pace`, m/s (`swingSeconds`); the transfer the step tuning's.
 */
function stepTimes(foot: FootState, pace: number, tuning: StepTuning): StepTimes {
  const { transfer } = tuning;
  return { swing: Math.max(tuning.seconds, swingSeconds(foot.leg, pace, transfer, tuning.effort)), transfer };
}

/**
 * The launch of `foot`'s step in a walk going (`x`, `z`), its toes the way (`fx`, `fz`) from the
 * sole's middle (`StepTuning.launch`), or null: launched where the walk leaves the trailing foot off
 * its toes, its way out through the front edge from the sole's middle, as the foot rolls onto that
 * edge to be turned up about it (`rollFeet`); any other way it swings from rest after the stride's
 * own double support: turned up about its toes, a foot goes on along itself, and a walk to the side
 * launched so stepped toward the other foot three or four times a trial where it had none.
 */
function launchOf(
  foot: FootState, tuning: StepTuning, x: number, z: number, fx: number, fz: number,
): NonNullable<StepTuning["launch"]> | null {
  const toward = x * fx + z * fz;
  const aside = Math.abs(x * fz - z * fx);
  return tuning.launch !== undefined && toward > 0 && aside * foot.reach <= toward * foot.width / 2 ? tuning.launch : null;
}

/**
 * The soles' middles' distance apart across the heading in a walk going `across` it, m/s, m: the
 * step tuning's width, or a sole's width, the swing's clearance and the walk's distance across the heading
 * over `T` if that is more, so that the feet do not cross and the swing clears the bearing foot.
 */
function stepWidth(foot: FootState, across: number, T: number, tuning: StepTuning): number {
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
 * pelvis's right across the ground (`rx`, `rz`) and the foot's side of it (`sign`); the step
 * `tuning`; the hips' height `hip` over the landing sole's middle; the knee's least `bend` (null,
 * straight); the share of the leg's reach it keeps within (`reserve`); whether the knee
 * `bends` further behind for the reach; and whether it `flies` (`flyingStep`), its feet never down
 * together, so that no spread of them (`StepTuning.longest`) bounds it.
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
  readonly tuning: StepTuning;
  readonly hip: number;
  readonly bend: number | null;
  readonly reserve: number;
  readonly bends: boolean;
  readonly flies?: boolean;
}

/**
 * Where `foot` lands a step asked at (`dx`, `dz`) from the bearing sole's middle, and whether it
 * lands it there: within `reserve` of its leg's reach from its hip where the body carries it
 * (`reachableSole`, `FootMemory.hip`, `StepTuning.reserve`), from the body's centre at (`cx`,
 * `cz`) from that middle as the foot lands, `hip` over the landing sole's middle, its knee bent no
 * less than `bend` (null, straight) and bending further behind for it if it `bends`; and, unless
 * it `flies`, no further than `longest` of the leg, drawn toward the bearing sole for that.
 */
function reachableStep(
  { foot, dx, dz, cx, cz, rx, rz, sign, tuning, hip, bend, reserve, bends, flies }: StepReach,
): [number, number, boolean] {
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
  });
  const longest = flies ? Infinity : tuning.longest * (foot.lengths[0] + foot.lengths[1]);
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
 * reach (`withinReach`), the knee bending for it. At the end of
 * a step the trailing leg is the one stretched: its hip has gone ahead of its ankle by the body's
 * way and the ankle's set behind the sole's middle.
 */
function bearingShare(
  foot: FootState, cx: number, cz: number, rx: number, rz: number, sign: number, hip: number, bend: number | null, reserve: number,
): number {
  return withinReach(
    foot.leg, 0, 0, cx / reserve, cz / reserve, foot.memory.hip, rx, rz, sign, hip - foot.ankle, legLength(foot, bend), foot.back,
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
  feet: readonly FootState[], v: number, ux: number, uz: number, heading: number, tuning: StepTuning, hip: number, bend: number | null,
): boolean {
  const rx = cos(heading);
  const rz = -sin(heading);
  for (let k = 0; k < feet.length; k++) {
    const foot = feet[k]!;
    const bearer = feet[1 - k]!;
    const sign = foot.side === "right" ? 1 : -1;
    const aside = v * Math.abs(ux * rx + uz * rz);
    const { swing, transfer } = stepTimes(foot, v, tuning);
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
    if (bearingShare(bearer, dx / 2, dz / 2, rx, rz, -sign, hip, bend, tuning.reserve) < 1) return false;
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
  feet: readonly FootState[], ux: number, uz: number, heading: number, tuning: StepTuning, hip: number, bend: number | null,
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
  tuning: StepTuning, bend: number | null, low: number, high: number,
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
 * The foot a walk at `walk`, world (x, z), m/s, facing `heading`, starts with: the one behind, if
 * the feet stand split fore and aft by more than a sole's length and the walk goes more ahead or back than aside;
 * else the one on the side the walk goes (the right, going straight). From a split balance the walk
 * goes on from the foot ahead the way it goes: started on its side, the foot ahead steps back
 * beside the other, and a leg reaching ahead with its heel down drags back on it, the knee straight
 * under the body's weight. A walk aside begun by the foot behind swings it across the other and turns the hips away.
 */
function startingSide(feet: readonly FootState[], walk: readonly [number, number], heading: number): Side {
  const left = feet.find((f) => f.side === "left")!;
  const right = feet.find((f) => f.side === "right")!;
  const { front, heel } = right.ends;
  const fx = sin(heading);
  const fz = cos(heading);
  const sole = hypot(front.middle.x - heel.middle.x, front.middle.z - heel.middle.z);
  const split = (right.middle.x - left.middle.x) * fx + (right.middle.z - left.middle.z) * fz;
  const ahead = walk[0] * fx + walk[1] * fz;
  // Within `STRAIGHT` of its speed, the sideways part is the rounding of the pace's two parts, whose sign the heading sets.
  const across = walk[0] * cos(heading) - walk[1] * sin(heading);
  if (Math.abs(ahead) > Math.abs(across) && Math.abs(split) > sole) return split * ahead > 0 ? "left" : "right";
  return across < -STRAIGHT * hypot(walk[0], walk[1]) ? "left" : "right";
}

/**
 * The foot the walk of `ask` starts with from a stand: the one it had begun with, else `startingSide`'s, facing as its feet do where it
 * turns by its steps.
 */
function firstSide({ feet, start, heading, begun, stepwise }: WalkAsk): Side {
  return begun ?? startingSide(feet, start, stepwise ? plantedHeading(feet, heading) : heading);
}

/** The share of a walk's speed below which its part across the heading goes straight (`startingSide`). */
const STRAIGHT = 1e-9;

/**
 * A walk's next step at the velocity `walk`, world (x, z), m/s: the foot other than `last`'s steps,
 * or, starting, `firstSide`'s for the walk it starts by (`start`).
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
function walkStep(ask: WalkAsk): Planned<WalkSwing> {
  const { feet, centre, velocity, g, walk, tuning, hip, hipPlan, bend, last, under, stepwise, reserve = 1 } = ask;
  const side: Side = under ? named(feet, under.foot).side : last ? otherSide(last) : firstSide(ask);
  const foot = feet.find((f) => f.side === side)!;
  const bearer = feet.find((f) => f !== foot)!;
  const b = bearer.middle;
  const sign = side === "right" ? 1 : -1;
  // The pelvis's right across the ground at the heading the step lands facing: +x at heading 0.
  const facing = landsFacing(bearer, ask);
  const rx = cos(facing);
  const rz = -sin(facing);
  const T = stepTimes(foot, hypot(walk[0], walk[1]), tuning).swing;
  const w = pendulumRate(g, centre.y - b.y);
  const grow = exp(w * T);
  const W = stepWidth(foot, Math.abs(walk[0] * rx + walk[1] * rz), T, tuning);
  // Under way, the capture point runs from the pivot the body falls about for what is left of the
  // swing; the pivot is chosen while no less than the horizon is left, and held after
  // (`StepTuning.horizon`, as `planAcross` chooses it).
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
  const ex = under?.flown ? xi + velocity.x * Math.max(under.remaining, 0) : px + (xi - px) * run - shx;
  const ez = under?.flown ? zi + velocity.z * Math.max(under.remaining, 0) : pz + (zi - pz) * run - shz;
  // Starting from a stand, the weight is shifted first and the foot lands where a steady walk puts it;
  // falling to start (`StepTuning.fallsToStart`), the shift brings the capture point to where, run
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
  const wanted: [number, number] = [tx, tz];
  // A step lands within the whole of the leg's reach: the step tuning's reserve is the steady walk's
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
    reserve,
    bends: true,
  });
  [tx, tz] = clearOfBearer(bearer, foot, b.x + wx, b.z + wz, tuning.clearance);
  const [lx, lz] = at(tx - b.x, tz - b.z);
  const capture: [number, number] = steady ? [ex, ez] : [tx + nx, tz + nz];
  const mean: readonly [number, number] = steady ? [(b.x + lx - centre.x) / T, (b.z + lz - centre.z) / T] : walk;
  const handover: [number, number] = [b.x + (capture[0] - b.x) / grow, b.z + (capture[1] - b.z) / grow];
  return {
    step: {
      foot: foot.name,
      to: [tx, tz],
      seconds: T,
      lift: liftAt(tuning, hypot(walk[0], walk[1])),
      shift: !steady,
      capture,
      wanted,
      ...(steady || !fallsToStart(ask, handover, grow) ? {} : { handover }),
      ...(stepwise ? { facing, carried: stepwise.carried ?? mean } : {}),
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
 * **A walk's steady step with a double support** (`StepTuning.transfer`): the foot that trails
 * lifts after both soles have borne the body for the transfer's time, and swings for the step tuning's.
 * Its landing and the capture point's reference are planned with the steps after it (Englsberger
 * et al. 2015, "Three-dimensional bipedal walking control based on Divergent Component of Motion",
 * IEEE T-RO): the footsteps go along the walk by its distance over a step's whole time and alternate
 * across by the width, each across the heading it lands facing: as the step under way does, or where the walk turns by its steps
 * (`BalanceTuning.stepwise`), turned on over the foot landed before it (`turnedToward`, `steppedToward`). The capture point comes
 * to rest over the last of `PREVIEW_STEPS` and is run back from there, on one sole about its middle, on both about a point going
 * from the trailing sole's middle to the leading one's. `capture` is where it is as the foot lands and `handover`
 * where it is as the foot lifts. The landing moves by what the body's measured capture point,
 * run as the balance will run it (`planAcross`: through the double support about the point of both
 * soles that brings it to the handover, then through the swing about the point of the bearing sole
 * that brings it to the reference, each within what the ankles hold; under way, about the swing's
 * pivot for its time left), misses the reference by, over the share of the landing the reference
 * moves with. A body on its plan moves nothing; a step planned as if it were, when it is not,
 * lands short of catching it, and the steps after cannot. `hip` and `hipPlan` are as `walkStep`'s.
 */
function transferStep(ask: WalkAsk): Planned<TransferSwing> {
  const { feet, centre, velocity, g, walk, heading, tuning, hip, hipPlan, bend, last, under, stepwise, reserve = 1 } = ask;
  const side: Side = under ? named(feet, under.foot).side : last === "left" ? "right" : "left";
  const foot = feet.find((f) => f.side === side)!;
  const bearer = feet.find((f) => f !== foot)!;
  const b = bearer.middle;
  const sign = side === "right" ? 1 : -1;
  const facing = landsFacing(bearer, ask);
  const rx = cos(facing);
  const rz = -sin(facing);
  const toes = foot.ends.front.middle;
  const launch = launchOf(foot, tuning, walk[0], walk[1], toes.x - foot.middle.x, toes.z - foot.middle.z);
  const times = stepTimes(foot, hypot(walk[0], walk[1]), tuning);
  const Tss = times.swing;
  const Tds = times.transfer;
  const T = Tss + Tds;
  const w = pendulumRate(g, centre.y - b.y);
  const W = stepWidth(foot, Math.abs(walk[0] * rx + walk[1] * rz), T, tuning);
  // How far to its own side each step after this one lands, across the heading it lands facing.
  const asides: [number, number][] = [];
  let faces = facing;
  let ax = W * rx;
  let az = W * rz;
  for (let k = 1; k < PREVIEW_STEPS; k++) {
    const own = k % 2 === 1 ? -sign : sign;
    const to = stepwise ? turnedToward(faces, (k % 2 === 1 ? foot : bearer).turns, heading, faces) : faces;
    const next = stepwise?.carried ? steppedToward(stepwise.legs, walk, faces, to) : to;
    if (next !== faces) {
      faces = next;
      const x = cos(faces);
      const z = -sin(faces);
      const width = stepWidth(foot, Math.abs(walk[0] * x + walk[1] * z), T, tuning);
      ax = width * x;
      az = width * z;
    }
    asides.push([own * ax, own * az]);
  }
  const E = exp(-w * Tss);
  const F = exp(-w * Tds);
  const G = (1 - F) / (w * Tds) - F;
  /** The capture point's reference as the foot lands at (x, z): at the end of the swing, on the bearing sole. */
  const reference = (x: number, z: number): [number, number] => {
    const fx = [x];
    const fz = [z];
    for (let k = 1; k < PREVIEW_STEPS; k++) {
      fx.push(fx[k - 1]! + walk[0] * T + asides[k - 1]![0]);
      fz.push(fz[k - 1]! + walk[1] * T + asides[k - 1]![1]);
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
  // support about its pivot, chosen as the balance chooses it, to bring it to the handover.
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
  // (`StepTuning.horizon`); the capture point runs from it for what is left.
  const [px, pz] = under && under.remaining < tuning.horizon ? [under.pivot.x, under.pivot.z]
    : pivotWithin([bearingOf(bearer)], xi, zi, (cx + shx - xi * run) / (1 - run), (cz + shz - zi * run) / (1 - run), 0);
  const ex = under?.flown ? xi + velocity.x * swing : px + (xi - px) * run - shx;
  const ez = under?.flown ? zi + velocity.z * swing : pz + (zi - pz) * run - shz;
  tx += (ex - cx) / (F + G);
  tz += (ez - cz) / (F + G);
  [tx, tz] = ownSide(foot, b, tx, tz, rx, rz, sign, tuning.clearance);
  const [cx0, cz0] = centreAtLanding(b, centre, velocity, w, qx, qz, under ? 0 : Tds, px, pz, swing);
  const wanted: [number, number] = [tx, tz];
  // A step lands within the whole of the leg's reach: the step tuning's reserve is the steady walk's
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
    reserve,
    bends: true,
  });
  [tx, tz] = clearOfBearer(bearer, foot, b.x + wx, b.z + wz, tuning.clearance);
  const capture = reference(tx, tz);
  const [lx, lz] = [cx0, cz0];
  const mean: readonly [number, number] = [(b.x + lx - centre.x) / T, (b.z + lz - centre.z) / T];
  return {
    step: {
      foot: foot.name,
      to: [tx, tz],
      seconds: Tss,
      lift: liftAt(tuning, hypot(walk[0], walk[1])),
      transfer: Tds,
      ...(launch === null || Tds <= 0 ? {} : { peak: launch.peak }),
      capture,
      wanted,
      handover: [b.x + E * (capture[0] - b.x), b.z + E * (capture[1] - b.z)],
      ...(stepwise ? { facing, carried: stepwise.carried ?? mean } : {}),
      lean: landingLeanOf(foot, tx - b.x, tz - b.z, lx, lz, rx, rz, sign, hipPlan),
    },
    within,
  };
}

/** Whether `swing` is a flying step's (`flyingStep`, `WalkSwing.flies`). */
export const fliesOn = (swing: SwingGoal): swing is WalkSwing & { readonly flies: number } => "flies" in swing && swing.flies !== undefined;

/** A flying step's (`flyingStep`) time in the air, s: about a runner's at 3 to 4 m/s. A numeric setting. */
export const FLIGHT_SECONDS = 0.1;

/**
 * A spring-mass stance's time, s, which a flying step's swing is also timed by, and how far short of its neutral point it
 * lands a m/s it should gain, and past it a m/s it should lose (`brake`, its stance braking too, `RUN_BRAKE`), s. Numeric
 * settings: the brake probed on the dash over its draws from 0 to 0.4 with its swing landing as the body comes down
 * (`swingFoot`), its stop under 0.15 m/s 0.48 s sooner at 0.2, 0.82 at 0.3 and 1.11 at 0.4, but at 0.3 and past, more trials
 * down; with its swing landing only from a take-off, its foot came down before the body and did not bear, and the body sank
 * between its legs. The stance probed on the dash from 0.14 to 0.25 s, 0.22 the least value (12 of 32 down where 0.25 had
 * 22): longer, the swing is still behind the body as its bearer takes off and lands short.
 */
export const RAIBERT = { stance: 0.22, gain: 0.05, brake: 0.2 };

/**
 * The drift across, m/s, toward a flying step's side past which it lands further out to catch it, at the same neutral point
 * as along (`RAIBERT.stance`): it had landed half its width out at every drift, 0.025 m further a m/s, and a second of drift
 * grew to 0.95 m/s and put him over his foot. Numeric setting, paired on the dash over five draws a trial: 0.08 m/s faster
 * at the stop's order and 3 m/s 0.11 s sooner, its feet crossing the line 0.6 fewer times a trial and landing outside it
 * 0.7 fewer, as many down, 4 in the run where 7. Caught from any drift toward its side, 18 of 160 down where 7; either way,
 * 16.
 */
export const RUN_SWAY = 0.3;

/** The gain, s, a flying step lands short of its neutral point by a m/s its pace `goes` past `v`, its speed (`RAIBERT`). */
export const raibertGain = (goes: number, v: number): number => goes < v ? RAIBERT.brake : RAIBERT.gain;

/**
 * The pace along the walk a flying step's stance goes for, m/s: from `v` toward `p`, the one asked, by at most its push
 * (`StepTuning.push`) over the step's `seconds`, or by the walk's own ramp (`StepTuning.accel`); slowing, within
 * `RUN_BRAKE.within` of the pace asked, at no less than `RUN_BRAKE.least` and by no more than `RUN_BRAKE.most` of its speed
 * past it.
 */
export function runGoes(tuning: StepTuning, p: number, v: number, seconds: number): number {
  const pushed = tuning.push === undefined ? tuning.accel : tuning.push * Math.abs(p - v);
  const floored = tuning.push !== undefined && p < v && v - p < RUN_BRAKE.within;
  const ramp = floored ? Math.max(pushed, RUN_BRAKE.least) : pushed;
  const most = floored ? v - RUN_BRAKE.most * (v - p) : p;
  return Math.min(Math.max(p, v - ramp * seconds, most), v + ramp * seconds);
}

/**
 * **A stride's flying step** (`StepTuning.push`), where no walk's step holds the pace `walk` asked
 * (`reachablePace`): the bearing leg carries the body as the pendulum about its sole's middle until
 * the body has passed what that leg reaches behind it, r, its hips at `hip`; then the body flies on
 * at the speed it left with, and the foot lands ahead of where the body is as it comes down, by `a`:
 * a spring-mass stance's neutral point (`RAIBERT`), short of it by the speed it should gain. Under way
 * (`under`), from the body as it is for the swing's time left, and flying (`Underway.flown`), at once.
 */
function flyingStep(ask: WalkAsk): Planned<WalkSwing> {
  const { feet, centre, velocity, g, walk, heading, tuning, hip, hipPlan, bend, last, under, reserve = 1 } = ask;
  const side: Side = under ? named(feet, under.foot).side : last ? otherSide(last) : startingSide(feet, walk, heading);
  const foot = feet.find((f) => f.side === side)!;
  const bearer = feet.find((f) => f !== foot)!;
  const b = bearer.middle;
  const sign = side === "right" ? 1 : -1;
  // A flying step is no walk's steady step: its turn is its hip's.
  const facing = landsFacing(bearer, { ...ask, stepwise: ask.stepwise && { ...ask.stepwise, carried: null } });
  const rx = cos(facing);
  const rz = -sin(facing);
  const p = hypot(walk[0], walk[1]);
  const ux = p > 0 ? walk[0] / p : sin(heading);
  const uz = p > 0 ? walk[1] / p : cos(heading);
  // At most the walk's swing at the pace (`stepTimes`), or under way the time it has left: within it, its bearer's stance
  // and then `FLIGHT_SECONDS`.
  const most = under ? Math.max(under.remaining, 0) : stepTimes(foot, p, tuning).swing;
  const w = pendulumRate(g, centre.y - b.y);
  // The bearing leg reaches behind to its toes, rolled off them: its length's reach within its hip's range (`reachAt`), the
  // trunk upright, and its sole's front half. Further, the hip stops the thigh and the trunk pitches over it.
  const toes = hypot(bearer.ends.front.middle.x - b.x, bearer.ends.front.middle.z - b.z);
  const r = reachAt(bearer.leg, bearer.leg.range.behind, false, hip - bearer.ankle, legLength(bearer, bend)) + toes;
  // The body about the bearing sole's middle after `t` s, and how far past it along the walk.
  const about = (t: number): [number, number, number, number] => {
    const ch = cosh(w * t);
    const sh = sinh(w * t);
    const dx = centre.x - b.x;
    const dz = centre.z - b.z;
    return [
      b.x + dx * ch + velocity.x / w * sh, b.z + dz * ch + velocity.z / w * sh,
      dx * w * sh + velocity.x * ch, dz * w * sh + velocity.z * ch,
    ];
  };
  const past = (t: number): number => {
    const [x, z] = about(t);
    return (x - b.x) * ux + (z - b.z) * uz;
  };
  // It leaves the ground as it passes the bearing leg's reach: at once if flying, else by bisection, to `LANDS_SOONER`.
  let leaves = most;
  if (under?.flown) leaves = 0;
  else if (past(most) > r) {
    let low = 0;
    let high = most;
    while (high - low > LANDS_SOONER) {
      const mid = (low + high) / 2;
      if (past(mid) > r) high = mid; else low = mid;
    }
    leaves = high;
  }
  // Its time: its bearer's stance and its flight. Under way, it lands on the time planned, its pace reached over the
  // whole of it: over what is left, the step it keeps goes to the capture point's whole lead, and it lands under the body.
  // Planned, a spring-mass stance (`RAIBERT`) bears for its own time and then flies, however short the walk's swing at the pace.
  const T = under?.seconds ?? Math.max(leaves, RAIBERT.stance) + FLIGHT_SECONDS;
  const swing = under ? most : T;
  const W = stepWidth(foot, Math.abs(walk[0] * rx + walk[1] * rz), T, tuning);
  const [ox, oz, vx, vz] = leaves === 0 ? [centre.x, centre.z, velocity.x, velocity.z] : about(leaves);
  const lx = ox + vx * (swing - leaves);
  const lz = oz + vz * (swing - leaves);
  // It lands as the walk places its steps about the capture point, for the pace the walk's own ramp (`StepTuning.accel`)
  // reaches toward the one asked over the step: ahead of the body by its capture point's lead less the step it keeps.
  // Only its stance bears on its sole, the step less its flight: the flight carries the body on as it goes. It lands for
  // the acceleration its stance is asked (`StepTuning.push`, `pushOf`), or the walk's own ramp (`StepTuning.accel`).
  const v = vx * ux + vz * uz;
  const goes = runGoes(tuning, p, v, T);
  // A spring-mass stance (Raibert 1986, "Legged Robots That Balance"): at its neutral point, the speed times half its stance,
  // short of it by what the speed should gain.
  const a = Math.min(Math.max(v * RAIBERT.stance / 2 - raibertGain(goes, v) * (goes - v), -0.5 * r), r);
  // Across, half its width out, and further by the neutral point of its drift toward that side past the run's sway.
  const drift = Math.max(sign * (vx * rx + vz * rz) - RUN_SWAY, 0) * sign * RAIBERT.stance / 2;
  let tx = lx + a * ux + (sign * W / 2 + drift) * rx;
  let tz = lz + a * uz + (sign * W / 2 + drift) * rz;
  [tx, tz] = ownSide(foot, b, tx, tz, rx, rz, sign, tuning.clearance);
  const wanted: [number, number] = [tx, tz];
  const [wx, wz, within] = reachableStep({
    foot, dx: tx - b.x, dz: tz - b.z, cx: lx - b.x, cz: lz - b.z, rx, rz, sign, tuning, hip, bend, reserve, bends: true, flies: true,
  });
  [tx, tz] = clearOfBearer(bearer, foot, b.x + wx, b.z + wz, tuning.clearance);
  // The plan falls about the bearing sole's middle: its capture point run there for the swing.
  const run = exp(w * swing);
  const capture: [number, number] = [b.x + (centre.x + velocity.x / w - b.x) * run, b.z + (centre.z + velocity.z / w - b.z) * run];
  return {
    step: {
      foot: foot.name,
      to: [tx, tz],
      seconds: swing,
      lift: liftAt(tuning, p),
      shift: false,
      flies: r,
      launch: g * (swing - leaves) / 2,
      flight: swing - leaves,
      capture,
      wanted,
      ...(ask.stepwise ? { facing } : {}),
      lean: landingLeanOf(foot, tx - b.x, tz - b.z, lx - b.x, lz - b.z, rx, rz, sign, hipPlan),
    },
    within,
  };
}

/**
 * **A walk's step on a quicker beat** (`BalanceTuning.quicker`), where none on its own has a landing
 * its leg reaches (`reachablePace`): `ask`'s step with no double support before it and its swing at
 * the hip's whole strength, over the step tuning's time or, failing that, the longest down to
 * `least` s that lands within reach (by bisection, to `LANDS_SOONER`): a quicker step lands nearer
 * where the capture point will be, as a catch's does, and the walk goes on from it. Null where none
 * does: a recovery's catches the body.
 */
function quickerStep(ask: WalkAsk, least: number): Planned<WalkSwing> | null {
  const at = (seconds: number): Planned<WalkSwing> =>
    turnedStep(walkStep, { ...ask, tuning: { ...ask.tuning, transfer: 0, effort: 1, seconds } });
  const own = at(ask.tuning.seconds);
  if (own.within) return own;
  if (least >= ask.tuning.seconds || !at(least).within) return null;
  let low = least;
  let high = ask.tuning.seconds;
  while (high - low > LANDS_SOONER) {
    const mid = (low + high) / 2;
    if (at(mid).within) low = mid; else high = mid;
  }
  return at(low);
}

/**
 * The pace balance on both feet plans its next step at, world (x, z), m/s: the walk's `pace`, if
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
    return turnedStep<WalkSwing | TransferSwing>(tuning.transfer && last ? transferStep : walkStep, planned).within;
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
 * The walk's pace toward `walk` (none: toward standing) at the step tuning's acceleration (`towardWalk`), and no faster
 * than the legs can step its way facing `heading` with their hips lowered by the step tuning's `crouch`
 * from `hip`, the goal's height over the soles (`fastestPace`): a pace asked past that is taken at
 * that, and the steps planned are steps the legs can take. The hips are lowered no further than the
 * steps at the pace need, or at the body's own speed where it goes faster, up to what the legs step
 * (`walkHeight`, into `PlanState.crouch`): a longer step lands further from a lower hip, a walk
 * crouches for its pace, not for the pace asked, and a walk slowing still takes the long steps its
 * speed needs, its hips not raised over legs that brake it.
 */
export function paceToward(
  s: StepPiece, walk: readonly [number, number] | null | undefined, heading: number, hip: number, dt: number,
): void {
  const { state } = s;
  const { pace } = state;
  const { stepTuning } = s.work;
  const bend = BALANCE_KNEE_BEND;
  const [px, pz] = towardWalk(s, pace, [walk?.[0] || 0, walk?.[1] || 0], heading, dt);
  pace[0] = px;
  pace[1] = pz;
  const p = hypot(pace[0], pace[1]);
  state.plan.crouch = 0;
  if (p > 0) {
    const ux = pace[0] / p;
    const uz = pace[1] / p;
    const low = hip - stepTuning.crouch;
    const v = state.reading.velocity;
    // A stride that pushes (`StepTuning.push`) goes past the walk's fastest by its push: its pace follows the body's own speed
    // there; a stride that flies (`StepTuning.flies`), only toward a pace asked at least that fast. Slowing, the walk's pace
    // held at the body's, no slower pace's step was within reach, and the walk carried the body on at its speed. The stride
    // run's stop braked so came 0.2 s sooner, but more trials went down.
    const along = v.x * ux + v.z * uz;
    const asked = walk ? walk[0] * ux + walk[1] * uz : 0;
    const fastest = Math.max(fastestPace(s.feet, ux, uz, heading, stepTuning, low, bend),
      stepTuning.push === undefined || stepTuning.flies === true && asked < along ? 0 : along);
    if (p > fastest) {
      pace[0] *= fastest / p;
      pace[1] *= fastest / p;
    }
    // Running (`StepState.running`), its stance does not crouch: its flying steps land ahead of the body's fall, not on a
    // walk's reach (`flyingStep`), and a leg bent for that reach gives less of the force each stance asks to bear the body.
    const speed = Math.max(Math.min(p, fastest), Math.min(fastest, Math.sqrt(v.x * v.x + v.z * v.z)));
    state.plan.crouch = state.step.running ? 0 : hip - walkHeight(s.feet, ux, uz, speed, heading, stepTuning, bend, low, hip);
  }
}

/**
 * The catch of a body pushed during a weight shift (`SwingGoal.shift`), its own step's or the
 * goal's, if it is pushed: the step it takes instead (`recoveryStep`), or null. A shift carries the
 * capture point toward the bearing sole, past what both soles hold if need be; one that has left
 * them and goes on away from that sole would not end, and the body falls with both feet down. A
 * walk of the balance's own goes on from the catch, the other foot next. A double support's shift
 * carries it out of both soles by its plan, not by a push; a step from a stand's shift carries it
 * toward its handover (`SwingGoal.handover`), and is pushed when it goes on away from that.
 */
export function catchStep(s: StepPiece, heading: number): SwingGoal | null {
  const { feet, state } = s;
  const { reading, step } = state;
  const { underway } = step;
  const { recovery } = s.tuning;
  if (underway.phase !== "shift" || underway.swing.transfer) return null;
  const { swing } = underway;
  const bearer = otherFoot(feet, swing.foot);
  const off = swing.handover ? fromHandover(s, reading.velocity, swing.handover) : outside(s, reading.velocity, [bearer]);
  const away = off > underway.off;
  underway.off = off;
  const assistMargin = assistReach(s);
  const hold = holding(s);
  const carried = carriedVelocity(s);
  if (!away || outside(s, carried, hold) <= recovery.margin + assistMargin) return null;
  const caught = recoveryStep(s, { recovery, holding: hold, under: null, facing: catchFacing(s, heading) });
  step.stride = step.striding ? named(feet, caught.foot).side : null;
  reading.recoveries += 1;
  return caught;
}

/**
 * A recovery step under way (`recovering`), re-aimed each control step from the body's
 * measured capture point (`recoveryStep`'s `under`), as a walk's step is (`ownStep`); the catch of
 * a weight shift (`catchStep`) among them, which runs to its landing before any step the goal asks.
 */
export function aimRecovery(s: StepPiece): void {
  const { feet, state } = s;
  const { reading, step } = state;
  const { underway } = step;
  const { recovery } = s.tuning;
  if (!recovery || underway.phase !== "swing" || !recovering(underway) || !underway.lifted) return;
  const under: Underway = {
    foot: underway.swing.foot,
    pivot: reading.place,
    remaining: underway.swing.seconds - underway.time,
    shift: step.shift.capture,
  };
  const { facing = reading.facing } = underway.swing;
  const aimed = recoveryStep(s, { recovery, holding: feet, under, facing: () => facing });
  underway.swing = { ...underway.swing, to: aimed.to };
}

/**
 * How far ahead of the body a pace that starts its walk (`BalanceTuning.starts`) still speeds up at its stride's own rate, m/s.
 * Told a new way each .3 to 1 s, 192 runs, he fell 11 times so, 17 at .3, and 25 at .5 or with no such bound; 14 at `follow` alone.
 */
const PACE_LEADS = 0.15;

/**
 * While a pace speeds up at its stride's own rate whichever way it is asked (`BalanceTuning.quickens`): how fast the body goes any
 * other way at the most, and how far the pace is ahead of it, m/s. With no such lead, 25 of 119 runs of random ways fell for 10 of 118.
 */
const QUICKENS = Object.freeze({ aside: 0.25, leads: 0.3 });

/**
 * The cosine of how far aside of the way asked a pace goes that loses at once what goes aside (`towardWalk`): past 60 degrees. A
 * numeric setting: past any at all, he lost his speed to each small change of his way.
 */
const SHARP = 0.5;

/** How much faster `pace` goes the way `x`, `z` than the body does, m/s. */
const leads = ({ state: { reading: { velocity: v } } }: StepPiece, pace: readonly [number, number], x: number, z: number): number =>
  (pace[0] - v.x) * x + (pace[1] - v.z) * z;

/** Whether `pace` may quicken toward `walk` (`QUICKENS`): it speeds up, and the body goes that way or none, and keeps up with it. */
function quickens(s: StepPiece, pace: readonly [number, number], walk: readonly [number, number]): boolean {
  const asked = hypot(walk[0], walk[1]);
  if (asked <= hypot(pace[0], pace[1]) || pace[0] * walk[0] + pace[1] * walk[1] < 0) return false;
  const x = walk[0] / asked;
  const z = walk[1] / asked;
  const { velocity: v } = s.state.reading;
  const along = Math.max(0, v.x * x + v.z * z);
  return hypot(v.x - along * x, v.z - along * z) < QUICKENS.aside && leads(s, pace, x, z) <= QUICKENS.leads;
}

/**
 * `pace` gone toward `walk` over `seconds` at the step tuning's acceleration. Following ahead
 * (`BalanceTuning.ahead`), that is a change that speeds the pace up forward along `heading`'s
 * facing, what it asks across the facing met within the time at `BalanceTuning.follow`: every
 * other change, a stop's among them, goes at `follow`, no faster. Backward at 1 m/s on the paces
 * cell he walked eased into it at `follow`, and fell in 4 of 8 trials thrown into it at the
 * stride's own. On the swerve, every change along the way the pace went taken at the stride's own
 * fell in 44 of 128 trials; in his bouts, a stop braked at it took his falls with a stop asked in
 * the second before from 0.092 to 0.128 a bout. A change more along the facing than across it,
 * taken at the stride's own, started him 0.17 s sooner in his bouts and walked him into the first
 * blow: he landed it 0.087 ± 0.015 a bout less often, and scored 0.060 ± 0.020 lower. A stride that flies (`StepTuning.flies`)
 * goes at its own, its run's stop handed to its walk at 1.5 to 2 m/s: held to `follow`, it stood 0.45 s later.
 * Starting the way it is asked (`BalanceTuning.starts`), it speeds up so only while the body keeps up with it (`PACE_LEADS`).
 * Quickening (`BalanceTuning.quickens`), it does so whichever way it is asked, by `quickens` alone.
 * Swerving (`BalanceTuning.swerves`), a pace that goes against the way asked starts again from a stand; its turn going on through its
 * steps (`BalanceTuning.wheels`), one further aside of it than `SHARP` keeps only what goes along it.
 */
function towardWalk(
  s: StepPiece, went: readonly [number, number], walk: readonly [number, number], heading: number, seconds: number,
): [number, number] {
  const { accel } = s.work.stepTuning;
  const onWay = went[0] * walk[0] + went[1] * walk[1];
  const asked = hypot(walk[0], walk[1]);
  const least = s.tuning.wheels ? SHARP * asked * hypot(went[0], went[1]) : 0;
  const turns = s.tuning.swerves && s.work.stepTuning.flies !== true && onWay < least;
  const kept = turns ? Math.max(0, onWay) / (asked * asked) : 0;
  const pace = turns ? [walk[0] * kept, walk[1] * kept] as const : went;
  const dx = walk[0] - pace[0];
  const dz = walk[1] - pace[1];
  let rate = accel;
  if ((s.tuning.ahead || s.tuning.starts) && s.work.stepTuning.flies !== true) {
    const fx = sin(heading);
    const fz = cos(heading);
    const along = dx * fx + dz * fz;
    const follow = Math.min(accel, s.tuning.follow);
    const ahead = s.tuning.ahead && hypot(dx - along * fx, dz - along * fz) <= follow * seconds && along > 0
      && pace[0] * fx + pace[1] * fz >= 0 && (!s.tuning.starts || leads(s, pace, fx, fz) <= PACE_LEADS);
    if (!(s.tuning.quickens ? quickens(s, pace, walk) : ahead)) rate = follow;
  }
  const by = rate * seconds;
  const d = hypot(dx, dz);
  const k = d > by ? by / d : 1;
  return [pace[0] + dx * k, pace[1] + dz * k];
}

/**
 * When a weight shift is held (`heldOff`): its plan and the body both slower than `speed`, m/s, the plan at least `ahead` of
 * the body, m. Numeric settings: held by a wall the plan rests .067 to .070 m ahead; a shift just begun has both at rest together.
 */
const HELD_OFF = { speed: 0.02, ahead: 0.04 };

/**
 * Whether something beside the body holds the weight shift `underway` short of the bearing sole, which the lift waits for
 * (`shiftWeight`): the plan has gone ahead and come to rest, and the body rests behind it. A wall beside a foot stood nearer to
 * it than the hips can come holds it so, and the shift would not end. A shift that ends on its time is not held.
 */
function heldOff({ state: { plan, reading } }: StepPiece, { swing, off }: Shifting): boolean {
  const { at, velocity } = plan;
  const { centre } = reading;
  return !swing.transfer && !swing.handover && off > 0
    && hypot(velocity.x, velocity.z) < HELD_OFF.speed && hypot(reading.velocity.x, reading.velocity.z) < HELD_OFF.speed
    && hypot(at.x - centre.x, at.z - centre.z) > HELD_OFF.ahead;
}

/**
 * **What `ownStep` is asked**: the `heading` the balance is to face and the one it goes by now (`facing`, `headingOf`), its
 * hips' height `hip` over the soles by the goal's, whether the walk is `halted` (`BalanceGoal.halt`) and the `walk` asked
 * (`BalanceGoal.walk`).
 */
interface OwnStepAsk {
  readonly heading: number;
  readonly facing: number;
  readonly hip: number;
  readonly halted: boolean;
  readonly walk: BalanceGoal["walk"];
}

/**
 * The step balance on both feet takes of itself (`BalanceReading.own`), facing `heading`, its hips `hip`
 * over the soles by the goal's height, less the walk's crouch (`paceToward`). Standing, it steps to
 * walk, each foot in turn, or to catch the body where no walk's step holds it (`reachablePace`);
 * to settle a walk's end at its own balance; or, walking nowhere, once its capture point has left
 * what both its soles hold, to catch it: a foot the body's own motion lifts, a strike's, with the
 * capture point within, is pressed back down where it stood (`holdBalance`), not stepped. A catch is
 * planned with the hips lowered by the step tuning's crouch, as a walk's longest steps are (`paceToward`):
 * a step that catches a body crouches for its reach. A walk's or a recovery's step under way is
 * re-aimed each step. Each step runs to its landing unless the goal asks for one of its own. A
 * walk's step not yet lifted is not taken where the walk asked has turned from the one it was
 * planned at, none of it along that one: it is planned again, so a step from a stand is not fallen
 * into for a walk asked one instant. One that turns the body on toward the heading is taken: put off, it was the other foot's
 * each time, and he stood. Nor is one whose weight shift something beside the body stops (`heldOff`):
 * the walk's next is the other foot's. A walk's step is taken as its foot lifts, so one put off before that leaves the turn as
 * it was: taken as it was planned, the next was the foot's just landed, and lifted from beside a wide stride it dropped him. Only
 * one from a stand is put off for a walk turned round, and it is its foot's still, the weight already shifted off it. `halted`
 * (`BalanceGoal.halt`), a walk's step not yet lifted is not taken, and no step settles the walk's end: it steps only to catch the
 * body. Returns the step to take, or null: none, or one a goal asked under way, which a goal that asks none drops.
 */
export function ownStep(s: StepPiece, { heading, facing, hip, halted, walk }: OwnStepAsk): Taken | null {
  const { feet, rest, state } = s;
  const { reading, pace, step } = state;
  const { stepTuning } = s.work;
  const { recovery } = s.tuning;
  const bend = BALANCE_KNEE_BEND;
  const hips = hip - state.plan.crouch;
  reading.unheld = recovery ? outside(s, carriedVelocity(s), holding(s)) - recovery.margin - assistReach(s) : null;
  const was = step.underway;
  // A step that turns the body toward `heading` is taken all the same: the walk it is planned at comes round as the body does.
  const turning = was.phase === "shift" && was.swing.facing !== undefined && was.swing.facing !== heading;
  // Under way, a walk's pace comes round over its steps: planned again, this one would go the same way.
  const goesOn = step.stride !== null;
  const turned = !turning && !goesOn && !!walk && !!step.striding && walk[0] * step.striding[0] + walk[1] * step.striding[1] <= 0;
  const held = was.phase === "shift" && heldOff(s, was);
  if (was.phase === "shift" && was.whose !== "asked" && !recovering(was) && (halted || turned || held)) {
    if (held && step.striding) step.stride = named(feet, was.swing.foot).side;
    step.underway = { phase: "stand", whose: was.whose, swing: was.swing };
  }
  const begun = was.phase === "shift" && was.whose === "walk" ? named(feet, was.swing.foot).side : null;
  // The height the plan holds the hips at: its own less the centre of mass's rise over them, or the goal's before it has one.
  const hipPlan = state.plan.on ? state.plan.at.y - s.rise : hip;
  // What every walk's step here is planned from but its walk, its planned hip height and its last and under way.
  const asked = {
    feet,
    centre: reading.centre,
    velocity: reading.velocity,
    g: gravityOf(s),
    heading,
    tuning: stepTuning,
    hip: hips,
    bend,
    start: walk ?? [pace[0], pace[1]] as const,
    begun,
    stepwise: s.tuning.stepwise ? { from: turnedLast(s, heading), carried: null, legs: legsOf(s) } : null,
  };
  const underway = step.underway;
  if (underway.phase === "stand") {
    let planned: Taken | null = null;
    const going = pace[0] !== 0 || pace[1] !== 0;
    const assistMargin = assistReach(s);
    const hold = holding(s);
    const carried = carriedVelocity(s);
    if (going || (step.stride && recovery && outside(s, carried, hold) > recovery.margin + assistMargin)) {
      // Walking, or stopping a walk still under way: its steps keep their alternation, each at the
      // pace the leg can take it (`reachablePace`), which the walk's pace goes on from.
      // A walk's first step, no stride before it, is planned at the pace the walk will have as it
      // lands, the step tuning's acceleration over its swing, whether or not it falls to start
      // (`StepTuning.fallsToStart`): planned at its first instant's, it lands where it stood. The
      // walk's pace still goes toward the one asked at that acceleration, the step planned ahead of it.
      const fromStand = walk !== null && walk !== undefined && !step.stride;
      const lead = fromStand ? towardWalk(s, pace, walk, facing, stepTuning.seconds) : pace;
      const reach = reachablePace({ ...asked, last: step.stride }, lead);
      // A stride that flies (`StepTuning.flies`) runs (`StepState.running`), each step a flying one (`flyingStep`), from its
      // second step while a pace past what the walk's steps can take is asked, as a runner drives from the start, and while the
      // body goes past it by `RUN_BRAKE.past`, whatever pace is asked: slowing, its flying steps brake it to there.
      const v = reading.velocity;
      const wanted = walk ? hypot(walk[0], walk[1]) : 0;
      const speed = hypot(v.x, v.z);
      const [wx, wz] = wanted > 0 ? [walk![0] / wanted, walk![1] / wanted] : speed > 0 ? [v.x / speed, v.z / speed] : [0, 0];
      const along = v.x * wx + v.z * wz;
      const top = wx === 0 && wz === 0 ? Infinity : fastestPace(feet, wx, wz, facing, stepTuning, hips, bend);
      step.running = stepTuning.flies === true && stepTuning.push !== undefined && !fromStand && step.stride !== null
        && (along > top + RUN_BRAKE.past || wanted > top);
      const flies = step.running;
      if (reach && !fromStand && !flies) {
        pace[0] = reach[0];
        pace[1] = reach[1];
      }
      step.striding = flies ? [walk?.[0] ?? 0, walk?.[1] ?? 0] : reach ? [reach[0], reach[1]] : [pace[0], pace[1]];
      reading.reached = reach !== null;
      // A step whose landing on the walk's beat is past the steady walk's share of the leg's reach
      // (`StepTuning.reserve`) is at its edge: cut under way, it lands short and the body runs on.
      const onBeat = (r: number): boolean => {
        const at: WalkAsk = { ...asked, walk: step.striding!, hipPlan, last: step.stride, under: null, reserve: r };
        return turnedStep<WalkSwing | TransferSwing>(stepTuning.transfer && step.stride ? transferStep : walkStep, at).within;
      };
      const edge = !flies && s.tuning.quicker && reach !== null && step.stride !== null && !onBeat(stepTuning.reserve);
      const quick = (reach && !edge) || flies || !s.tuning.quicker || !step.stride ? null
        : quickerStep({ ...asked, walk: [pace[0], pace[1]], hipPlan, last: step.stride, under: null }, s.tuning.least);
      const thrown = !flies && !!walk && !!recovery
        && outside(s, pastWalk(s, carried, walk), hold) - recovery.margin - assistMargin > s.tuning.thrown;
      const caught = (going || flies) && !thrown && (reach || quick || flies || !unheld(s, hold, recovery.margin + assistMargin))
        ? null
        : recoveryStep(s, {
          recovery,
          holding: thrown ? standing(s) : going || flies ? hold : feet.filter((f) => f.side === step.stride),
          under: null,
          facing: catchFacing(s, heading),
        });
      if (caught) {
        // No pace between the walk's and the body's own has a step the legs reach, or the walk's pace is spent and the
        // body still goes (a stop's last steps, a walk's landing on the capture point and needing one more): no walk's
        // step holds the body, and a recovery's catches it, by its reach past the capture point, which the walk goes on from.
        // A stop's is the stride's turn, the foot the stride last stepped with bearing: stepping the front foot out again,
        // as a push sideways is caught, it landed astride and wandered.
        planned = { whose: "recovery", swing: caught };
        reading.recoveries += 1;
      } else {
        const ask: WalkAsk = { ...asked, walk: step.striding, hipPlan, last: step.stride, under: null };
        step.quick = quick !== null;
        planned = { whose: "walk", swing: quick?.step ?? (flies ? flyingStep({ ...ask, velocity: carriedVelocity(s) })
          : turnedStep<WalkSwing | TransferSwing>(stepTuning.transfer && step.stride ? transferStep : walkStep, ask)).step };
        reading.strides += 1;
      }
    } else if (!halted && step.stride && !stepTuning.standsAsLanded && across(feet, heading) < rest) {
      // A walk has ended on the step tuning's width, narrower than the body's own balance: one step
      // puts the feet back at the width it was built standing at.
      step.striding = null;
      step.running = false;
      planned = { whose: "settle", swing: settleStep(feet, step.stride, heading, rest, stepTuning) };
    } else if (outside(s, carried, feet) > recovery.margin + assistMargin) {
      step.striding = null;
      step.running = false;
      const facesAs = catchFacing(s, heading);
      planned = { whose: "recovery", swing: recoveryStep(s, { recovery, holding: hold, under: null, facing: facesAs }) };
      reading.recoveries += 1;
    }
    const shifts = planned !== null && planned.swing.shift !== false;
    step.stride = !step.striding || !planned ? null : shifts ? step.stride : named(feet, planned.swing.foot).side;
    return planned;
  }
  if (underway.whose === "asked") return null;
  if (recovering(underway)) aimRecovery(s);
  else if (underway.phase === "swing" && underway.swing.capture !== undefined && step.striding && underway.lifted) {
    // A walk's step under way lands where the body's capture point, measured, says it must: the
    // body lags its plan, and a landing fixed at lift carries the lag into the next step.
    const own = underway.swing;
    // (`step.striding` is the pace the step was planned at; swerving (`BalanceTuning.swerves`), the walk's now, so that a foot in
    // the air as another way is asked lands for that one, not where it speeds the body up the old way.)
    if (s.tuning.swerves && !step.running) step.striding = [pace[0], pace[1]];
    const striding = step.striding;
    // The plan's capture point as the foot lands moved by where its last landings landed past it (`StepState.landed`).
    const along = step.quick ? step.landed.quick : step.landed.beat;
    const speed = hypot(striding[0], striding[1]);
    const ux = speed > 0 ? striding[0] / speed : 0;
    const uz = speed > 0 ? striding[1] / speed : 0;
    const under: Underway = {
      foot: own.foot,
      pivot: reading.place,
      remaining: own.seconds - underway.time,
      shift: [step.shift.capture[0] - along * ux, step.shift.capture[1] - along * uz],
      flown: underway.flown,
      seconds: own.seconds,
    };
    const aimAt = (remaining: number): Planned<WalkSwing | TransferSwing> => {
      const ask: WalkAsk = { ...asked, walk: striding, hipPlan, last: null, under: { ...under, remaining },
        stepwise: asked.stepwise && { ...asked.stepwise, from: own.facing ?? asked.stepwise.from, carried: own.carried ?? null } };
      if (fliesOn(own)) return flyingStep({ ...ask, velocity: carriedVelocity(s) });
      return own.transfer !== undefined && own.transfer ? transferStep(ask) : walkStep(ask);
    };
    // Where balance says so (`BalanceTuning.sooner`), a landing its leg does not reach by the step's
    // time lands sooner, as a catch's does (`recoveryStep`): the capture point runs less far the
    // sooner the foot is down. At the longest time left it reaches it by, to `LANDS_SOONER`, the
    // swing whole no shorter than balance's least (`BalanceTuning.least`); where none is, at the
    // soonest.
    let remaining = under.remaining;
    let aimed = aimAt(remaining);
    const soonest = Math.max(s.tuning.least - underway.time, LANDS_SOONER);
    // A flying step (`flyingStep`) lands on its time: its body is carried on past its sole, not caught.
    const flying = fliesOn(own);
    if (s.tuning.sooner && !flying && !aimed.within && remaining > soonest) {
      const first = aimAt(soonest);
      if (!first.within) [remaining, aimed] = [soonest, first];
      else {
        let low = soonest;
        let high = remaining;
        while (high - low > LANDS_SOONER) {
          const mid = (low + high) / 2;
          if (aimAt(mid).within) low = mid; else high = mid;
        }
        [remaining, aimed] = [low, aimAt(low)];
      }
    }
    const { to, capture, wanted, lean, facing: turned } = aimed.step;
    // A flying step flown lands its flight after it took off (`flyingStep`), if sooner than planned: taken off early, its
    // foot would come down after the body has fallen past the leg's length.
    const planned = remaining === under.remaining ? own.seconds : underway.time + remaining;
    const seconds = flying && underway.flown ? Math.min(planned, underway.time + FLIGHT_SECONDS) : planned;
    const launch = "launch" in aimed.step && aimed.step.launch !== undefined
      ? { launch: aimed.step.launch, flight: aimed.step.flight } : {};
    const turns = turned === undefined ? {} : { facing: turned };
    underway.swing = own.transfer !== undefined && own.transfer
      ? { ...own, to, capture, wanted, lean, seconds, ...turns }
      : { ...own, to, wanted, lean, seconds, ...launch, ...turns };
  }
  return { whose: underway.whose, swing: underway.swing };
}

/** Whether the walk stops at once: `goal` asks so (`BalanceGoal.halt`), or to stand, of a balance that stops so (`BalanceTuning.halts`). */
function haltsAt(s: StepPiece, goal: BalanceGoal | null): boolean {
  return goal !== null && (goal.halt === true || s.tuning.halts && !(goal.walk && (goal.walk[0] || goal.walk[1])));
}

/**
 * **The step piece, this command**: each foot's time off the ground, the walk's pace toward the
 * goal's (`paceToward`) and the step under way (`chooseStep`).
 */
export function takeStep(s: StepPiece, goal: BalanceGoal | null, dt: number): StepUnderway {
  const { feet } = s;
  const { reading } = s.state;
  for (const foot of feet) foot.memory.lifted = reading.ends[foot.name]!.touching ? 0 : foot.memory.lifted + dt;
  // Halted, the pace is nought within the step, whatever walk is asked, as if the step tuning's acceleration had no bound.
  const halted = haltsAt(s, goal);
  const ownWalk = stepsOfItself(s, goal) && !halted ? goal!.walk : null;
  paceToward(s, ownWalk, goal ? headingOf(s, goal) : 0, s.work.height - s.rise, halted ? Infinity : dt);
  return chooseStep(s, goal);
}

/** The most a walk's landings move the plan of a step under way, m (`StepState.landed`). */
const LANDED_MOST = 0.05;

/**
 * **A step has landed**: how far a walk's capture point landed past where its plan had it
 * (`SwingGoal.capture`), along the walk, joins the running mean of its beat's over
 * `BalanceTuning.landings` landings, at most `LANDED_MOST` either way (`StepState.landed`); a step
 * not a walk's (a settle's, a catch's) or one with no walk lets both go.
 */
export function landStep(s: StepPiece, landed: StepUnderway): void {
  const { step, reading } = s.state;
  const { swing } = landed;
  if (landed.whose !== "walk" || !swing || swing.capture === undefined || !step.striding) {
    step.landed.quick = 0;
    step.landed.beat = 0;
    return;
  }
  const n = s.tuning.landings;
  const speed = hypot(step.striding[0], step.striding[1]);
  if (!n || speed === 0) return;
  const ux = step.striding[0] / speed;
  const uz = step.striding[1] / speed;
  const w = pendulumRate(gravityOf(s), reading.centre.y - otherFoot(s.feet, swing.foot).middle.y);
  const dx = reading.centre.x + reading.velocity.x / w - swing.capture[0];
  const dz = reading.centre.z + reading.velocity.z / w - swing.capture[1];
  const mean = step.quick ? "quick" : "beat";
  step.landed[mean] = Math.max(-LANDED_MOST, Math.min(LANDED_MOST, step.landed[mean] + (dx * ux + dz * uz) / n));
}

/** A posed goal's step (`PosedGoal`): none, and no walk. */
export function standStill(s: StepPiece): void {
  const { step, pace } = s.state;
  step.underway = { phase: "stand", whose: null, swing: null };
  step.stride = null;
  step.striding = null;
  step.running = false;
  pace.fill(0);
}

/** The heading the step under way turns the body to (`SwingGoal.facing`); undefined with none under way, or one that turns it to none. */
const turningTo = ({ underway }: StepPiece["state"]["step"]): number | undefined =>
  underway.phase === "stand" ? undefined : underway.swing.facing;

/**
 * How far the turn toward `heading`, the one asked, goes on past the step under way, rad, where it goes on through its steps
 * (`BalanceTuning.wheels`); null with no step turning the body, or running (`StepState.running`).
 */
export function turnsOn({ tuning, state: { step } }: StepPiece, heading: number): number | null {
  const to = turningTo(step);
  return !tuning.wheels || step.running || to === undefined ? null : wrap(heading - to);
}

/** How far a step turns the pelvis on at the most (`turnsAt`), rad: about a man's hips' turn over one step. A numeric setting. */
const TURN_ON = 0.6;

/** How fast the pelvis turns on past the step under way for a turn going on by `on` (`turnsOn`), rad/s: up to `TURN_ON` in its time. */
export function turnsAt({ state: { step: { underway } } }: StepPiece, on: number | null): number {
  if (!on || underway.phase === "stand") return 0;
  return Math.max(-TURN_ON, Math.min(TURN_ON, on)) / (underway.swing.seconds + (underway.swing.transfer ?? 0));
}

/**
 * The heading the body goes by now: `goal`'s, or where a walk turns by its steps (`BalanceTuning.stepwise`), the one its step under
 * way turns it to, and with none, the one it was last turned to.
 */
export function headingOf(s: StepPiece, goal: BalanceGoal): number {
  if (!s.tuning.stepwise) return goal.heading;
  return turningTo(s.state.step) ?? (goal.walk ? turnedLast(s, goal.heading) : goal.heading);
}

/**
 * The way the pelvis faces, toward `heading`: a recovery is aimed facing the way the pelvis faces as
 * it begins (`recoveryStep`), or the heading where its step tuning holds it (`StepTuning.holdsHeading`),
 * and the pelvis holds that facing until a walk's step follows: a pelvis that turns on toward the
 * heading under a catch turns the landing it chose out from under the body, and the feet cross. A step that turns the body
 * (`SwingGoal.facing`), a catch among them, has the pelvis at its own heading once its foot has lifted, and until then the nearest to
 * it that both hips allow over their planted feet: past that, the foot that trails would turn on its sole.
 */
export function facingOf(s: StepPiece, heading: number): number {
  const { step, reading } = s.state;
  const { underway } = step;
  if (turningTo(step) !== undefined) {
    step.facing = null;
    return underway.phase === "swing" && underway.lifted ? heading : plantedHeading(s.feet, heading);
  }
  if (recovering(step.underway)) step.facing ??= s.work.stepTuning.holdsHeading ? heading : reading.facing;
  else step.facing = null;
  return step.facing ?? heading;
}

/**
 * The weight shift before a step ends, and the foot lifts, once the body's capture point (Pratt et
 * al. 2006, "Capture point: a step toward humanoid push recovery", Humanoids) is over the bearing
 * sole: from there the body falls toward that foot, not away from it. A walk's double support ends
 * on its time once the bearing sole is on the ground: a step whose landing was given up in the air
 * (`LATE_MOST`) has the foot it lands on pressed down first, and a foot that lifted with none under
 * the body would drop the body's weight onto that sole at once.
 */
export function shiftWeight(s: StepPiece, underway: StepUnderway, height: number, dt: number): void {
  const { reading, step } = s.state;
  if (underway.phase !== "shift") return;
  const { swing } = underway;
  const bearer = otherFoot(s.feet, swing.foot);
  // The foot lifts at its swing's first command (`swingFoot`).
  const lift = (): void => {
    if (step.striding && underway.whose !== "asked") step.stride = named(s.feet, swing.foot).side;
    step.underway = { phase: "swing", whose: underway.whose, swing, pivoted: underway.pivoted, lifted: false, time: 0, met: false,
      flown: false, bore: false, launched: false, flew: 0, aim: null };
  };
  if (swing.transfer) {
    underway.held += dt;
    if (underway.held >= swing.transfer && reading.ends[bearer.name]!.touching) lift();
  } else {
    const c = reading.centre;
    const vel = reading.velocity;
    const g = gravityOf(s);
    const w = pendulumRate(g, height);
    const cx = c.x + vel.x / w;
    const cz = c.z + vel.z / w;
    if (swing.handover) {
      // A step from a stand falling to start lifts once its capture point reaches the handover, past the line through
      // it across the way there from the soles' middle, or once the swing's time has gone.
      underway.held += dt;
      const other = s.feet.find((f) => f !== bearer)!;
      const mx = (other.middle.x + bearer.middle.x) / 2;
      const mz = (other.middle.z + bearer.middle.z) / 2;
      const [tx, tz] = swing.handover;
      const dx = tx - mx;
      const dz = tz - mz;
      if ((cx - tx) * dx + (cz - tz) * dz >= 0 || underway.held >= swing.seconds) lift();
    } else {
      const [hx, hz] = withinSupport([bearingOf(bearer)], cx, cz, 0);
      if (hx === cx && hz === cz) lift();
    }
  }
}

/**
 * Whether the body has left what the sole bearing `swing` holds with the one it swings, landed where it is asked
 * (`RecoveryTuning.asked`, `braces`): its capture point at `velocity` is past that by the margin a recovery steps at.
 */
function pastLanding(s: StepPiece, { foot, to }: SwingGoal, recovery: RecoveryTuning, velocity: Vector3): boolean {
  const swung = named(s.feet, foot);
  const way = new Vector3(to[0] - swung.middle.x, 0, to[1] - swung.middle.z);
  const landed = { corners: bearingOf(swung).corners.map((corner) => corner.add(way)) };
  return offSoles(s, velocity, [bearingOf(otherFoot(s.feet, foot)), landed]) > recovery.margin + assistReach(s);
}

/**
 * A walk's step in the air, or the one that ends a walk, that the body has gone past (`pastLanding`), its speed taken past the
 * `walk` asked, made a recovery's, its foot down within `RecoveryTuning.braces`. A flying step comes down on its own time.
 */
function braceStep(s: StepPiece, walk: readonly [number, number] | null): void {
  const { step, reading } = s.state;
  const { underway } = step;
  const { recovery, least } = s.tuning;
  if (!recovery?.braces || underway.phase !== "swing" || !underway.lifted || step.running) return;
  if (underway.whose !== "walk" && underway.whose !== "settle") return;
  const velocity = carriedVelocity(s);
  if (!pastLanding(s, underway.swing, recovery, walk ? pastWalk(s, velocity, walk) : velocity)) return;
  underway.whose = "recovery";
  reading.recoveries += 1;
  const seconds = Math.min(underway.swing.seconds, Math.max(least, underway.time + recovery.braces));
  underway.swing = { ...underway.swing, seconds };
}

/** Whether `goal` leaves the balance `s` to step of itself: it stands on all its feet and asks for no step. */
function stepsOfItself(s: StepPiece, goal: BalanceGoal | null): goal is BalanceGoal {
  return !!goal && s.feet.every((foot) => goal.feet.includes(foot.name)) && !goal.swing;
}

/**
 * The step this command takes: a catch of a push under way (`catchStep`), or the goal's, or the
 * balance's own (`ownStep`), or none. A swing unlike the last starts a step, at its weight shift or,
 * asked to, at its swing; one like it goes on, or stays taken. One asked that the body has gone past (`pastLanding`) is a catch
 * from there, and a walk's a recovery's (`braceStep`). A swing asked of the foot the body stands on, the other in the
 * air of the balance's own step, waits for that one to land, and is taken as it does.
 */
function chooseStep(s: StepPiece, goal: BalanceGoal | null): StepUnderway {
  const { step } = s.state;
  const underway = step.underway;
  const { recovery } = s.tuning;
  if (recovery?.asked && underway.phase === "swing" && underway.whose === "asked" && underway.lifted
    && pastLanding(s, underway.swing, recovery, carriedVelocity(s))) underway.whose = "catch";
  if (goal) braceStep(s, goal.walk ?? null);
  const catching = underway.phase !== "stand" && underway.whose === "catch";
  const caught = goal && !catching ? catchStep(s, goal.heading) : null;
  const asked = goal?.swing ?? null;
  const waits = asked !== null && underway.phase === "swing" && underway.lifted && underway.whose !== "asked"
    && underway.swing.foot !== asked.foot;
  // Whose a stand is where no step is taken: a recovery's facing is held until a walk's step follows.
  let stands: Whose | null = null;
  let taken: Taken | null;
  if (goal && underway.phase !== "stand" && underway.whose === "catch") {
    // A catch runs to its landing, re-aimed on the way.
    aimRecovery(s);
    taken = { whose: underway.whose, swing: underway.swing };
  } else if (caught) taken = { whose: "catch", swing: caught };
  else if (goal && (stepsOfItself(s, goal) || waits)) {
    const facing = headingOf(s, goal);
    taken = ownStep(s, { heading: goal.heading, facing, hip: s.work.height - s.rise, halted: haltsAt(s, goal), walk: goal.walk });
    stands = step.underway.whose;
  } else {
    // A requested step uses its goal's heading, independent of the last catch's facing.
    taken = asked ? { whose: "asked", swing: asked } : null;
    step.stride = null;
    step.striding = null;
    step.running = false;
  }
  const now = step.underway;
  // A flying step's foot already in the air goes on along the swing it began as it took off (`StepState.aloft`).
  const aloft = step.aloft;
  step.aloft = aloft && now.phase === "swing" && now.swing.foot !== aloft.swing.foot && step.running ? aloft : null;
  if (!taken) step.underway = { phase: "stand", whose: stands, swing: null };
  else if (!sameSwing(taken.swing, now.swing)) {
    const on = aloft !== null && aloft.swing.foot === taken.swing.foot && taken.swing.shift === false && step.running;
    const swing = on ? { ...taken.swing, aloft: aloft.time } : taken.swing;
    step.underway = taken.swing.shift === false
      ? { phase: "swing", whose: taken.whose, swing, pivoted: false, lifted: on, time: 0, met: false, flown: false,
        bore: false, launched: false, flew: 0, aim: null }
      : { phase: "shift", whose: taken.whose, swing: taken.swing, pivoted: false, held: 0, off: Infinity };
  } else now.whose = taken.whose;
  return step.underway;
}

/**
 * The feet of the balance `s` that bear the body: the goal's, but for a foot that is swinging, and
 * none in flight (`Swinging.flown`); a foot to swing that has not yet lifted bears with them all,
 * since it shifts the weight off itself (`SwingGoal.shift`). A swing of a foot the goal bears on is the
 * balance's own, a catch (`catchStep`), and the other foot bears it, named by the goal or not.
 */
export function bearerOf(s: StepPiece, goal: BalanceGoal | null, underway: StepUnderway): readonly BearingEnd[] {
  if (!goal) return [];
  if (underway.phase === "swing") {
    const { foot } = underway.swing;
    return underway.flown ? [] : (goal.feet.includes(foot) ? s.names : goal.feet).filter((end) => end !== foot);
  }
  const { swing } = underway;
  return swing && !goal.feet.includes(swing.foot) ? s.names : goal.feet;
}

/** Whether two swings are the same step. */
function sameSwing(a: SwingGoal, b: SwingGoal | null): boolean {
  return b !== null && a.foot === b.foot && a.to[0] === b.to[0] && a.to[1] === b.to[1] && a.seconds === b.seconds
    && a.lift === b.lift && (a.shift ?? true) === (b.shift ?? true);
}
