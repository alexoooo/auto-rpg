import type { BalanceGoal, BalanceReading } from "./goal.ts";
import { channelName, type MuscleReading } from "../../core/bodies/muscle/driver.ts";
import type { AssistReading } from "../../core/bodies/assist.ts";
import type { ReadBody } from "../../core/bodies/read-body.ts";
import type { WholeBodyAsk } from "../solve.ts";
import { landingHeading } from "../support.ts";
import { strideWithin, type BalanceTuning } from "./tuning.ts";
import { makeBalance, ownOf, recovering, type Balance } from "./state.ts";
import { sense, soleOnGround } from "./sense.ts";
import { bearerOf, facingOf, landStep, otherFoot, shiftWeight, standStill, takeStep } from "./step.ts";
import { swingFoot } from "./swing.ts";
import { aimLimb, carryAims, carryPlan, flightAims, holdPose, leverOf } from "./carry.ts";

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
  const { underway } = step;
  reading.whose = underway.phase === "stand" ? null : underway.whose;
  if (underway.phase === "swing") {
    reading.swingPath.copyFrom(s.scratch.path);
    reading.swingAsk.copyFrom(s.work.tasks[s.feet.findIndex((foot) => foot.name === underway.swing.foot)]!.linear);
  }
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
      step.landed.quick = 0;
      step.landed.beat = 0;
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
      const { stepTuning } = s.work;
      const share = recovering(s.state.step.underway) || stepTuning.push !== undefined ? stepTuning.recoveryLever ?? 1 : 1;
      s.ask.lever = leverOf(s, muscles.dynamics.root.centre[1]) * share;
      return s.ask;
    },
    read() {
      sense(s, s.state.plan.bearing, s.state.reading);
    },
    command(muscles, goal, dt) {
      commandStep(s, muscles, goal, dt);
      publish(s);
    },
  };
}

/** One command of balance (`BalanceControl.command`), its step under way left to be published. */
function commandStep(s: Balance, muscles: MuscleReading, goal: BalanceGoal | null, dt: number): void {
  const { feet, work } = s;
  work.dt = dt;
  bindChannels(s, muscles);
  askNothing(s);
  // Following ahead (`BalanceTuning.ahead`), the stride keeps its own acceleration and the pace follows by both (`towardWalk`).
  work.stepTuning = strideWithin(goal?.step ?? s.tuning.step, s.tuning.least, s.tuning.ahead ? Infinity : s.tuning.follow, s.tuning.launch);
  work.pose = goal?.pose ?? null;
  if (goal?.pose) {
    holdPose(s, goal, goal.pose);
    standStill(s);
    return;
  }
  const underway = takeStep(s, goal, dt);
  // A stride that pushes (`StepTuning.push`) flies once the foot swinging has lifted and the one behind has left the ground too.
  if (underway.phase === "swing" && work.stepTuning.push !== undefined) {
    underway.flown = underway.lifted && !soleOnGround(s, otherFoot(feet, underway.swing.foot));
  }
  const carried = carryPlan(s, goal, bearerOf(s, goal, underway), underway, dt);
  // In flight no sole bears and nothing carries the body: the pelvis is turned and the foot swung on to its landing.
  const flying = underway.phase === "swing" && underway.flown;
  if (!goal || !carried && !flying) return;
  if (carried) shiftWeight(s, underway, carried.height, dt);
  const heading = facingOf(s, goal.heading);
  if (carried) carryAims(s, heading, carried);
  else flightAims(s, heading);
  // A step lands facing the heading as far as the bearing foot's hip lets the pelvis turn over it
  // (`landingHeading`): a turn past that is taken step by step.
  const swinging = s.state.step.underway;
  if (swinging.phase !== "swing") return;
  if (swingFoot(s, swinging, s.state.step, work, landingHeading(otherFoot(feet, swinging.swing.foot), heading), dt)) {
    s.state.step.underway = { phase: "stand", whose: swinging.whose, swing: swinging.swing };
    landStep(s, swinging);
  }
}
