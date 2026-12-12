import type { BalanceGoal, BalanceReading, SwingGoal } from "./goal.ts";
import { Quaternion, Vector3 } from "../../core/math/vector.ts";
import { anglesOf, rotationOfToRef } from "../../core/bodies/build/joint-state.ts";
import { channelName, type MuscleReading } from "../../core/bodies/muscle/driver.ts";
import type { AssistReading } from "../../core/bodies/assist.ts";
import type { Limb } from "../bearing.ts";
import type { WholeBodyAsk } from "../solve.ts";
import { rotationAtToRef } from "../kinematics.ts";
import { SOLE_MARGIN, BALANCE_ANKLE_SPARE, BALANCE_KNEE_BEND, type BalanceTuning } from "./tuning.ts";
import { aimRecovery, catchStep, LEAST_HEIGHT, named, otherFoot, ownStep, paceToward, pendulumRate } from "./step.ts";
import {
  gravityOf, makeBalance, ownOf, recovering, type Balance, type StepUnderway, type Swinging, type Taken, type Whose,
} from "./state.ts";
import {
  type FootState, type SoleEnd,
  bearingEdge, bearingEnd, bearingOf, bearingSole, clearAcross, clearAlong, endPast, groundContact, landingHeading, landingHeight,
  legLength, lowestCorner, pivotWithin, pressureRegions, readSupport, rolledRows, soleFlatTurn, soleHeight, soleMiddleToRef, withinSupport,
} from "../support.ts";
import { angularMomentumToRef, massCentreToRef, motionAtToRef, pointOfToRef, turnOfToRef } from "../../core/bodies/read-motion.ts";
import { sin, cos, atan2, exp, sinh, cosh, hypot } from "../../core/math/real.ts";
import type { BearingEnd, DofSpec } from "../../core/bodies/spec/body.ts";
import { spinBetweenToRef, turnAboutToRef, turnBetweenToRef } from "../../core/math/turn.ts";
import { approachToRef, damping, turnToRef } from "../approach.ts";
import { swingBowToRef, swingPathToRef, swingProgressToRef } from "../swing-path.ts";
import { reachedHeight, swingShiftToRef } from "../swing-leg.ts";
import type { BuiltDof, ReadBody } from "../../core/bodies/read-body.ts";


/**
 * The share of a swing's time from which the ground meeting its sole lands it (`SwingGoal.early`):
 * before it, the foot is still leaving the ground.
 */
const LANDS_FROM = 0.8;

/** How far down the ground's normal at a sole is, as the cosine from up, for its meeting to land the swing: the floor, not a wall. */
const LANDED_NORMAL = 0.5;

/**
 * How fast a late foot goes on down past its place's height, m/s, and for how long at most, as a
 * share of the swing's time (`swingFoot`): a landing not met in as long again is given up, and the
 * foot stands where it is. Ended sooner, a swing short of the ground by a hand's breadth leaves a
 * foot in the air that the next weight shift hands the body to, or that the balance steps again at
 * once, and the body runs away step by step.
 */
const LATE_DESCENT = 0.3;
const LATE_MOST = 1;


/**
 * **Standing: the body carried by the legs, the feet where they are.** The balance plans its
 * centre of mass's way to the goal -- critically damped at a time constant (`BALANCE_SECONDS`),
 * toward a place the soles can hold (`withinSupport`), no higher than the legs reach with their
 * knees bent (`BALANCE_KNEE_BEND`) and no lower than they reach within their ankles' range
 * (`BALANCE_ANKLE_SPARE`) -- and each step asks for accelerations: the centre of mass's, the plan's
 * with its errors from the plan taken up at `BALANCE_TRACK`; the pelvis's turn toward upright at the
 * goal's heading, or through a recovery the facing it began at (`step.facing`); and each bearing
 * foot's, none, what motion it has damped out.
 *
 * **The legs give those by torque, through the whole body's floating-base dynamics**
 * (`BodyDynamics.root`): the whole-body solve (`solve.ts`, given the asks by `ask`), with the
 * balance's legs its limbs and their soles its patches (`aimLimb`). The root's six rows say what
 * wrench the ground must give for the body's accelerations. The ground's wrench is shared among
 * the bearing soles as nearly as a sole can give it (`shareGroundWrench`: no pull, the centre of
 * pressure on the sole, friction, twist), and where the soles cannot give it all, the root is
 * asked for the acceleration the wrench they can give makes: a body pushed past its feet is not
 * asked to stand. Every torque is given to the muscles as a torque source. Every inertia is the
 * body's own (`humanoidSpec`), and nothing conditions it.
 *
 * **A step** (`SwingGoal`) shifts the weight onto the other foot until the body's capture point is
 * over that sole, lifts the foot, and carries it on its path while the plan falls as an inverted
 * pendulum about a point of the bearing sole chosen to bring the capture point to the middle of the
 * balance the step lands in; the foot lands at the swing's end, and the balance holds the new feet.
 * The swinging foot is asked for its path's acceleration with its errors taken up at the swing's
 * constant, through the same inverse dynamics, no ground under it.
 *
 * The plan is what makes a move settle: the body tracks a path that is itself settled, rather than
 * chasing its goal from a velocity it reads a step late, which overshoots or coasts through the place.
 *
 * A torque past a muscle's strength is not given, and a body asked for more than its feet can take
 * tips or falls. With an assist (`Assist`) the root may be given what the soles miss, up to the
 * fight's ceiling; with none, nothing holds the body up that the legs' muscles do not.
 */
