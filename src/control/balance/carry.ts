/**
 * **Carry**, the fourth of balance's four pieces: the reading, the step under way and the goal made
 * into the centre of mass's plan, the trunk's aims and the bearing legs' holds, which the
 * whole-body solve gives by torque.
 */
import type { BalanceGoal, PosedGoal } from "./goal.ts";
import { Quaternion, Vector3 } from "../../core/math/vector.ts";
import type { MuscleReading } from "../../core/bodies/muscle/driver.ts";
import type { Limb } from "../bearing.ts";
import { rotationAtToRef } from "../kinematics.ts";
import { SOLE_MARGIN, BALANCE_ANKLE_SPARE, BALANCE_KNEE_BEND, RUN_BRAKE, RUN_SPRING, STAND_HELD } from "./tuning.ts";
import { fliesOn, LEAST_HEIGHT, named, otherFoot } from "./step.ts";
import { gravityOf, type BalanceBody, type BalanceState, type BalanceWork, type PlanState, type StepUnderway } from "./state.ts";
import {
  type FootState, type SoleEnd,
  bearingEdge, bearingEnd, bearingOf, bearingSole, clearAcross, clearAlong, endPast, landingHeight,
  legLength, outwardOf, pivotWithin, pressureRegions, readSupport, rolledRows, soleFlatTurn, soleHeight, soleMiddleToRef, withinSupport,
} from "../support.ts";
import { motionAtToRef, pointOfToRef, turnOfToRef } from "../../core/bodies/read-motion.ts";
import { exp, sinh, cosh, hypot, acos, atan2, cos, sin } from "../../core/math/real.ts";
import type { BearingEnd, DofSpec } from "../../core/bodies/spec/body.ts";
import { turnAboutToRef } from "../../core/math/turn.ts";
import { approachToRef, damping, turnToRef } from "../approach.ts";
import { launchToRef, swingBowToRef } from "../swing-path.ts";
import { reachedHeight, swingShiftToRef } from "../swing-leg.ts";


/**
 * **What the carry piece is handed**: balance's body; its own memory, the planned centre; the reading
 * and the step under way, whose pivot (`pivoted`) and swing leg's reaction (`StepState.shift`) it
 * keeps; and the command's work it writes.
 */
type CarryPiece = BalanceBody & {
  readonly state: Pick<BalanceState, "plan" | "reading" | "step">;
  readonly work: BalanceWork;
};

/** **What the plan carries** this command: its acceleration asked, the centre's height over the bearing soles, and those feet. */
export interface Carried {
  readonly planned: readonly [number, number, number];
  readonly height: number;
  readonly balance: readonly FootState[];
  /** The body's lean forward into the push (`StepTuning.push`), or back from its brake, rad:
   * the angle whose tangent is its acceleration over g; its pelvis is turned to its share of it (`PELVIS_LEAN`). */
  readonly lean: number;
}

/**
 * The share of the body's lean (`Carried.lean`) its pelvis is turned to (`turnRoot`): the line of its legs' push
 * carries the rest. Paired on the dash over five draws a trial against the pelvis turned to the whole lean the wrong
 * way, back into a push, a flying stance's line pulling it toward the whole lean: turned forward to a third, 3 m/s
 * reached 0.72 s sooner, 2 m/s 0.09 s sooner, and 0.08 +- 0.05 of the trials more fell; to a half and a quarter, 0.10
 * and 0.14 more fell, to the whole 0.26. With the line's pull taken away (`RUN_LINE`), 3 m/s 0.44 s sooner and 2 m/s
 * 0.12 s sooner than the wrong way, and no more fell (+0.00 +- 0.05).
 */
export const PELVIS_LEAN = 1 / 3;

/**
 * A run's root tilt (`turnRoot`): asked over the time the run takes to cover `travel` m, no shorter than `least` s, and no
 * longer than the balance's own (`BALANCE_SECONDS.turn`), at which its upper trunk rode 9 deg behind the upright it asked
 * at mid-stance. Numeric settings, paired on the dash over five draws a trial against the balance's own: 2 m/s on time,
 * 0.23 m/s faster at the stop's order, 14 of 32 cells to 3.6 m/s where 9, its feet crossing the line 7 times a trial
 * where 11 and landing outside their side 9 where 13; and 0.07 of its trials more down, in the stop, which falls more
 * the faster it starts from. Those were at 0.3 m and 0.1 s for its heading too, its flight planned on a push from nowhere
 * (`WEIGHT`, `solve.ts`), and the chest rode 15 deg back jogging at 1.8 m/s and 4 at 2.4. At these it rides 10 deg forward at
 * 1.8 m/s, 14 at 2.4 and 13 at 3, no jog of 72 down; at 0.18 m and 0.08 s, 2 back to 4 forward; at 0.06 s, 26 at 3 m/s.
 */
const RUN_TILT_TIME = { travel: 0.16, least: 0.07 };

/**
 * **The plan, this command**: the feet `bearing` bear the body; a plan of other feet, or gone from the
 * body by more than a leg's whole length, which no balance reaches, is begun again from the body;
 * and it goes on a step (`advancePlan`). Null where there is no goal or no foot bears.
 */
export function carryPlan(s: CarryPiece, goal: BalanceGoal | null, bearing: readonly BearingEnd[], underway: StepUnderway, dt: number):
  Carried | null {
  const { feet, state } = s;
  const { reading, plan } = state;
  if (!goal || !plan.bearing || bearing.length !== plan.bearing.length || bearing.some((end) => !plan.bearing!.includes(end))) {
    plan.on = false;
  }
  plan.bearing = goal ? bearing : null;
  const balance = feet.filter((foot) => bearing.includes(foot.name));
  if (!goal || balance.length === 0) return null;
  readSupport(feet, balance, reading.support);
  const c = reading.centre;
  const vel = reading.velocity;
  const g = gravityOf(s);
  const height = c.y - reading.support.y;
  if (!plan.on || hypot(plan.at.x - c.x, plan.at.y - height, plan.at.z - c.z) > legLength(balance[0]!, null)) {
    plan.at.set(c.x, height, c.z);
    plan.velocity.copyFrom(vel);
    plan.on = true;
    plan.rest = null;
  }
  // The pendulum is the plan's as this step finds it, before the plan goes on.
  const pendulum = g / Math.max(plan.at.y, LEAST_HEIGHT);
  // Leaning into the push, or back from a brake, along the heading.
  const lean = atan2(pushOf(s, goal, balance)[2], g);
  return { planned: advancePlan(s, goal, balance, underway, pendulum, dt), height, balance, lean };
}

/**
 * The root's aims toward the plan `carried`, the pelvis facing `heading` and turning on past it at `spin`, rad/s (`turnsAt`), and
 * its bearing feet held.
 */
export function carryAims(s: CarryPiece, heading: number, carried: Carried, spin: number): void {
  const e = 1 / s.tuning.track;
  aimRoot(s, heading, carried.planned, carried.height, e, carried.lean, spin);
  holdBalance(s, carried.balance, e);
}

