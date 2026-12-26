/**
 * **Swing**, the third of balance's four pieces: the foot of the step under way carried from where
 * it left the ground to its landing, along its path, turned to land flat and facing the heading.
 */
import { Quaternion, Vector3 } from "../../core/math/vector.ts";
import { anglesOf, rotationOfToRef } from "../../core/bodies/build/joint-state.ts";
import type { BuiltDof } from "../../core/bodies/read-body.ts";
import type { DofSpec } from "../../core/bodies/spec/body.ts";
import { sin, cos } from "../../core/math/real.ts";
import { spinBetweenToRef, turnAboutToRef, turnBetweenToRef } from "../../core/math/turn.ts";
import { motionAtToRef } from "../../core/bodies/read-motion.ts";
import { damping } from "../approach.ts";
import { clearAcross, clearAlong, soleMiddleToRef, type FootState } from "../support.ts";
import { swingBowToRef, swingPathToRef, sinceLifted, swingWayToRef, wholeSeconds, type SwingBow } from "../swing-path.ts";
import { soleOnGround } from "./sense.ts";
import { FLIGHT_SECONDS, fliesOn, named, otherFoot, raibertGain, runGoes } from "./step.ts";
import { BALANCE_ANKLE_SPARE, RUN_BRAKE, RUN_HOLD, RUN_SPRING } from "./tuning.ts";
import { gravityOf, type BalanceBody, type BalanceState, type BalanceWork, type Swinging } from "./state.ts";

/**
 * The share of a swing's time from which the ground meeting its sole lands it (`SwingGoal.early`):
 * before it, the foot is still leaving the ground.
 */
const LANDS_FROM = 0.8;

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
 * How far under the floor a flying swing brought down at its rate (`StepTuning.sinks`) is aimed by its step's end at the
 * least, m, so that the leg is still led onto the ground as the step ends: flying's own aim lies some 12 cm under it.
 */
const LANDING_LEAD = 0.05;

/** The way to `foot`'s own side, unit, world x and z, facing `heading`. */
function sideOf(foot: FootState, heading: number): readonly [number, number] {
  const sign = foot.side === "right" ? 1 : -1;
  return [sign * cos(heading), -sign * sin(heading)];
}