export interface BalanceControl {
  /**
   * Read the body: its centre of mass and velocity, and the soles of the last command's balance
   * feet, or all of them. A body reads this before its mind decides, so the mind's view is
   * this step's; `command` uses it.
   */
  read(): void;
  /**
   * Set `goal`'s aims from the last reading: the centre of mass's, the pelvis's turn's and each
   * stance leg's foot's accelerations. The stance legs' channels are marked in `owned`, for the
   * servo to leave. With no goal nothing is asked.
   */
  command(driver: MuscleReading, goal: BalanceGoal | null, dt: number): void;
  /**
   * The last command's asks as the whole-body solve takes them (`solveBody`, `solve.ts`): the
   * root's aims, each driven leg's task at its point, and the records the solve leaves what it
   * finds in; null if the balance asks nothing.
   */
  ask(driver: MuscleReading): WholeBodyAsk | null;
  /**
   * Forget the balance under way: nothing is driven or asked, no step is being taken, and the next
   * command begins from the body as it is. The steps counted stay.
   */
  reset(): void;
  /** Each channel the last command drove, 1, or 0. */
  readonly owned: Uint8Array;
  /** What the last reading and command found and asked. */
  readonly reading: BalanceReading;
  /** Its memory, whole (`BalanceState`, `src/core/state.ts`). */
  readonly state: object;
}


/**
 * The least time, s, a pivot is chosen for (`planAcross`): a phase whose time has run out is still
 * aimed, its pivot at the edge of what the ankles hold. A numeric setting.
 */
const PIVOT_FLOOR = 1e-3;

/**
 * The plan's acceleration across the ground (x, z) by the balance's phase, and the place it is
 * held toward, into the reading. `pendulum` is g over the plan's height.
 */