/**
 * How a flying stance's push steers the body's pitch (`aimedAhead`): the share of the way from its sole's middle to its heel
 * the line starts (`heel`), where the stance's pressure stays, its ankle's dorsiflexors bound under the push; the farthest, m,
 * its line is moved along the heading from where it aims (`most`). Numeric settings, paired on the dash over five draws a
 * trial against the line from the middle and 0.04 m: from halfway and 0.12 m its value better, falls 0.10 of its trials where
 * 0.24, but 3 m/s 1.6 s later; from the heel, 3 m/s 5.3 s later; 0.12 to 0.2 m read alike. From the middle, 0.04 m reached
 * 3 m/s 1.6 s sooner than none; 0.1 m and past it, with the lead it aims by (`RUN_SPRING.ahead`) taken away, every trial went
 * over forward. The pelvis's lean is the root's spin's to ask (`PELVIS_LEAN`): the line also pulling the pelvis toward the
 * lean its push asks, 20 kg m^2/s a radian it leaned short, 0.08 of the dash's trials more fell, 10 a radian 0.11.
 */
export const RUN_LINE = { heel: 0.5, most: 0.12 };

/**
 * A spring's acceleration `a` turned to point along the leg from `sole`, `RUN_LINE.heel` of the way from its middle to its heel,
 * to where the plan at `r` moving at `u` will be `RUN_SPRING.ahead` s on: it pushes the body on along its way, not only up off
 * the sole. A stop's stance aimed further ahead the faster it went past the pace asked braked harder early and fell more
 * (`RUN_BRAKE`). And that place is moved behind the plan along
 * `heading` by the lever whose moment, the push's `mass` times `a` about the plan, brings the pitch momentum `owed` over
 * `RUN_MOMENTUM.seconds`, no farther than `RUN_LINE.most` either way: the one actuator a flying stance has for the whole body's
 * pitch.
 */
function aimedAhead(
  a: [number, number, number], r: Vector3, u: Vector3, sole: FootState, owed: number, mass: number, heading: number,
): [number, number, number] {
  const lead = RUN_SPRING.ahead;
  const force = mass * hypot(a[0], a[1], a[2]);
  const length = hypot(r.x - sole.middle.x, r.y, r.z - sole.middle.z);
  const moved = force > 0 ? -owed / (RUN_MOMENTUM.seconds * force) * length / r.y : 0;
  const lever = Math.min(Math.max(moved, -RUN_LINE.most), RUN_LINE.most);
  const heel = sole.ends.heel.middle;
  const fromX = sole.middle.x + RUN_LINE.heel * (heel.x - sole.middle.x);
  const fromZ = sole.middle.z + RUN_LINE.heel * (heel.z - sole.middle.z);
  const dx = r.x + u.x * lead + lever * sin(heading) - fromX;
  const dy = r.y + u.y * lead;
  const dz = r.z + u.z * lead + lever * cos(heading) - fromZ;
  const k = hypot(a[0], a[1], a[2]) / hypot(dx, dy, dz);
  return [k * dx, k * dy, k * dz];
}

/**
 * A spring-mass runner's stance (Blickhan 1989, "The spring-mass model for running and hopping"): the plan at `r` moving
 * at `u`, its y over the soles, pushed from the bearing sole's middle along the line to it by a spring (`RUN_SPRING`) of the
 * plan's rest length (`PlanState.rest`), damped, and never pulling: its acceleration but gravity, m/s^2, and whether it has
 * unloaded, lengthening back to its rest or asking nothing. Going `over` the pace asked, m/s, it thrusts less and is damped
 * more (`RUN_BRAKE`).
 */
function springOf(r: Vector3, u: Vector3, sole: FootState, plan: PlanState, height: number, over: number):
  { a: [number, number, number]; unloaded: boolean } {
  const dx = r.x - sole.middle.x;
  const dz = r.z - sole.middle.z;
  const length = hypot(dx, r.y, dz);
  const rate = (dx * u.x + r.y * u.y + dz * u.z) / length;
  // Its rest is the line's at the first stance, no longer: a stance the run takes over mid-way from the walk's, or one
  // landed low, is not thrown up at once. Lengthening, its rest is longer by its thrust.
  plan.rest ??= Math.min(RUN_SPRING.length * height, length);
  const rest = plan.rest * (rate > 0 ? 1 + RUN_SPRING.thrust - RUN_BRAKE.thrust * over : 1);
  const w = Math.PI / (RUN_SPRING.seconds - RUN_SPRING.quicker * Math.max(hypot(u.x, u.z) - RUN_SPRING.from, 0));
  const damping = RUN_SPRING.damping + RUN_BRAKE.damping * Math.min(over, 1);
  const force = w * w * (rest - length) - 2 * damping * w * rate;
  const along = Math.max(force, 0) / length;
  return { a: [along * dx, along * r.y, along * dz], unloaded: rate > 0 && (length >= rest || force <= 0) };
}

/** A run's pitch momentum, kg m^2/s, at its speed: `rate` a m/s past `from`, up to `most`; taken up over `seconds`. */
export const RUN_MOMENTUM = { rate: 3.2, from: 0.6, most: 3.3, seconds: 0.1 };

/**
 * What a flying step's stance owes the whole body's pitch momentum (`RUN_MOMENTUM`), kg m^2/s, forward: what a run carries at
 * its speed less what the body carries; slowing to a pace asked below the body's, none less what it carries: a braking body
 * pitches forward over its feet of itself, and a run's momentum asked on top put it over. None for any other step.
 */
function momentumOwed(s: CarryPiece, goal: BalanceGoal, underway: StepUnderway): number {
  if (underway.phase !== "swing" || underway.flown) return 0;
  const under = underway.swing;
  if (!fliesOn(under)) return 0;
  const { momentum: L, velocity: v } = s.state.reading;
  const carries = L.x * cos(goal.heading) - L.z * sin(goal.heading);
  const speed = v.x * sin(goal.heading) + v.z * cos(goal.heading);
  const asked = goal.walk ? goal.walk[0] * sin(goal.heading) + goal.walk[1] * cos(goal.heading) : 0;
  const runs = asked < speed ? 0 : Math.min(RUN_MOMENTUM.rate * (hypot(v.x, v.z) - RUN_MOMENTUM.from), RUN_MOMENTUM.most);
  return runs - carries;
}

/**
 * The least time, s, a pivot is chosen for (`planAcross`): a phase whose time has run out is still
 * aimed, its pivot at the edge of what the ankles hold. A numeric setting.
 */
const PIVOT_FLOOR = 1e-3;
/** How far the body's centre is past `foot`'s sole's middle the way it goes, m. */
function pastSole(s: CarryPiece, foot: FootState): number {
  const { centre, velocity } = s.state.reading;
  const speed = hypot(velocity.x, velocity.z);
  return speed > 0 ? ((centre.x - foot.middle.x) * velocity.x + (centre.z - foot.middle.z) * velocity.z) / speed : 0;
}

/** The heading's right and the lean's turn about it (`turnRoot`): scratch. */
const RIGHT = new Vector3();
const LEANED = new Quaternion();
/**
 * The plan's acceleration across the ground (x, z) by the balance's phase, and the place it is
 * held toward, into the reading. `pendulum` is g over the plan's height.
 */