/** The bow of `foot`'s swing `from` where it left the ground `to` its landing, clear of `bearer`'s sole (`swingBowToRef`), into `out`. */
export function bowPast(
  foot: FootState, bearer: FootState, from: Vector3, to: readonly [number, number], clearance: number, heading: number, out: SwingBow,
): void {
  swingBowToRef(
    from, to, bearer.middle, bearer.ends.front.middle, bearer.ends.heel.middle,
    clearAlong(bearer, foot, clearance), clearAcross(foot, clearance), sideOf(foot, heading), out,
  );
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
 * A flying step's trailing foot in flight (`StepState.aloft`): its sole drawn up to its shank's length over the ground it
 * left, the knee folded, carried on with the body behind its centre by what the body goes in a flight (`FLIGHT_SECONDS`),
 * taken up critically damped at the swing's constant, its turn held; its swing's time goes on from its take-off, where its
 * path begins (`FootMemory.left`). Held where it left the ground, the foot was left far behind, and its swing through
 * pitched the trunk back onto the bearing hip's stop.
 */
export function foldFoot(body: BalanceBody, state: BalanceState, aloft: Swinging, work: BalanceWork, dt: number): void {
  const { sole } = body.scratch;
  const foot = named(body.feet, aloft.swing.foot);
  soleMiddleToRef(foot, sole);
  if (!aloft.lifted) {
    aloft.lifted = true;
    foot.memory.left.copyFrom(sole);
    foot.memory.leftTurn.copyFrom(foot.segment.pose.rotation);
    foot.memory.drop = soleDrop(foot, foot.memory.leftTurn, body.scratch.v);
  }
  aloft.time += dt;
  const task = work.tasks[body.feet.indexOf(foot)]!;
  const gain = damping(1 / body.tuning.seconds.swing, dt);
  motionAtToRef(foot.segment, sole, task.linear, task.angular);
  const { centre: c, velocity: v } = state.reading;
  task.linear.set(gain.error * (c.x - v.x * FLIGHT_SECONDS - sole.x) + gain.rate * (v.x - task.linear.x),
    gain.error * (foot.memory.ground + foot.lengths[1]! - sole.y) - gain.rate * task.linear.y,
    gain.error * (c.z - v.z * FLIGHT_SECONDS - sole.z) + gain.rate * (v.z - task.linear.z));
  task.angular.scaleInPlace(-gain.rate);
  task.on = true;
  task.bearing = false;
  for (const i of foot.memory.channels) work.owned[i] = 1;
}

/**
 * **The swing**: the step under way's foot's sole carried along its path (`swingPathToRef`), its turn
 * carried from the one it left the ground with (`FootMemory.leftTurn`) to its landing's, facing `heading`
 * (`landingTurnToRef`), into its leg's task and the channels driven (`work`); a flying step's (`flyingStep`) held, from its
 * bearer's take-off, where it lands for the body's spring, from what balance remembers (`state`). Whether the step has ended:
 * as it lands (`SwingGoal.early`), once its sole has met the ground, or late; a flying step's as it meets the ground flown.
 */
export function swingFoot(
  body: BalanceBody, state: BalanceState, underway: Swinging, work: BalanceWork, heading: number, dt: number,
): boolean {
  const { feet } = body;
  const { tasks, stepTuning } = work;
  const { seconds } = body.tuning;
  const { sole, level, path, along, accel, turn, wholeAxis, progress, v, bow, swingTurn } = body.scratch;
  const { swing } = underway;
  const bearer = otherFoot(feet, swing.foot);
  const foot = named(feet, swing.foot);
  const { memory } = foot;
  soleMiddleToRef(foot, sole);
  const down = soleOnGround(body, foot);
  const flies = fliesOn(swing);
  const met = underway.lifted && (underway.time + dt >= LANDS_FROM * swing.seconds || flies && underway.flown) && down;
  if (!underway.lifted) {
    underway.lifted = true;
    underway.met = false;
    underway.pivoted = false;
    underway.time = 0;
    memory.left.copyFrom(sole);
    memory.leftTurn.copyFrom(foot.segment.pose.rotation);
    memory.drop = soleDrop(foot, memory.leftTurn, v);
    underway.flew = state.plan.flew;
  }
  if (met) underway.met = true;
  // It lands facing the heading, on its heel stepping ahead (`landingTurnToRef`). (Held at the
  // turn it left with, a foot's yaw drifts step by step.)
  landingTurnToRef(foot, heading, swing.lean, BALANCE_ANKLE_SPARE, body.scratch.footTurn, level);
  underway.time += dt;
  const T = wholeSeconds(swing);
  const tau = Math.min(1, sinceLifted(swing, underway.time) / T);
  // Landing on the body's way down (`StepTuning.sinks`), a flying swing's whole way, forward and up, is over by its
  // bearer's take-off, as long before its own end as the body's last flight lasted as it lifted (`Swinging.flew`), no
  // longer than its step plans: it runs `quick` times as fast, its sole placed and down by then. Before he has flown, as fast
  // as it was; a flight ending under way changes the next swing, never this one.
  const landing = fliesOn(swing) ? stepTuning.sinks : undefined;
  const flight = landing && fliesOn(swing) ? Math.min(underway.flew, swing.flight ?? FLIGHT_SECONDS) : 0;
  const placed = Math.max(T - flight, dt);
  const quick = T / placed;
  const lifting = landing ? Math.min(1, quick * tau) : tau;
  const from = memory.left;
  // Past its time, a foot that has not met the ground goes on down until it meets it.
  const late = underway.met ? 0 : Math.min(Math.max(underway.time - swing.seconds, 0), LATE_MOST * swing.seconds);
  // Along its path (`swingPathToRef`) by its progress (`swingWayToRef`: a launched swing's from where
  // its launch left it), bowed clear of the bearing sole (`swingBowToRef`).
  swingWayToRef(swing, landing ? quick * sinceLifted(swing, underway.time) - sinceLifted(swing, 0) : underway.time, progress);
  const eased = progress.x;
  const ds = landing ? quick * progress.y : progress.y;
  const dds = landing ? quick * quick * progress.z : progress.z;
  bowPast(foot, bearer, from, swing.to, stepTuning.clearance, heading, bow);
  swingPathToRef(from, swing.to, swing.lift, bow, lifting, placed, eased, ds, dds, path, along, accel, progress);
  path.y -= LATE_DESCENT * late;
  if (late > 0) along.y -= LATE_DESCENT;
  turnBetweenToRef(memory.leftTurn, level, eased, swingTurn);
  // The turn the foot can have now (`ankleTurnToRef`), whose drop the path lifts.
  const { ankleHeld, ankleRelative, ankleInverse } = body.scratch;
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
  const dropLift = soleDrop(foot, memory.leftTurn, v);
  const descent = foot.memory.ground - (from.y - dropLift);
  // A flying step's foot comes down late: by the square of its way, so that it is still high as it swings forward.
  const share = flies ? eased * eased : eased;
  const rate = flies ? 2 * eased : 1;
  path.y += drop - dropLift + share * descent;
  along.y += (drop - memory.drop) / dt + rate * ds * descent;
  accel.y += ((flies ? 2 * ds * ds : 0) + rate * dds) * descent;
  // A flying swing, from its bearer's take-off (`Swinging.flown`), holds its sole at the spring's reach from the centre
  // (`PlanState.reach`) at its neutral point, half the spring's bounce (`RUN_SPRING.seconds`) of the body's velocity ahead and
  // across, short of it by what the speed should gain or past it by what it should lose (`raibertGain`, `runGoes`), moving
  // with the body (Raibert 1986): the stance begins when the ground meets it. Held while its bearer still bore, the swing leg
  // was braked against the ground, and the body ran slower. One slowing (a stop's braking stance, `RUN_BRAKE`) whose bearer
  // has not taken off as the body comes down past the spring's neutral point over the bearing sole gets no flight: it is held
  // from there as from a take-off, and lands. Coming down late for a flight, it stood off the ground while the bearing leg slid
  // out behind and the body sank; held so not slowing too, it landed early in the run's start, which covered less. Past
  // `RUN_HOLD` of its way it is held as well, its bearer taken off or not: held from its take-off alone, it came down too late
  // to run fast. A stop's swing lands further ahead still (`RUN_BRAKE.land`), past the leg's half reach.
  const { reading } = state;
  const striding = state.step.striding;
  const slowing = (striding ? striding[0] * sin(heading) + striding[1] * cos(heading) : 0)
    < reading.velocity.x * sin(heading) + reading.velocity.z * cos(heading);
  const sank = flies && slowing && !underway.flown && reading.velocity.y < 0
    && (reading.centre.x - bearer.middle.x) * sin(heading) + (reading.centre.z - bearer.middle.z) * cos(heading)
      > (reading.velocity.x * sin(heading) + reading.velocity.z * cos(heading)) * RUN_SPRING.seconds / 2;
  const held = flies && (underway.flown || sank);
  if (held || flies && tau >= RUN_HOLD) {
    const { centre: c, velocity: cv } = state.reading;
    const reach = state.plan.reach;
    const hx = sin(heading);
    const hz = cos(heading);
    const rx = hz;
    const rz = -hx;
    const ask = state.step.striding;
    const speed = cv.x * hx + cv.z * hz;
    const asked = ask ? ask[0] * hx + ask[1] * hz : 0;
    const goes = runGoes(stepTuning, asked, speed, swing.seconds);
    const ahead = Math.min(Math.max(speed * RUN_SPRING.seconds / 2 - raibertGain(goes, speed) * (goes - speed), 0), 0.5 * reach)
      + RUN_BRAKE.land * Math.max(speed - asked, 0);
    const lat = (path.x - c.x) * rx + (path.z - c.z) * rz + (cv.x * rx + cv.z * rz) * RUN_SPRING.seconds / 2;
    // At the reach under the centre, under the floor or not: the ground stops it, and the leg, led on down, is loaded.
    // Landing on the body's way down (`StepTuning.sinks`), its aim comes down to there from where the sole was as it was held,
    // at that rate, or as fast as it must to be `LANDING_LEAD` under the floor by its step's end. Held at the floor with no
    // speed, the sole hovered over it, and the stance began late, low; brought down at the rate alone, a sole held high in the
    // run's start, before any flight, landed late, and he sank.
    const hangs = c.y - Math.sqrt(Math.max(reach * reach - ahead * ahead - lat * lat, 0));
    const was = underway.aim ?? sole.y;
    const due = (was - (memory.ground + drop - LANDING_LEAD)) / Math.max(swing.seconds - underway.time, dt);
    const sinks = landing ? Math.max(landing, due) : 0;
    const aim = sinks ? Math.max(was - sinks * dt, hangs) : hangs;
    if (sinks) underway.aim = aim;
    // Retracted (`StepTuning.retracts`): from the top of the flight, as long as the body has been coming down.
    const retracts = !slowing && underway.flown && cv.y < 0 ? stepTuning.retracts ?? 0 : 0;
    const back = retracts * -cv.y / gravityOf(body);
    path.set(c.x + (ahead - back) * hx + lat * rx, aim - LATE_DESCENT * late, c.z + (ahead - back) * hz + lat * rz);
    along.set(cv.x - retracts * hx, aim > hangs ? -sinks : cv.y, cv.z - retracts * hz);
    accel.setAll(0);
  }
  memory.drop = drop;
  const settle = seconds.swing;
  spinBetweenToRef(foot.segment.pose.rotation, swingTurn, settle, turn);
  // The whole turn from lift to landing, world, as its axis times its angle: the path's turn goes
  // about its axis at its angle times the path's rate.
  spinBetweenToRef(memory.leftTurn, level, 1, wholeAxis);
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
  for (const i of foot.memory.channels) work.owned[i] = 1;
  return met && (swing.early === true || held) || tau >= 1 && underway.met || late >= LATE_MOST * swing.seconds;
}

/** `value` within `spec`'s range less `spare` at each end; the range's middle where that leaves none. */
function withinRange(spec: DofSpec, spare: number, value: number): number {
  const low = spec.min.value + spare;
  const high = spec.max.value - spare;
  return low > high ? (low + high) / 2 : value < low ? low : value > high ? high : value;
}