function planAcross(s: Balance, goal: BalanceGoal, balance: readonly FootState[], underway: StepUnderway, pendulum: number):
  [number, number] {
  const { plan, reading, step } = s.state;
  const { stepTuning } = s.work;
  const { seconds } = s.tuning;
  const { hipAt, progress, shiftWork, bow, path, along, accel } = s.scratch;
  const r = plan.at;
  const u = plan.velocity;
  const gain = damping(1 / seconds.across, s.work.dt);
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
    const from = underway.lifted ? step.from : foot.middle;
    pointOfToRef(hip.parent, hip.spec.centre.value, hipAt);
    swingBowToRef(
      from, swing.to, bearer.middle, bearer.ends.front.middle, bearer.ends.heel.middle,
      clearAlong(bearer, foot, stepTuning.clearance), clearAcross(foot, stepTuning.clearance), sideOf(foot, goal.heading), bow,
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
  // A place outside what the ankles can hold is taken at the nearest point that they can.
  const [gx, gz] = withinSupport(pressureRegions(balance), goal.centre?.[0] ?? reading.support.x, goal.centre?.[1] ?? reading.support.z, 0);
  reading.place.set(gx, 0, gz);
  return [gain.error * (gx - r.x) - gain.rate * u.x, gain.error * (gz - r.z) - gain.rate * u.z];
}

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
function heightLimits(s: Balance, goal: BalanceGoal, balance: readonly FootState[], underway: StepUnderway, pendulum: number):
  { high: number; floors: [FootState, number, SoleEnd][] } {
  const { feet } = s;
  const { plan, reading, step } = s.state;
  const { hipAt, ankleAt, kneeAt, shank, footTurn } = s.scratch;
  const r = plan.at;
  const u = plan.velocity;
  const c = reading.centre;
  let high = goal.height - plan.crouch;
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
  for (const foot of landing ? feet : balance) {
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
      const long = legLength(foot, BALANCE_KNEE_BEND);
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
 * backward.
 */
function rollFeet(
  s: Balance,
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
      trailing.memory.rolled = forward ? "front" : "heel";
    }
  }
}

/**
 * The weight shift before a step ends, and the foot lifts, once the body's capture point (Pratt et
 * al. 2006, "Capture point: a step toward humanoid push recovery", Humanoids) is over the bearing
 * sole: from there the body falls toward that foot, not away from it. A walk's double support ends
 * on its time once the bearing sole is on the ground: a step whose landing was given up in the air
 * (`LATE_MOST`) has the foot it lands on pressed down first, and a foot that lifted with none under
 * the body would drop the body's weight onto that sole at once.
 */
function shiftWeight(s: Balance, underway: StepUnderway, height: number, dt: number): void {
  const { reading, step } = s.state;
  if (underway.phase !== "shift") return;
  const { swing } = underway;
  const bearer = otherFoot(s.feet, swing.foot);
  // The foot lifts at its swing's first command (`swingFoot`).
  const lift = (): void => {
    step.underway = { phase: "swing", whose: underway.whose, swing, pivoted: underway.pivoted, lifted: false, time: 0, met: false };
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

/** The way to `foot`'s own side, unit, world x and z, facing `heading`. */
function sideOf(foot: FootState, heading: number): readonly [number, number] {
  const sign = foot.side === "right" ? 1 : -1;
  return [sign * cos(heading), -sign * sin(heading)];
}

/**
 * The turn `foot` lands with, world, into `out`: its reference-pose turn, turned about up by
 * `heading`, flat; and, with its leg leaning `lean` from the vertical as it lands (`SwingGoal.lean`,
 * ahead and out), turned from flat about its ankle's axes by what the ankle leaves short of flat
 * there (`rotationOfToRef`, `work` a scratch): a flat sole wants the ankle at the lean's angles,
 * plantar flexion with the ankle ahead of the hip and eversion with it out, each from the reference
 * pose by its bind. A foot stepping ahead lands on its heel, its ankle no further plantar flexed
 * than it stands, the toes up by the leg's lean; one stepping back, on its toes, the heel as high as
 * the dorsiflexion stop less `spare` leaves it; one stepping out, on its outer edge, as far as the
 * range less `spare` leaves it.
 */
function landingTurnToRef(
  foot: FootState,
  heading: number,
  lean: readonly [number, number] | undefined,
  spare: number,
  work: Quaternion,
  out: Quaternion,
): Quaternion {
  turnAboutToRef(Vector3.UpReadOnly, heading, out);
  if (lean) {
    const ankle = foot.chain[2]!;
    const [pitch, roll] = ankle.dofs;
    // What the range refuses of the angle a flat sole wants, in the constraint's measure.
    const refused = (dof: BuiltDof, wants: number): number => dof.sign * (wants - withinRange(dof.spec, spare, wants));
    // A step ahead lands on its heel, the ankle no further plantar flexed than it stands, as a
    // person's lands with the ankle about neutral (Perry 1992, "Gait Analysis", initial contact).
    const flat = -lean[0] - pitch!.spec.bind.value;
    const a = pitch!.sign * (flat - withinRange(pitch!.spec, spare, Math.max(flat, -pitch!.spec.bind.value)));
    const b = roll ? refused(roll, -lean[1] - roll.spec.bind.value) : 0;
    if (a !== 0 || b !== 0) out.multiplyInPlace(rotationOfToRef(ankle.axes, -a, -b, 0, work));
  }
  return out.multiplyInPlace(foot.segment.rest);
}

/** A joint's three angles, work for `ankleTurnToRef`; carries nothing between calls. */
const abc: [number, number, number] = [0, 0, 0];

/**
 * `turn`, a swinging foot's turn target, world, held within what its ankle's range less `spare`
 * gives with the shank turned as it is now, in place: the foot's rotation relative to the shank,
 * body frame, as `relativeRotationToRef` composes it with the target in the foot's place, its
 * angles about the ankle's axes (`anglesOf`) each held within its freedom's range, and the turn
 * recomposed (`rotationOfToRef`) when any was held. A swing's turn blends from the one the foot
 * left with to the landing's (`landingTurnToRef`), which is within the range as the leg lands;
 * under way the shank leans further than it lands leaning, most stepping back, where the knee
 * bent carries it far past the dorsiflexion stop: the foot rides the stop with its toes down
 * whatever is asked, and a path that lifts the sole the blend asks for, not the one the foot has,
 * lets the toes meet the ground before the landing and hold the foot short of it. The path lifts
 * the lowest corner of the turn held within the range (`soleDrop`, `swingFoot`); the foot is asked
 * the blend, whose turn the ankle takes as far as its range lets it: asked the held turn instead,
 * a leg stepping back fast hangs its foot on its toe tip, its shank leaning further the more the
 * knee bends under it, and never bears. `relative` and `inverse` are scratch.
 */
function ankleTurnToRef(foot: FootState, turn: Quaternion, spare: number, relative: Quaternion, inverse: Quaternion): Quaternion {
  const ankle = foot.chain[2]!;
  const shank = ankle.parent;
  // relative = shank.rest * shank^-1 * turn * foot.rest^-1 (`a.multiply(b)` applies b, then a).
  Quaternion.InverseToRef(shank.pose.rotation, inverse);
  shank.rest.multiplyToRef(inverse, relative);
  relative.multiplyInPlace(turn);
  Quaternion.InverseToRef(foot.segment.rest, inverse);
  relative.multiplyInPlace(inverse);
  anglesOf(relative, ankle.axes, abc);
  let clamped = false;
  for (let k = 0; k < ankle.dofs.length; k++) {
    const dof = ankle.dofs[k]!;
    const own = dof.sign * abc[k]!;
    const within = withinRange(dof.spec, spare, own);
    if (within !== own) {
      abc[k] = dof.sign * within;
      clamped = true;
    }
  }
  // A locked axis at a half turn has no rotation to recompose (`rotationOfToRef`): the target stands.
  if (!clamped || !(Math.abs(abc[0]) < Math.PI && Math.abs(abc[1]) < Math.PI && Math.abs(abc[2]) < Math.PI)) return turn;
  // turn = shank * shank.rest^-1 * relative * foot.rest, the composition undone.
  rotationOfToRef(ankle.axes, abc[0], abc[1], abc[2], relative);
  Quaternion.InverseToRef(shank.rest, inverse);
  shank.pose.rotation.multiplyToRef(inverse, turn);
  turn.multiplyInPlace(relative);
  return turn.multiplyInPlace(foot.segment.rest);
}

/** How far `foot`'s sole's lowest corner lies below the corners' middle, m, the foot turned by `turn` (world); `work` a scratch. */
function soleDrop(foot: FootState, turn: Quaternion, work: Vector3): number {
  let middle = 0;
  let lowest = Infinity;
  for (const corner of foot.sole) {
    const y = corner.applyRotationQuaternionToRef(turn, work).y;
    middle += y / foot.sole.length;
    if (y < lowest) lowest = y;
  }
  return middle - lowest;
}

/**
 * The swing: `swing`'s foot's sole carried along its path (`swingPathToRef`), its turn carried from
 * the one it left the ground with to its landing's, facing `heading` (`landingTurnToRef`); the step
 * ends as it lands (`SwingGoal.early`), once its sole has met the ground.
 */
function swingFoot(s: Balance, underway: Swinging, heading: number, dt: number): void {
  const { feet } = s;
  const { step } = s.state;
  const { tasks, stepTuning } = s.work;
  const { seconds } = s.tuning;
  const { sole, level, path, along, accel, turn, wholeAxis, progress, v, bow, swingTurn } = s.scratch;
  const { swing } = underway;
  const bearer = otherFoot(feet, swing.foot);
  const foot = named(feet, swing.foot);
  soleMiddleToRef(foot, sole);
  const down = soleOnGround(s, foot);
  const met = underway.lifted && underway.time + dt >= LANDS_FROM * swing.seconds && down;
  if (!underway.lifted) {
    underway.lifted = true;
    underway.met = false;
    underway.pivoted = false;
    underway.time = 0;
    step.from.copyFrom(sole);
    step.lift.copyFrom(foot.segment.pose.rotation);
    step.drop = soleDrop(foot, step.lift, v);
  }
  if (met) underway.met = true;
  // It lands facing the heading, on its heel stepping ahead (`landingTurnToRef`). (Held at the
  // turn it left with, a foot's yaw drifts step by step.)
  landingTurnToRef(foot, heading, swing.lean, BALANCE_ANKLE_SPARE, s.scratch.footTurn, level);
  underway.time += dt;
  const tau = Math.min(1, underway.time / swing.seconds);
  const from = step.from;
  const T = swing.seconds;
  // Past its time, a foot that has not met the ground goes on down until it meets it.
  const late = underway.met ? 0 : Math.min(Math.max(underway.time - swing.seconds, 0), LATE_MOST * swing.seconds);
  // Along its path (`swingPathToRef`) by its progress, bowed clear of the bearing sole (`swingBowToRef`).
  swingProgressToRef(tau, progress);
  const eased = progress.x;
  const ds = progress.y / T;
  const dds = progress.z / (T * T);
  swingBowToRef(
    from, swing.to, bearer.middle, bearer.ends.front.middle, bearer.ends.heel.middle,
    clearAlong(bearer, foot, stepTuning.clearance), clearAcross(foot, stepTuning.clearance), sideOf(foot, heading), bow,
  );
  swingPathToRef(from, swing.to, swing.lift, bow, tau, T, eased, ds, dds, path, along, accel, progress);
  path.y -= LATE_DESCENT * late;
  if (late > 0) along.y -= LATE_DESCENT;
  turnBetweenToRef(step.lift, level, eased, swingTurn);
  // The turn the foot can have now (`ankleTurnToRef`), whose drop the path lifts.
  const { ankleHeld, ankleRelative, ankleInverse } = s.scratch;
  const allowed = ankleTurnToRef(foot, ankleHeld.copyFrom(swingTurn), BALANCE_ANKLE_SPARE, ankleRelative, ankleInverse);
  // The path is the sole's lowest corner's, from where it was as the foot left to the ground the
  // foot last stood on (`FootMemory.ground`) where it lands: its middle goes higher by what its
  // turn drops a corner below it, so a foot leaving or landing pitched neither jumps nor digs in.
  // The corner's way starts where the corner was, not where a flat sole's would be under the
  // middle the foot left at: from there, a foot that left standing on its toes, as one stepping
  // back lands, lands its toes as high again, and higher each step.
  // The path's rate carries these terms' rates too, the turn's drop's over the last command: without
  // it, the leg follows a corner dropping under way a swing's constant late, and low.
  const drop = soleDrop(foot, allowed, v);
  const dropLift = soleDrop(foot, step.lift, v);
  const descent = foot.memory.ground - (from.y - dropLift);
  path.y += drop - dropLift + eased * descent;
  along.y += (drop - step.drop) / dt + ds * descent;
  accel.y += dds * descent;
  step.drop = drop;
  const settle = seconds.swing;
  spinBetweenToRef(foot.segment.pose.rotation, swingTurn, settle, turn);
  // The whole turn from lift to landing, world, as its axis times its angle: the path's turn goes
  // about its axis at its angle times the path's rate.
  spinBetweenToRef(step.lift, level, 1, wholeAxis);
  // The path's acceleration, and its errors in place and speed taken up critically damped at the
  // swing's constant; its turn's likewise, with the turn's own rate and acceleration: damping
  // alone lags a turn by twice its rate times the swing's constant, and a foot turning over a
  // swing lands off the heading.
  const task = tasks[feet.indexOf(foot)]!;
  const gain = damping(1 / settle, dt);
  motionAtToRef(foot.segment, sole, task.linear, task.angular);
  task.linear.set(accel.x + gain.error * (path.x - sole.x) + gain.rate * (along.x - task.linear.x),
    accel.y + gain.error * (path.y - sole.y) + gain.rate * (along.y - task.linear.y),
    accel.z + gain.error * (path.z - sole.z) + gain.rate * (along.z - task.linear.z));
  // `turn` is the steady spin closing the turn in `settle`: times `settle`, the turn's angle.
  task.angular.scaleInPlace(-gain.rate).addInPlace(turn.scale(gain.error * settle)).addInPlace(wholeAxis.scale(dds + gain.rate * ds));
  task.on = true;
  task.bearing = false;
  for (const i of foot.memory.channels) s.work.owned[i] = 1;
  if (met && swing.early === true || tau >= 1 && underway.met || late >= LATE_MOST * swing.seconds) {
    step.underway = { phase: "stand", whose: underway.whose, swing };
  }
}

/**
 * Each foot's leg's channels, found once the driver's are known, and the record of those driven: each
 * found where it is not, the channels in the feet's memory, which a load of a save made before the
 * first command empties, the record in the command's work, which no load touches.
 */
function bindChannels(s: Balance, muscles: MuscleReading): void {
  const { work } = s;
  if (work.owned.length !== muscles.channels.length) work.owned = new Uint8Array(muscles.channels.length);
  for (const foot of s.feet) {
    if (foot.memory.channels.length > 0) continue;
    foot.memory.channels = foot.chain.flatMap((joint) => joint.dofs.map((_, k) => muscles.channel(channelName(joint, k))));
  }
}

/** Whether `goal` leaves the balance `s` to step of itself: it stands on all its feet and asks for no step. */
function stepsOfItself(s: Balance, goal: BalanceGoal | null): goal is BalanceGoal {
  return !!goal && s.feet.every((foot) => goal.feet.includes(foot.name)) && !goal.swing;
}

/**
 * The step this command takes: a catch of a push under way (`catchStep`), or the goal's, or the
 * balance's own (`ownStep`), or none. A swing unlike the last starts a step, at its weight shift or,
 * asked to, at its swing; one like it goes on, or stays taken.
 */
function chooseStep(s: Balance, goal: BalanceGoal | null): StepUnderway {
  const { step } = s.state;
  const underway = step.underway;
  const catching = underway.phase !== "stand" && underway.whose === "catch";
  const caught = goal && !catching ? catchStep(s) : null;
  const asked = goal?.swing ?? null;
  // Whose a stand is where no step is taken: a recovery's facing is held until a walk's step follows.
  let stands: Whose | null = null;
  let taken: Taken | null;
  if (goal && underway.phase !== "stand" && underway.whose === "catch") {
    // A catch runs to its landing, re-aimed on the way.
    aimRecovery(s);
    taken = { whose: underway.whose, swing: underway.swing };
  } else if (caught) taken = { whose: "catch", swing: caught };
  else if (stepsOfItself(s, goal)) {
    taken = ownStep(s, { heading: goal.heading, hip: goal.height - s.rise, halted: goal.halt === true, walk: goal.walk });
    stands = step.underway.whose;
  } else {
    // A requested step uses its goal's heading, independent of the last catch's facing.
    taken = asked ? { whose: "asked", swing: asked } : null;
    step.stride = null;
    step.striding = null;
  }
  const now = step.underway;
  if (!taken) step.underway = { phase: "stand", whose: stands, swing: null };
  else if (!sameSwing(taken.swing, now.swing)) {
    step.underway = taken.swing.shift === false
      ? { phase: "swing", whose: taken.whose, swing: taken.swing, pivoted: false, lifted: false, time: 0, met: false }
      : { phase: "shift", whose: taken.whose, swing: taken.swing, pivoted: false, held: 0, off: Infinity };
  } else now.whose = taken.whose;
  return step.underway;
}

/**
 * The feet of the balance `s` that bear the body: the goal's, but for a foot that is swinging; a foot
 * to swing that has not yet lifted bears with them all, since it shifts the weight off itself
 * (`SwingGoal.shift`).
 */
function bearerOf(s: Balance, goal: BalanceGoal | null, underway: StepUnderway): readonly BearingEnd[] {
  if (!goal) return [];
  if (underway.phase === "swing") return goal.feet.filter((end) => end !== underway.swing.foot);
  const { swing } = underway;
  return swing && !goal.feet.includes(swing.foot) ? s.names : goal.feet;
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
  s: Balance,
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
  const [ax, az] = planAcross(s, goal, balance, underway, pendulum);
  // Where the ceiling and a floor disagree, the ankle's stop is the harder limit.
  const limits = heightLimits(s, goal, balance, underway, pendulum);
  rollFeet(s, balance, underway, limits.floors, limits.high);
  let low = -Infinity;
  for (const [foot, floor] of limits.floors) if (!foot.memory.rolled) low = Math.max(low, floor);
  const high = Math.max(limits.high, low);
  const gain = damping(1 / seconds.height, dt);
  const ay = gain.error * (high - r.y) - gain.rate * u.y;
  const m = plan.missed;
  const over = 1 / s.parts().mass;
  u.addInPlaceFromFloats((ax - m.x * over) * dt, (ay - m.y * over) * dt, (az - m.z * over) * dt);
  r.addInPlace(u.scale(dt));
  reading.plan.copyFrom(r);
  reading.planVelocity.copyFrom(u);
  return [ax, ay, az];
}

/**
 * The root's aims. Its angular acceleration: toward upright at `heading`, critically damped at the
 * turn's constant (`turnToRef`). The centre of mass's: the plan's (`planned`),
 * its errors from the plan taken up critically damped at the rate `e`, one over `BALANCE_TRACK`.
 * `height` is the centre of mass's over the stance soles.
 */
function aimRoot(s: Balance, heading: number, planned: readonly [number, number, number], height: number, e: number): void {
  const { pelvis } = s;
  const { plan, reading } = s.state;
  const { aim } = s.work;
  const { seconds } = s.tuning;
  const { target, pelvisSpin } = s.scratch;
  const r = plan.at;
  const u = plan.velocity;
  const c = reading.centre;
  const vel = reading.velocity;
  const [ax, ay, az] = planned;
  turnAboutToRef(Vector3.UpReadOnly, heading, target).multiplyInPlace(pelvis.rest);
  const dt = s.work.dt;
  const gain = damping(e, dt);
  turnToRef(pelvis.pose.rotation, target, seconds.turn, pelvis.body.angularVelocityToRef(pelvisSpin), dt, aim.spin);
  aim.centre.set(ax + gain.error * (r.x - c.x) + gain.rate * (u.x - vel.x), ay + gain.error * (r.y - height) + gain.rate * (u.y - vel.y),
    az + gain.error * (r.z - c.z) + gain.rate * (u.z - vel.z));
  aim.on = true;
}

/** Each of `balance`'s feet held still where it bears, what motion it has damped out at the rate `e`. */
function holdBalance(s: Balance, balance: readonly FootState[], e: number): void {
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
    task.on = true;
    task.bearing = true;
    for (const i of foot.memory.channels) s.work.owned[i] = 1;
  }
}

/**
 * The lever a missed moment of the ground's wrench is weighed against a missed force at
 * (`shareGroundWrench`): the height of the root's centre, where the wrench is taken, over the
 * soles, at least a sole's half-length. A moment the soles miss is a force they miss at the
 * root's height, the lever the wrench's geometry gives; no fixed lever serves both humans better.
 */
function leverOf(s: Balance, height: number): number {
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
function aimLimb(s: Balance, foot: FootState, limb: Limb, muscles: MuscleReading): void {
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
    if (lifting && (underway.phase !== "swing" || !underway.lifted || flexed < stepTuning.preswing.knee)) {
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
  work.rows = task.bearing && bearingEnd(foot) !== null ? rolledRows(foot) : null;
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

/** What `contactsOf` is asked for when only the ground is wanted. */
const groundOnly = (other: unknown): boolean => other === null;

/**
 * `foot`'s leg's freedom `k` (of its channels) asked ahead of its task (`Limb.work.ahead`) to take up
 * `error` rad, critically damped at `seconds`, against its rate.
 */
function aimFreedom(s: Balance, foot: FootState, muscles: MuscleReading, ahead: number[], k: number, error: number, seconds: number): void {
  const i = foot.memory.channels[k]!;
  const gain = damping(1 / seconds, s.work.dt);
  ahead[k] = gain.error * error - gain.rate * muscles.rate(i);
}

/**
 * Whether `foot`'s leg is about to swing or swinging with its sole still on the ground: the step's
 * swing is its own, and it is in the walk's double support before the lift (`SwingGoal.transfer`)
 * with the foot rolled onto its toes, or lifted with the ground still pressing the sole.
 */
function preswinging(s: Balance, foot: FootState): boolean {
  const { reading, step } = s.state;
  const { underway } = step;
  if (underway.phase === "shift") {
    return underway.swing.foot === foot.name && (underway.swing.transfer ?? 0) > 0 && foot.memory.rolled !== null;
  }
  return underway.phase === "swing" && underway.swing.foot === foot.name && underway.lifted && reading.ends[foot.name]!.touching;
}

/** Whether the ground pushed on `foot` in the last step, from below (`LANDED_NORMAL`). */
function soleOnGround(s: Balance, foot: FootState): boolean {
  for (const part of foot.contactParts) if (part.chain.every(joint => joint.attached())
    && s.built.physics.contactsOf(part.segment.body, groundOnly).some(c => groundContact(c, LANDED_NORMAL))) return true;
  return false;
}

/** An articulated foot's bearing contact height; a rigid sole retains its geometric reading. */
function soleGroundHeight(s: Balance, foot: FootState): number {
  if (foot.contactParts.length === 1) return lowestCorner(foot);
  let height = Infinity;
  for (const part of foot.contactParts) if (part.chain.every(joint => joint.attached()))
    for (const contact of s.built.physics.contactsOf(part.segment.body, groundOnly))
      if (groundContact(contact, LANDED_NORMAL)) height = Math.min(height, contact.point[1]);
  return height === Infinity ? lowestCorner(foot) : height;
}

/** Nothing is driven and nothing asked: where every command begins, and what a reset leaves. */
function askNothing(s: Balance): void {
  const { state, work } = s;
  const { reading } = state;
  work.owned.fill(0);
  work.aim.on = false;
  state.plan.missed.copyFrom(reading.shortfall.force).subtractInPlace(state.helped.force);
  reading.shortfall.force.setAll(0);
  reading.shortfall.moment.setAll(0);
  for (const foot of s.feet) {
    const asked = reading.ends[foot.name]!.asked;
    asked.force.setAll(0);
    asked.moment.setAll(0);
  }
  state.helped.force.setAll(0);
  state.helped.moment.setAll(0);
  for (const task of work.tasks) task.on = false;
}

/** What the step under way publishes (`BalanceReading.phase`, `own`). */
function publish(s: Balance): void {
  const { reading, step } = s.state;
  reading.phase = step.underway.phase;
  reading.own = ownOf(step.underway);
}

/** `value` within `spec`'s range less `spare` at each end; the range's middle where that leaves none. */
function withinRange(spec: DofSpec, spare: number, value: number): number {
  const low = spec.min.value + spare;
  const high = spec.max.value - spare;
  return low > high ? (low + high) / 2 : value < low ? low : value > high ? high : value;
}

/**
 * The stop of a foot's dorsiflexion (`spec`) toward the end `end` it rolls onto, less `spare`: the
 * front's the dorsiflexion stop, the heel's the plantar flexion stop.
 */
function stopLessSpare(spec: DofSpec, end: SoleEnd, spare: number): number {
  return end === "front" ? spec.max.value - spare : spec.min.value + spare;
}

export function balanceControl(built: ReadBody, tuning: BalanceTuning, assist: AssistReading | null): BalanceControl {
  const s = makeBalance(built, tuning, assist);
  return {
    reset() {
      const { state } = s;
      const { step } = state;
      askNothing(s);
      state.plan.on = false;
      s.work.pose = null;
      state.plan.bearing = null;
      step.stride = null;
      step.striding = null;
      state.pace[0] = 0;
      state.pace[1] = 0;
      step.underway = { phase: "stand", whose: null, swing: null };
      step.facing = null;
      publish(s);
      for (const foot of s.feet) foot.memory.rolled = null;
    },
    get owned() { return s.work.owned; },
    reading: s.state.reading,
    state: s.state,
    ask(muscles) {
      const { aim } = s.work;
      if (!aim.on) return null;
      s.feet.forEach((foot, f) => { if (s.limbs[f]!.task.on) aimLimb(s, foot, s.limbs[f]!, muscles); });
      s.ask.lever = leverOf(s, muscles.dynamics.root.centre[1]);
      return s.ask;
    },
    read() {
      const { feet, pelvis } = s;
      const { segments, mass } = s.parts();
      const { reading } = s.state;
      const { p, v, turn, target, whole } = s.scratch;
      massCentreToRef(segments, mass, reading.centre, p, reading.velocity);
      angularMomentumToRef(segments, reading.centre, reading.velocity, reading.momentum, p, v, turn, target);
      for (const foot of feet) {
        const hip = foot.chain[0]!;
        pointOfToRef(hip.parent, hip.spec.centre.value, foot.memory.hip).subtractInPlace(reading.centre);
      }
      // The reference pose faces +z: its forward, turned as the pelvis has turned since.
      p.set(0, 0, 1).applyRotationQuaternionToRef(turnOfToRef(pelvis, whole), p);
      reading.facing = atan2(p.x, p.z);
      const on = s.state.plan.bearing;
      readSupport(feet, on ? feet.filter((foot) => on.includes(foot.name)) : feet, reading.support);
      for (const foot of feet) {
        const end = reading.ends[foot.name]!;
        end.touching = soleOnGround(s, foot);
        if (end.touching) foot.memory.ground = soleGroundHeight(s, foot);
      }
    },
    command(muscles, goal, dt) {
      commandStep(s, muscles, goal, dt);
      publish(s);
    },
  };
}

/** One command of balance (`BalanceControl.command`), its step under way left to be published. */
function commandStep(s: Balance, muscles: MuscleReading, goal: BalanceGoal | null, dt: number): void {
  const { feet, state, work } = s;
  const { reading, plan, step } = state;
  work.dt = dt;
  bindChannels(s, muscles);
  askNothing(s);
  work.stepTuning = goal?.step ?? s.tuning.step;
  work.pose = goal?.pose ?? null;
  if (goal?.pose) {
    if (!Number.isFinite(goal.pose.pitch) || !(goal.pose.seconds > 0) || !Number.isFinite(goal.pose.seconds)
      || goal.feet.length < 1 || goal.feet.length > 2 || (goal.feet.length === 2 && goal.feet[0] === goal.feet[1])
      || goal.feet.some((end) => !s.names.includes(end)) || goal.swing || goal.walk)
      throw new Error("a supported root pose requires a finite pitch, positive response and one or two planted feet");
    if (goal.pose.anchors) for (const [end, anchor] of Object.entries(goal.pose.anchors))
      if (!goal.feet.includes(end) || !anchor || anchor.position.length !== 3 || anchor.rotation.length !== 4
        || !anchor.position.every(Number.isFinite) || !anchor.rotation.every(Number.isFinite)
        || Math.abs(anchor.rotation.reduce((sum, v) => sum + v * v, 0) - 1) > 1e-8)
        throw new Error("a supported sole anchor requires a bearing foot, finite position and unit rotation");
    holdPose(s, goal, goal.pose);
    return;
  }
  for (const foot of feet) foot.memory.lifted = reading.ends[foot.name]!.touching ? 0 : foot.memory.lifted + dt;
  // Halted, the pace is nought within the step, whatever walk is asked, as if the gait's acceleration had no bound.
  const ownWalk = stepsOfItself(s, goal) && !goal!.halt ? goal!.walk : null;
  paceToward(s, ownWalk, goal?.heading ?? 0, (goal?.height ?? 0) - s.rise, goal?.halt ? Infinity : dt);
  const underway = chooseStep(s, goal);
  const bearing = bearerOf(s, goal, underway);
  if (!goal || !plan.bearing || bearing.length !== plan.bearing.length || bearing.some((end) => !plan.bearing!.includes(end))) {
    plan.on = false;
  }
  plan.bearing = goal ? bearing : null;
  const balance = feet.filter((foot) => bearing.includes(foot.name));
  if (!goal || balance.length === 0) return;
  readSupport(feet, balance, reading.support);
  const c = reading.centre;
  const vel = reading.velocity;
  const g = gravityOf(s);
  const height = c.y - reading.support.y;
  // The plan is the body's: one gone from it by more than a leg's whole length, which no balance
  // reaches, is begun again from the body.
  if (!plan.on || hypot(plan.at.x - c.x, plan.at.y - height, plan.at.z - c.z) > legLength(balance[0]!, null)) {
    plan.at.set(c.x, height, c.z);
    plan.velocity.copyFrom(vel);
    plan.on = true;
  }
  // The pendulum is the plan's as this step finds it, before the plan goes on.
  const pendulum = g / Math.max(plan.at.y, LEAST_HEIGHT);
  const planned = advancePlan(s, goal, balance, underway, pendulum, dt);
  shiftWeight(s, underway, height, dt);
  const e = 1 / s.tuning.track;
  // A recovery is aimed facing the way the pelvis faces as it begins (`recoveryStep`), and the
  // pelvis holds that facing until a walk's step follows: a pelvis that turns on toward the
  // heading under a catch turns the landing it chose out from under the body, and the feet cross.
  if (recovering(step.underway)) step.facing ??= reading.facing;
  else step.facing = null;
  const heading = step.facing ?? goal.heading;
  aimRoot(s, heading, planned, height, e);
  holdBalance(s, balance, e);
  // A step lands facing the heading as far as the bearing foot's hip lets the pelvis turn over it
  // (`landingHeading`): a turn past that is taken step by step.
  const swinging = step.underway;
  if (swinging.phase === "swing") swingFoot(s, swinging, landingHeading(otherFoot(feet, swinging.swing.foot), heading), dt);
}

/** A planted-foot root pose, followed at its own response rather than by the walking pendulum. */
function holdPose(s: Balance, goal: BalanceGoal, pose: NonNullable<BalanceGoal["pose"]>): void {
  const { state, work, feet, pelvis } = s;
  const { reading } = state;
  const { aim, dt } = work;
  const n = 1 / pose.seconds;
  const gain = damping(n, dt);
  const bearing = goal.feet.length === feet.length ? feet : feet.filter(foot => goal.feet.includes(foot.name));
  readSupport(feet, bearing, reading.support);
  state.plan.on = false;
  state.plan.bearing = goal.feet;
  state.step.underway = { phase: "stand", whose: null, swing: null };
  state.step.stride = null;
  state.step.striding = null;
  state.pace.fill(0);
  const c = reading.centre;
  const v = reading.velocity;
  const p = reading.support;
  const [x, z] = goal.centre ? withinSupport(pressureRegions(bearing), goal.centre[0], goal.centre[1], 0) : [p.x, p.z];
  approachToRef(s.scratch.p.set(x, p.y + goal.height, z), c, v, n, dt, aim.centre);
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

/** Whether two swings are the same step. */
function sameSwing(a: SwingGoal, b: SwingGoal | null): boolean {
  return b !== null && a.foot === b.foot && a.to[0] === b.to[0] && a.to[1] === b.to[1] && a.seconds === b.seconds
    && a.lift === b.lift && (a.shift ?? true) === (b.shift ?? true);
}