function planAcross(s: CarryPiece, goal: BalanceGoal, balance: readonly FootState[], underway: StepUnderway, pendulum: number):
  [number, number] {
  const { plan, reading, step } = s.state;
  const { stepTuning } = s.work;
  const { seconds } = s.tuning;
  const { hipAt, progress, shiftWork, bow, path, along, accel } = s.scratch;
  const r = plan.at;
  const u = plan.velocity;
  const gain = damping(1 / seconds.across, s.work.dt);
  const { stood } = plan;
  if (underway.phase === "swing" || underway.phase === "shift") {
    stood.stepped = stood.stepped || stood.held || step.striding !== null;
    stood.held = false;
  }
  if (underway.phase === "swing") {
    const { swing } = underway;
    const bearer = otherFoot(s.feet, swing.foot);
    // On one foot the plan falls as an inverted pendulum of its height about a point of the
    // bearing sole (Kajita et al. 2001, "The 3D linear inverted pendulum mode", IROS), whose
    // capture point runs away from that point exponentially. The point is chosen each step so
    // that the capture point reaches the middle of the balance the step lands in as the foot
    // lands (Englsberger et al. 2011, "Bipedal walking control based on Capture Point
    // dynamics", IROS), within what the bearing ankle holds (`bearingOf`, `pivotWithin`): the body
    // falls toward its new balance. It is chosen while no less than the horizon is left
    // (`StepTuning.horizon`), and held after; a phase that begins within it is chosen once, for the
    // time it has (`PIVOT_FLOOR`).
    const w = Math.sqrt(pendulum);
    const left = swing.seconds - (underway.lifted ? underway.time : 0);
    // The swing leg's reaction (`swingShiftToRef`): the pivot the plan falls about is the centre of
    // pressure shifted by it, now and, folded over the time left, as the foot lands; the centre of
    // pressure is kept within what the ankle holds. Before the foot has lifted, its path is from where it is.
    const foot = named(s.feet, swing.foot);
    const hip = foot.chain[0]!;
    const from = underway.lifted ? foot.memory.left : foot.middle;
    pointOfToRef(hip.parent, hip.spec.centre.value, hipAt);
    swingBowToRef(
      from, swing.to, bearer.middle, bearer.ends.front.middle, bearer.ends.heel.middle,
      clearAlong(bearer, foot, stepTuning.clearance), clearAcross(foot, stepTuning.clearance), outwardOf(foot, goal.heading),
      s.tuning.stepwise ? swing : null, along, bow,
    );
    const since = underway.lifted ? underway.time : 0;
    swingShiftToRef(foot.leg, foot.ankle, foot.back, goal.heading, hipAt, reading.centre, swing, bow, from, since,
      reading.place, r, u, w, s.parts().mass * gravityOf(s), progress, path, along, accel, shiftWork, step.shift);
    const [tx, tz] = swing.capture ?? [(bearer.middle.x + swing.to[0]) / 2, (bearer.middle.z + swing.to[1]) / 2];
    const { capture: [cx, cz], now: [nx, nz] } = step.shift;
    if (left >= stepTuning.horizon || !underway.pivoted) {
      const grow = exp(w * Math.max(left, PIVOT_FLOOR));
      // The plan's capture point.
      const xi = r.x + u.x / w;
      const zi = r.z + u.z / w;
      const [px, pz] = pivotWithin([bearingOf(bearer)], xi, zi, (tx + cx - xi * grow) / (1 - grow), (tz + cz - zi * grow) / (1 - grow), 0);
      reading.place.set(px, 0, pz);
      underway.pivoted = true;
    }
    return [pendulum * (r.x - reading.place.x - nx), pendulum * (r.z - reading.place.z - nz)];
  }
  if (underway.phase === "shift" && underway.swing.transfer) {
    // A walk's double support: both soles bear, and the plan falls as the pendulum about a
    // point of them chosen, as a swing's is, to bring its capture point to the step's handover
    // as the foot lifts (Englsberger et al. 2015, "Three-dimensional bipedal walking control
    // based on Divergent Component of Motion", IEEE T-RO): the walk keeps its momentum. The
    // point is within what the two ankles hold together (`bearingOf`): the step's reference has
    // the pivot cross from the trailing sole's middle to the leading one's (`transferStep`). It is
    // chosen while no less than the horizon is left before the handover, and held after: a double
    // support shorter than the horizon is chosen once, for the time it has.
    const w = Math.sqrt(pendulum);
    const left = underway.swing.transfer - underway.held;
    if (left >= stepTuning.horizon || !underway.pivoted) {
      const grow = exp(w * Math.max(left, PIVOT_FLOOR));
      const [tx, tz] = underway.swing.handover!;
      const xi = r.x + u.x / w;
      const zi = r.z + u.z / w;
      const [px, pz] = pivotWithin(pressureRegions(balance), xi, zi, (tx - xi * grow) / (1 - grow), (tz - zi * grow) / (1 - grow), 0);
      reading.place.set(px, 0, pz);
      underway.pivoted = true;
    }
    return [pendulum * (r.x - reading.place.x), pendulum * (r.z - reading.place.z)];
  }
  if (underway.phase === "shift" && underway.swing.handover) {
    // A step from a stand falling to start (`StepTuning.fallsToStart`): the plan falls as the
    // pendulum about a point of both soles chosen, as a double support's is, to bring its capture
    // point to the step's handover by the swing's time from the shift's start, so the foot lifts
    // from a body already going the way it walks. A shift to the bearing sole's middle lifts it
    // from a body standing still, and the step, re-aimed from its capture point, lands where it
    // stood.
    const w = Math.sqrt(pendulum);
    const grow = exp(w * Math.max(underway.swing.seconds - underway.held, PIVOT_FLOOR));
    const [tx, tz] = underway.swing.handover;
    const xi = r.x + u.x / w;
    const zi = r.z + u.z / w;
    const [px, pz] = pivotWithin(pressureRegions(balance), xi, zi, (tx - xi * grow) / (1 - grow), (tz - zi * grow) / (1 - grow), 0);
    reading.place.set(px, 0, pz);
    return [pendulum * (r.x - reading.place.x), pendulum * (r.z - reading.place.z)];
  }
  if (underway.phase === "shift") {
    // Before a step the plan goes toward the bearing sole's middle, as fast as its constant
    // takes it, past what balance on both feet holds: the foot lifts before it gets there.
    const bearer = otherFoot(s.feet, underway.swing.foot);
    reading.place.set(bearer.middle.x, 0, bearer.middle.z);
    return [gain.error * (bearer.middle.x - r.x) - gain.rate * u.x, gain.error * (bearer.middle.z - r.z) - gain.rate * u.z];
  }
  // A place outside what the ankles can hold is taken at the nearest point that they can. A stand a stride's step brought
  // it to, or a step from a stand so held, holds the place it comes to rest at for a while, and then eases onto the middle
  // (`STAND_HELD`) until it is there, or until a centre is asked; any other stand, a way-up's among them, takes the middle at
  // once. Held, it drops only the part of the pull to the middle that would speed the body on, along its velocity: the pull
  // across its travel, and the whole pull back while it goes away from the middle, stay. Nearly at rest that line is as its
  // velocity's last sway sets it, and at none the pull is whole. The place held is kept within the soles by the margin a
  // recovery steps at, so that holding it never makes it step.
  const regions = pressureRegions(balance);
  const [mx, mz] = withinSupport(regions, goal.centre?.[0] ?? reading.support.x, goal.centre?.[1] ?? reading.support.z, 0);
  if (stood.stepped) {
    stood.stepped = false;
    stood.held = true;
    stood.time = 0;
  }
  if (goal.centre || (stood.time >= STAND_HELD.seconds && hypot(mx - stood.x, mz - stood.z) < STAND_HELD.arrived)) stood.held = false;
  const holds = stood.held;
  if (holds && stood.time < STAND_HELD.seconds) {
    const speed = hypot(u.x, u.z);
    const on = speed > 0 ? Math.max((mx - r.x) * u.x + (mz - r.z) * u.z, 0) / (speed * speed) : 0;
    stood.x = mx - on * u.x;
    stood.z = mz - on * u.z;
  } else if (holds) {
    const k = Math.min(s.work.dt / STAND_HELD.settle, 1);
    stood.x += (mx - stood.x) * k;
    stood.z += (mz - stood.z) * k;
  }
  stood.time += s.work.dt;
  const [gx, gz] = holds ? withinSupport(regions, stood.x, stood.z, s.tuning.recovery?.margin ?? 0) : [mx, mz];
  reading.place.set(gx, 0, gz);
  return [gain.error * (gx - r.x) - gain.rate * u.x, gain.error * (gz - r.z) - gain.rate * u.z];
}

/** The knee's bend a running stance bears at, rad (`heightLimits`): the run cycle's through its stance, 29 to 32 deg. */
const RUN_KNEE_BEND = 0.5;

/**
 * The plan's height limits. No higher than the goal's height less the walk's crouch for its steps
 * (`paceToward`), nor than each leg reaches with its knee bent by `BALANCE_KNEE_BEND`,
 * its hip carried as the plan carries the centre of mass: a stance leg from its ankle, a swinging
 * leg from where its ankle will be when its sole lands, its hip where the plan will have it then
 * (the pendulum about the place, over the swing's time left). Taken from the hip where it is, a
 * long step's leg reaches from behind the bearing foot to a landing ahead of it, and the plan drops
 * the body as the foot lifts. A leg whose ankle is beyond its reach across the ground caps no
 * height: none brings the ankle within it, and read as the hip at the ankle's own height, it sinks
 * the plan to the soles, where the pendulum's rate has no bound. The steps a walk plans are within
 * the legs' reach at the goal's height (`reachableStep`). And no lower than each leg reaches with
 * its ankle at its stop less `BALANCE_ANKLE_SPARE`, its foot where it stands or will land: the
 * knee's place is then fixed, and the hip is a thigh from it; each leg's such floor is in `floors`,
 * with the end of the sole whose stop it is: the dorsiflexion stop's, the body over or past the
 * front edge, or the plantar flexion stop's, past the heel (`endPast`), the way the body is going.
 */
function heightLimits(
  s: CarryPiece, balance: readonly FootState[], underway: StepUnderway, pendulum: number, crouch: number,
): { high: number; floors: [FootState, number, SoleEnd][] } {
  const { feet } = s;
  const { plan, reading, step } = s.state;
  const { hipAt, ankleAt, kneeAt, shank, footTurn } = s.scratch;
  const r = plan.at;
  const u = plan.velocity;
  const c = reading.centre;
  let high = s.work.height - crouch;
  const floors: [FootState, number, SoleEnd][] = [];
  let landX = r.x;
  let landZ = r.z;
  const landing = underway.phase === "swing" ? underway : null;
  if (landing) {
    const w = Math.sqrt(pendulum);
    const left = Math.max(landing.swing.seconds - (landing.lifted ? landing.time : 0), 0);
    const ch = cosh(w * left);
    const sh = sinh(w * left);
    landX = reading.place.x + (r.x - reading.place.x) * ch + u.x / w * sh - step.shift.centre[0];
    landZ = reading.place.z + (r.z - reading.place.z) * ch + u.z / w * sh - step.shift.centre[1];
  }
  // A flying step's (`WalkSwing.flies`) landing leg bounds nothing: the body comes down to it in the flight. Its bearing
  // leg bears it bent by `RUN_KNEE_BEND`, from which it yields and pushes off.
  const flies = landing !== null && fliesOn(landing.swing);
  for (const foot of landing && !flies ? feet : balance) {
    const [hip, knee, ankle] = foot.chain;
    pointOfToRef(hip!.parent, hip!.spec.centre.value, hipAt);
    pointOfToRef(ankle!.parent, ankle!.spec.centre.value, ankleAt);
    const swinging = landing !== null && !balance.includes(foot);
    const [a] = foot.lengths;
    const hx = hipAt.x + (swinging ? landX : r.x) - c.x;
    const hz = hipAt.z + (swinging ? landZ : r.z) - c.z;
    const rise = c.y - hipAt.y - reading.support.y;
    if (swinging) {
      const to = landing.swing.to;
      const lands = landingHeight(otherFoot(feet, landing.swing.foot), foot);
      ankleAt.addInPlaceFromFloats(to[0] - foot.middle.x, lands - foot.middle.y, to[1] - foot.middle.z);
    }
    if (!s.work.pose) {
      const long = legLength(foot, flies ? RUN_KNEE_BEND : BALANCE_KNEE_BEND);
      const spread = hypot(hx - ankleAt.x, hz - ankleAt.z);
      if (spread < long) high = Math.min(high, ankleAt.y + reachedHeight(long, spread) + rise);
    }
    // The shank's turn is the foot's with the ankle's own undone (rel = D_shank^-1 D_foot).
    const end: SoleEnd = foot.memory.rolled ?? (endPast(foot, r.x, r.z) === "heel" ? "heel" : "front");
    rotationAtToRef(ankle!, [stopLessSpare(ankle!.dofs[0]!.spec, end, BALANCE_ANKLE_SPARE), 0], shank);
    turnOfToRef(foot.segment, footTurn).multiplyToRef(Quaternion.InverseToRef(shank, shank), shank);
    const k = knee!.spec.centre.value;
    const o = ankle!.spec.centre.value;
    kneeAt.set(k[0] - o[0], k[1] - o[1], k[2] - o[2]).applyRotationQuaternionToRef(shank, kneeAt).addInPlace(ankleAt);
    const kneeSpread = hypot(hx - kneeAt.x, hz - kneeAt.z);
    if (kneeSpread < a) floors.push([foot, kneeAt.y + Math.sqrt(a * a - kneeSpread * kneeSpread) + rise, end]);
  }
  return { high, floors };
}

/**
 * Which feet bear on an end of their soles. A walk's bearing foot (the balance's own walk's, or a
 * goal's step's with a double support, `SwingGoal.transfer`), whose ankle's floor is over the knees'
 * ceiling (`high`) on one foot rolls onto the end its stop is of instead (Perry 1992, "Gait
 * Analysis", terminal balance: the heel rises as the body passes over the forefoot; walking
 * backward, the toes as it passes over the heel), once the plan's centre of mass is past that edge
 * and going on from the sole: rolled, the foot's pressure is on the edge, and one rolled with the
 * centre back over the sole brakes the walk. The
 * height keeps the knees bent, and the ankle its range. A foot the body comes toward does not
 * roll: landed on an end, as a step back lands on its toes, with the centre past that end and
 * coming, its ankle brings the other end down; read as rolled, the plan falls about the edge it
 * landed on, further from the body than the ankle holds, and runs the body on past it. The foot
 * rolls back once its lifted end is down with the centre back over the sole, or with the centre
 * back over the sole as a weight shift with no double support goes onto it (`shiftWeight`): that
 * shift takes the body over the sole's middle and ends once the capture point is over what the
 * sole bears, which a foot kept rolled bears only on its edge. It is flat again whenever it
 * leaves the ground. Through a walk's double support the trailing foot rolls for its
 * pre-swing onto the end the body goes toward: off its toes going forward, off its heel going
 * backward; a launched step's (`SwingGoal.peak`) off its toes, as its plan launched it
 * (`transferStep`), so its roll, its turn and its swing's way agree.
 */
function rollFeet(
  s: CarryPiece,
  balance: readonly FootState[],
  underway: StepUnderway,
  floors: readonly [FootState, number, SoleEnd][],
  high: number,
): void {
  const { feet } = s;
  const { plan, step } = s.state;
  const { swing, phase } = underway;
  const r = plan.at;
  const u = plan.velocity;
  // Whether a bearing foot is a walk's: the balance's own walk's, or a goal's step's with a double support.
  const walks = step.striding || swing?.transfer !== undefined && underway.whose === "asked";
  // Whether the weight shifts with no double support.
  const shifts = phase === "shift" && !swing?.transfer;
  for (const foot of feet) if (!balance.includes(foot)) foot.memory.rolled = null;
  for (const [foot, floor, end] of floors) {
    if (!balance.includes(foot)) continue;
    const past = endPast(foot, r.x, r.z);
    const going = u.x * (r.x - foot.middle.x) + u.z * (r.z - foot.middle.z) > 0;
    const rolled = foot.memory.rolled;
    // Whether the end a rolled foot lifted is down again.
    const down = rolled === "front" ? foot.heel <= foot.flat : -foot.heel <= -foot.flat;
    if (going && walks && past === end && !rolled && floor > high && phase === "swing") foot.memory.rolled = end;
    else if (rolled && past !== rolled && (shifts || down)) foot.memory.rolled = null;
  }
  if (phase === "shift" && swing?.transfer) {
    const trailing = named(feet, swing.foot);
    const front = trailing.ends.front.middle;
    if (balance.includes(trailing)) {
      const forward = u.x * (front.x - trailing.middle.x) + u.z * (front.z - trailing.middle.z) > 0;
      trailing.memory.rolled = swing.peak !== undefined || forward ? "front" : "heel";
    }
  }
}

/**
 * The plan, one step on: where the centre of mass should be, moving critically damped toward the goal
 * across the ground and in height at each time constant, from where the balance began. The ground is
 * level, y up; the plan's y is the height over the soles. The plan asks its acceleration and goes on
 * by what the ground gave of it (`plan.missed`, over the body's mass): what the soles cannot give,
 * leaning as they are, the plan does not count as taken, or it runs away from the body it is for,
 * and the tracking (`aimRoot`) asks more and more of ground that gave less. Returns the plan's
 * acceleration, as asked.
 */
function advancePlan(
  s: CarryPiece,
  goal: BalanceGoal,
  balance: readonly FootState[],
  underway: StepUnderway,
  pendulum: number,
  dt: number,
): [number, number, number] {
  const { plan, reading } = s.state;
  const { seconds } = s.tuning;
  const r = plan.at;
  const u = plan.velocity;
  const [fx, fz] = planAcross(s, goal, balance, underway, pendulum);
  plan.reach = RUN_SPRING.length * s.work.height;
  const [px, pz] = pushOf(s, goal, balance);
  // The push moves the point the plan falls about by its acceleration over the pendulum's: as far as the soles bear.
  const place = reading.place;
  const [qx, qz] = px === 0 && pz === 0 ? [place.x, place.z]
    : withinSupport(pressureRegions(balance), place.x - px / pendulum, place.z - pz / pendulum, 0);
  const walkX = fx + pendulum * (place.x - qx);
  const walkZ = fz + pendulum * (place.z - qz);
  // A flying step's (`WalkSwing.launch`) stance crouches as the walk's does until its body is over the bearing sole, and
  // from there rises out of the crouch to take off from a knee still bent (`launched`).
  const swung = underway.phase === "swing" ? underway.swing : null;
  const bearing = balance.length === 1 ? balance[0]! : null;
  const past = bearing ? pastSole(s, bearing) : -Infinity;
  const flying = swung !== null && "launch" in swung && swung.launch !== undefined;
  // Where the ceiling and a floor disagree, the ankle's stop is the harder limit.
  const limits = heightLimits(s, balance, underway, pendulum, flying && past >= 0 ? 0 : plan.crouch);
  rollFeet(s, balance, underway, limits.floors, limits.high);
  let low = -Infinity;
  for (const [foot, floor] of limits.floors) if (!foot.memory.rolled) low = Math.max(low, floor);
  const high = Math.max(limits.high, low);
  const gain = damping(1 / seconds.height, dt);
  // A flying step's stance brings the plan up at the speed its flight needs as its bearing leg leaves: asked from where
  // the body passes over the bearing sole, rising out of its crouch, until it takes off.
  const leaving = flying && underway.phase === "swing" && !underway.flown && past >= 0;
  const launch = flying && underway.phase === "swing" && !underway.flown ? swung.launch! : 0;
  // Launched, the body rising as fast as asked, the plan at the ceiling takes off there: past it the leg would extend
  // into its stop behind the body. And it takes off as the body passes what its bearing leg reaches (`WalkSwing.flies`),
  // launched or not: further, the hip stops the thigh and the trunk pitches over the leg.
  const reached = leaving && past >= swung.flies!;
  // Or at the ceiling once its rise has stopped growing: the leg's push is spent, and the body would only come down the leg.
  const vy = reading.velocity.y;
  const peaked = vy > 0 && vy < plan.rose;
  plan.rose = leaving ? vy : 0;
  // A flying step's stance is a spring-mass runner's (`springOf`), and takes off as its spring unloads, or at the reach;
  // asked a pace slower than the plan's along its heading, it brakes (`RUN_BRAKE`) by how much.
  const hx = sin(goal.heading);
  const hz = cos(goal.heading);
  const slowing = Math.max(u.x * hx + u.z * hz - (goal.walk ? goal.walk[0] * hx + goal.walk[1] * hz : 0), 0);
  const sprungNow = flying && underway.phase === "swing" && !underway.flown && bearing !== null
    ? springOf(r, u, bearing, plan, s.work.height, slowing) : null;
  // Its push's line steers the body's pitch toward a run's momentum (`RUN_LINE`).
  const owed = sprungNow ? momentumOwed(s, goal, underway) : 0;
  const sprung = sprungNow && bearing
    ? { unloaded: sprungNow.unloaded, a: aimedAhead(sprungNow.a, r, u, bearing, owed, s.parts().mass, goal.heading) }
    : null;
  const launches = sprung ? sprung.unloaded && u.y > 0 : leaving && (r.y >= high && (vy >= launch || peaked) || reached);
  if (underway.phase === "swing" && launches) underway.launched = true;
  // A flying step's stance pushes on by the pitch momentum the body carries past a run's at its speed (`momentumOwed`): the
  // ground's force at the sole below the centre turns the body back by its height times the force along the ground.
  const back = sprung ? -momentumOwed(s, goal, underway) / (RUN_MOMENTUM.seconds * s.parts().mass * gravityOf(s) / pendulum) : 0;
  const ax = sprung ? sprung.a[0] + back * sin(goal.heading) : walkX;
  const ay = sprung ? sprung.a[1] - gravityOf(s) : gain.error * (high - r.y) - gain.rate * (u.y - launch);
  const az = sprung ? sprung.a[2] + back * cos(goal.heading) : walkZ;
  const m = plan.missed;
  const over = 1 / s.parts().mass;
  u.addInPlaceFromFloats((ax - m.x * over) * dt, (ay - m.y * over) * dt, (az - m.z * over) * dt);
  r.addInPlace(u.scale(dt));
  reading.plan.copyFrom(r);
  reading.planVelocity.copyFrom(u);
  // The force a flying stance asks of its sole, where it bears (`PlanState.push`).
  plan.push.on = sprung !== null && bearing !== null;
  if (plan.push.on) {
    const mass = s.parts().mass;
    plan.push.force.set(mass * ax, mass * (ay + gravityOf(s)), mass * az);
    plan.push.at.copyFrom(bearing!.middle);
  }
  return [ax, ay, az];
}

/**
 * The bearing legs' push (`StepTuning.push`), m/s^2, world (x, z): along the ground the way the walk
 * goes (standing, the way the body goes), the push's share of the walk's asked speed less the body's
 * that way. Slower, while a bearing leg's hip has passed its sole, it pushes the body on; faster, while
 * a bearing sole is ahead of its hip, it brakes it. None where neither leg can. And the acceleration
 * asked along the heading, m/s^2, which the pelvis leans into whichever leg bears.
 */
function pushOf(s: CarryPiece, goal: BalanceGoal, balance: readonly FootState[]): [number, number, number] {
  const push = s.work.stepTuning.push;
  if (!push) return [0, 0, 0];
  const { centre: c, velocity: v } = s.state.reading;
  const walk = goal.walk;
  const asked = walk ? hypot(walk[0], walk[1]) : 0;
  const speed = hypot(v.x, v.z);
  const way = asked > 0 ? asked : speed;
  if (way === 0) return [0, 0, 0];
  const ux = (asked > 0 ? walk![0] : v.x) / way;
  const uz = (asked > 0 ? walk![1] : v.z) / way;
  const error = asked - (v.x * ux + v.z * uz);
  const pushes = error > 0;
  const ahead = push * error * (ux * sin(goal.heading) + uz * cos(goal.heading));
  const past = (foot: FootState): number => (c.x + foot.memory.hip.x - foot.middle.x) * ux + (c.z + foot.memory.hip.z - foot.middle.z) * uz;
  const can = balance.some((foot) => past(foot) > 0 === pushes);
  if (error === 0 || !can) return [0, 0, ahead];
  return [push * error * ux, push * error * uz, ahead];
}

/**
 * The root's angular acceleration: toward upright at `heading`, critically damped at the turn's constant (`turnToRef`), its
 * tilt running at its run's (`RUN_TILT_TIME`); and there turning on about up at `spin`, rad/s. Its heading asked as soon as its
 * tilt, the stance twisted him over it: 28 of 768 jogs begun off his facing down, where 4 with its heading left at the turn's.
 */
function turnRoot(s: CarryPiece, heading: number, lean: number, spin: number): void {
  const { pelvis } = s;
  const { target, pelvisSpin } = s.scratch;
  const { velocity } = s.state.reading;
  turnAboutToRef(Vector3.UpReadOnly, heading, target).multiplyInPlace(pelvis.rest);
  // Leaning into the push: tipped forward about the heading's right (a turn about it by a positive angle tips the top forward).
  if (lean !== 0) target.copyFrom(turnAboutToRef(RIGHT.set(cos(heading), 0, -sin(heading)), lean, LEANED).multiplyInPlace(target));
  pelvis.body.angularVelocityToRef(pelvisSpin).y -= spin;
  const { turn } = s.tuning.seconds;
  const aimed = s.work.aim.spin;
  turnToRef(pelvis.pose.rotation, target, turn, pelvisSpin, s.work.dt, aimed);
  if (!s.state.step.running) return;
  const round = aimed.y;
  const tilt = Math.min(turn, Math.max(RUN_TILT_TIME.least, RUN_TILT_TIME.travel / hypot(velocity.x, velocity.z)));
  turnToRef(pelvis.pose.rotation, target, tilt, pelvisSpin, s.work.dt, aimed);
  aimed.y = round;
}

/**
 * The root's aims in flight (`Swinging.flown`): its turn (`turnRoot`), and its centre of mass falling
 * as gravity takes it, which no sole can change.
 */
export function flightAims(s: CarryPiece, heading: number, spin: number): void {
  turnRoot(s, heading, 0, spin);
  s.work.aim.centre.set(0, -gravityOf(s), 0);
  s.work.aim.on = true;
}

/**
 * The root's aims: its turn (`turnRoot`), and its centre of mass's acceleration, the plan's
 * (`planned`), its errors from the plan taken up critically damped at the rate `e`, one over
 * `BALANCE_TRACK`. `height` is the centre of mass's over the stance soles.
 */
function aimRoot(
  s: CarryPiece, heading: number, planned: readonly [number, number, number], height: number, e: number, lean: number,
  spin: number,
): void {
  const { plan, reading } = s.state;
  const { aim } = s.work;
  const r = plan.at;
  const u = plan.velocity;
  const c = reading.centre;
  const vel = reading.velocity;
  const [ax, ay, az] = planned;
  const gain = damping(e, s.work.dt);
  turnRoot(s, heading, PELVIS_LEAN * lean, spin);
  aim.centre.set(ax + gain.error * (r.x - c.x) + gain.rate * (u.x - vel.x), ay + gain.error * (r.y - height) + gain.rate * (u.y - vel.y),
    az + gain.error * (r.z - c.z) + gain.rate * (u.z - vel.z));
  aim.on = true;
}

/** Each of `balance`'s feet held still where it bears, what motion it has damped out at the rate `e`. */
function holdBalance(s: CarryPiece, balance: readonly FootState[], e: number): void {
  const { feet } = s;
  const { tasks } = s.work;
  const gain = damping(e, s.work.dt);
  for (const foot of balance) {
    const task = tasks[feet.indexOf(foot)]!;
    motionAtToRef(foot.segment, bearingEdge(foot)?.middle ?? foot.middle, task.linear, task.angular);
    // The sole's lowest corner is asked down to the ground it last stood on (`FootMemory.ground`),
    // critically damped at the balance's constant: a sole that has bounced, or that the body has
    // lifted off, is pressed down by its own leg, which its share of the ground's wrench alone
    // would drive down slowly against the leg's posture.
    const down = task.linear.y;
    task.linear.scaleInPlace(-gain.decay);
    task.linear.y = -gain.error * soleHeight(foot) - gain.rate * down;
    task.angular.scaleInPlace(-gain.decay);
    if (launching(s, foot)) launchFoot(s, foot, task.angular);
    task.on = true;
    task.bearing = true;
    for (const i of foot.memory.channels) s.work.owned[i] = 1;
  }
}

/**
 * Whether `foot` is being launched: the step under way is its own launched step (`SwingGoal.peak`),
 * in the double support before its lift, the foot rolled onto its front edge.
 */
function launching(s: CarryPiece, foot: FootState): boolean {
  const { underway } = s.state.step;
  return underway.phase === "shift" && underway.swing.foot === foot.name && !!underway.swing.transfer
    && underway.swing.peak !== undefined && foot.memory.rolled === "front";
}

/**
 * **The launch**: the trailing foot of a launched step (`launching`), bearing on its front edge, is
 * turned up about it so that its ankle goes on toward the landing by the launch's share of the way
 * (`launchToRef`), from where the ankle stood flat: the ankle `r` from the edge, `rho` above the
 * ground as seen from it, goes on r (cos rho - cos (rho + theta)) as the heel rises theta. Its spin
 * about the edge, which a foot on its edge has free (`rolledRows`), is asked the heel's rise's
 * acceleration and its errors taken up critically damped at the swing's constant, into `angular`,
 * the foot's spin's acceleration asked: the leg carries the body on by the push its ankle gives, and
 * the swing goes on from the speed the foot has as it lifts. The ankle goes no further than over the edge.
 */
function launchFoot(s: CarryPiece, foot: FootState, angular: Vector3): void {
  const { underway } = s.state.step;
  if (underway.phase !== "shift") return;
  const { swing } = underway;
  const { edge, heel, along, spin, progress } = s.scratch.launch;
  const front = foot.ends.front;
  edge.copyFrom(front.axis).normalize();
  // About +edge the heel rises.
  heel.copyFrom(foot.ends.heel.middle).subtractInPlace(front.middle);
  if (Vector3.Cross(edge, heel).y < 0) edge.scaleInPlace(-1);
  along.copyFrom(front.middle).subtractInPlace(foot.ends.heel.middle);
  along.y = 0;
  along.normalize();
  const r = hypot(foot.reach + foot.back, foot.ankle);
  const rho = atan2(foot.ankle, foot.reach + foot.back);
  // The whole way, from the sole's middle as it stood flat behind the edge to the landing.
  const way = hypot(swing.to[0] - (front.middle.x - along.x * foot.reach), swing.to[1] - (front.middle.z - along.z * foot.reach));
  launchToRef(swing, underway.held, progress);
  // The heel no higher than the launch's rise: the way past it is the swing's.
  const most = rho + s.tuning.launch!.rise;
  const c = cos(rho) - way * progress.x / r;
  const held = c <= cos(most);
  const phi = held ? most : acos(c);
  const rate = held ? 0 : way * progress.y / (r * sin(phi));
  const accel = held ? 0 : (way * progress.z - r * c * rate * rate) / (r * sin(phi));
  motionAtToRef(foot.segment, front.middle, s.scratch.v, spin);
  const gain = damping(1 / s.tuning.seconds.swing, s.work.dt);
  const want = accel + gain.error * (phi - rho - soleFlatTurn(foot)) + gain.rate * (rate - Vector3.Dot(spin, edge));
  angular.addInPlace(edge.scale(want - Vector3.Dot(angular, edge)));
}

/**
 * The lever a missed moment of the ground's wrench is weighed against a missed force at
 * (`shareGroundWrench`): the height of the root's centre, where the wrench is taken, over the
 * soles, at least a sole's half-length. A moment the soles miss is a force they miss at the
 * root's height, the lever the wrench's geometry gives; no fixed lever serves both humans better.
 */
export function leverOf(s: CarryPiece, height: number): number {
  return Math.max(s.feet[0]!.reach, height - s.state.reading.support.y);
}

/**
 * A driven leg's part of the solve, for this step (`Limb.work`): the point its task is asked at;
 * where it bears, its patch and its part of the load (`loadShare`); and the leg's own asks ahead of
 * the task (`aimFreedom`). A knee past straight is asked back toward the bend, and the knee of the
 * leg about to swing, its sole still on the ground, set to the pre-swing's bend instead, and once
 * lifted, bent at least to it (`preswinging`); a foot on one end of its sole (`bearingEnd`) turns
 * free about the edge it bears on, and one rolled there by the balance, not pre-swinging, has its
 * ankle held short of that end's stop. One landed on its toes or its heel is asked its centre of
 * pressure halfway to that end (`bearingSole`), and the other end comes down.
 */
export function aimLimb(s: CarryPiece, foot: FootState, limb: Limb, muscles: MuscleReading): void {
  const { stepTuning, pose } = s.work;
  const { seconds } = s.tuning;
  const { task, work } = limb;
  const { ahead } = work;
  // The point: bearing, where the foot bears, as last read; swinging, its sole's middle, now.
  if (task.bearing) work.at.copyFrom(bearingEdge(foot)?.middle ?? foot.middle);
  else soleMiddleToRef(foot, work.at);
  ahead.length = foot.memory.channels.length;
  ahead.fill(NaN);
  const knee = foot.chain[0]!.dofs.length;
  const ankle = knee + foot.chain[1]!.dofs.length;
  const lifting = !pose && preswinging(s, foot);
  const { underway } = s.state.step;
  if (!pose) {
    const flexed = muscles.angle(foot.memory.channels[knee]!) - foot.straight;
    // The leg about to swing, its sole still on the ground, has its knee set to the pre-swing's bend;
    // lifted with the sole still down, a knee straighter than that is bent to it: near straight, the
    // foot's height hardly moves with the knee, so the task asks the knee almost nothing to lift the
    // foot, and the hip drags it along the ground instead. A lifted knee bent further, a crouch's,
    // is left to the task: straightened, it would press the foot down.
    // A foot being launched (`launchFoot`) has its turn asked whole, which sets the knee.
    if (lifting && !launching(s, foot) && (underway.phase !== "swing" || !underway.lifted || flexed < stepTuning.preswing.knee)) {
      aimFreedom(s, foot, muscles, ahead, knee, stepTuning.preswing.knee - flexed, stepTuning.preswing.seconds);
    }
    // A knee past straight is on the Jacobian's other branch, where the leg shortens by extending
    // the knee further, into its stop. That knee is asked back toward `BALANCE_KNEE_BEND` at the
    // height's constant, and the leg's other freedoms take the task.
    else if (flexed < 0) aimFreedom(s, foot, muscles, ahead, knee, BALANCE_KNEE_BEND - flexed, seconds.height);
  }
  // On one end of its sole, the foot's turn about the edge it bears on is free: the leg pivots on
  // the edge. Of the spin's rows the task keeps the one about the level normal to the edge, and
  // the one about up.
  work.rows = task.bearing && bearingEnd(foot) !== null && !launching(s, foot) ? rolledRows(foot) : null;
  if (task.bearing && foot.memory.rolled) {
    // Rolled, the ankle is held at that end's stop less the spare (the front's the dorsiflexion
    // stop, the heel's the plantar flexion stop), at the height's constant; pre-swinging, it goes
    // where the leg takes it.
    if (!lifting) {
      const stop = stopLessSpare(foot.chain[2]!.dofs[0]!.spec, foot.memory.rolled, BALANCE_ANKLE_SPARE);
      aimFreedom(s, foot, muscles, ahead, ankle, stop - muscles.angle(foot.memory.channels[ankle]!), seconds.height);
    }
  } else if (task.bearing && !pose && foot.memory.rolled === null && bearingEnd(foot) !== null) {
    // Standing on an end it was not rolled onto, a leg placed on its toes or a foot landed on an
    // end, the foot is brought flat: its ankle asked the dorsiflexion that lays the sole down
    // (`soleFlatTurn`): landed on its heel, at the swing's constant, as a person's forefoot is down a
    // tenth of a second after the heel lands (Perry 1992, "Gait Analysis", loading response), else at
    // the height's, the heel let down under the weight. Brought down at the height's, a foot landed
    // on its heel bore on it half a slow step, braking the walk; at the swing's, a leg placed on its
    // toes in a rise came down too fast to stand on. Left to the task, the turn about the edge is
    // free and the heel comes down only as the body's motion carries it.
    aimFreedom(s, foot, muscles, ahead, ankle, soleFlatTurn(foot), bearingEnd(foot) === "heel" ? seconds.swing : seconds.height);
  }
  work.patch = task.bearing ? bearingSole(foot, 1 - SOLE_MARGIN) : null;
  work.share = 1;
}

/**
 * `foot`'s leg's freedom `k` (of its channels) asked ahead of its task (`Limb.work.ahead`) to take up
 * `error` rad, critically damped at `seconds`, against its rate.
 */
function aimFreedom(
  s: CarryPiece, foot: FootState, muscles: MuscleReading, ahead: number[], k: number, error: number, seconds: number,
): void {
  const i = foot.memory.channels[k]!;
  const gain = damping(1 / seconds, s.work.dt);
  ahead[k] = gain.error * error - gain.rate * muscles.rate(i);
}

/**
 * Whether `foot`'s leg is about to swing or swinging with its sole still on the ground: the step's
 * swing is its own, and it is in the walk's double support before the lift (`SwingGoal.transfer`)
 * with the foot rolled onto its toes, or lifted with the ground still pressing the sole; or it is a
 * flying step's (`flyingStep`) bearing leg, folding in the flight (`foldFoot`) from a sole still down.
 */
function preswinging(s: CarryPiece, foot: FootState): boolean {
  const { reading, step } = s.state;
  const { underway } = step;
  if (underway.phase === "shift") {
    return underway.swing.foot === foot.name && (underway.swing.transfer ?? 0) > 0 && foot.memory.rolled !== null;
  }
  if (underway.phase !== "swing" || !underway.lifted || !reading.ends[foot.name]!.touching) return false;
  const folding = underway.flown && fliesOn(underway.swing);
  return underway.swing.foot === foot.name || folding;
}

/**
 * The stop of a foot's dorsiflexion (`spec`) toward the end `end` it rolls onto, less `spare`: the
 * front's the dorsiflexion stop, the heel's the plantar flexion stop.
 */
function stopLessSpare(spec: DofSpec, end: SoleEnd, spare: number): number {
  return end === "front" ? spec.max.value - spare : spec.min.value + spare;
}

/**
 * A planted-foot root pose, followed at its own response rather than by the walking pendulum; one
 * the balance cannot hold refused.
 */
export function holdPose(s: CarryPiece, goal: PosedGoal, pose: PosedGoal["pose"]): void {
  if (!Number.isFinite(pose.pitch) || !(pose.seconds > 0) || !Number.isFinite(pose.seconds)
    || goal.feet.length < 1 || goal.feet.length > 2 || (goal.feet.length === 2 && goal.feet[0] === goal.feet[1])
    || goal.feet.some((end) => !s.names.includes(end)) || goal.swing || goal.walk)
    throw new Error("a supported root pose requires a finite pitch, positive response and one or two planted feet");
  if (pose.anchors) for (const [end, anchor] of Object.entries(pose.anchors))
    if (!goal.feet.includes(end) || !anchor || anchor.position.length !== 3 || anchor.rotation.length !== 4
      || !anchor.position.every(Number.isFinite) || !anchor.rotation.every(Number.isFinite)
      || Math.abs(anchor.rotation.reduce((sum, v) => sum + v * v, 0) - 1) > 1e-8)
      throw new Error("a supported sole anchor requires a bearing foot, finite position and unit rotation");
  const { state, work, feet, pelvis } = s;
  const { reading } = state;
  const { aim, dt } = work;
  const n = 1 / pose.seconds;
  const gain = damping(n, dt);
  const bearing = goal.feet.length === feet.length ? feet : feet.filter(foot => goal.feet.includes(foot.name));
  readSupport(feet, bearing, reading.support);
  state.plan.on = false;
  state.plan.bearing = goal.feet;
  const c = reading.centre;
  const v = reading.velocity;
  const p = reading.support;
  const [x, z] = goal.centre ? withinSupport(pressureRegions(bearing), goal.centre[0], goal.centre[1], 0) : [p.x, p.z];
  approachToRef(s.scratch.p.set(x, p.y + work.height, z), c, v, n, dt, aim.centre);
  turnAboutToRef(Vector3.UpReadOnly, goal.heading, s.scratch.target);
  turnAboutToRef(s.scratch.wholeAxis.set(1, 0, 0), pose.pitch, s.scratch.footTurn);
  s.scratch.target.multiplyInPlace(s.scratch.footTurn).multiplyInPlace(pelvis.rest);
  turnToRef(pelvis.pose.rotation, s.scratch.target, pose.seconds, pelvis.body.angularVelocityToRef(s.scratch.pelvisSpin), dt, aim.spin);
  aim.on = true;
  for (const foot of bearing) {
    foot.memory.rolled = null;
    const task = work.tasks[feet.indexOf(foot)]!;
    motionAtToRef(foot.segment, foot.middle, task.linear, task.angular);
    const vy = task.linear.y;
    task.linear.scaleInPlace(-gain.decay);
    task.linear.y = gain.error * (p.y - foot.middle.y) - gain.rate * vy;
    task.angular.scaleInPlace(-gain.decay);
    const anchor = pose.anchors?.[foot.name];
    if (anchor) {
      motionAtToRef(foot.segment, foot.middle, s.scratch.v, s.scratch.pelvisSpin);
      approachToRef(s.scratch.p.set(...anchor.position), foot.middle, s.scratch.v, n, dt, task.linear);
      s.scratch.target.set(...anchor.rotation).multiplyInPlace(foot.segment.rest);
      turnToRef(foot.segment.pose.rotation, s.scratch.target, pose.seconds, s.scratch.pelvisSpin, dt, task.angular);
    }
    task.on = true;
    task.bearing = true;
    for (const i of foot.memory.channels) work.owned[i] = 1;
  }
}
