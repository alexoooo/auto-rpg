import type { BalanceGoal, BalanceReading } from "./goal.ts";
import { channelName, type MuscleReading } from "../../core/bodies/muscle/driver.ts";
import type { AssistReading } from "../../core/bodies/assist.ts";
import type { ReadBody } from "../../core/bodies/read-body.ts";
import type { WholeBodyAsk } from "../solve.ts";
import { DOWN, footToward, landingHeading, soleHeight, soleMiddleToRef } from "../support.ts";
import { wholeSeconds } from "../swing-path.ts";
import { Vector3 } from "../../core/math/vector.ts";
import { hypot } from "../../core/math/real.ts";
import { strideWithin, type BalanceTuning } from "./tuning.ts";
import { makeBalance, ownOf, recovering, type Balance, type Swinging } from "./state.ts";
import { sense, soleOnGround } from "./sense.ts";
import {
  bearerOf, facingOf, fliesOn, headingOf, landStep, named, otherFoot, shiftWeight, standStill, takeStep, turnsAt, turnsOn,
} from "./step.ts";
import { foldFoot, swingFoot } from "./swing.ts";
import { aimLimb, carryAims, carryPlan, flightAims, holdPose, leverOf, RUN_MOMENTUM } from "./carry.ts";

/**
 * **Standing: the body carried by the legs, the feet where they are.** The balance plans its
 * centre of mass's way to the goal -- critically damped at a time constant (`BALANCE_SECONDS`),
 * toward a place the soles can hold (`withinSupport`), no higher than the legs reach with their
 * knees bent (`BALANCE_KNEE_BEND`) and no lower than they reach within their ankles' range
 * (`BALANCE_ANKLE_SPARE`) -- and each step asks for accelerations: the centre of mass's, the plan's
 * with its errors from the plan taken up at `BALANCE_TRACK`; the pelvis's turn toward upright at the
 * goal's heading, through a recovery the facing it began at (`step.facing`), or where the walk turns
 * by its steps the one its step under way turns it to (`facingOf`); and each bearing foot's, none, what
 * motion it has damped out.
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
   * Forget the balance under way: nothing is driven or asked, no step is being taken nor stand held
   * (`PlanState.stood`), and the next command begins from the body as it is. The steps counted stay.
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
    reading.swingBow = hypot(...s.scratch.bow.aside);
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
      step.running = false;
      state.plan.stood.stepped = false;
      state.plan.stood.held = false;
      state.plan.aloft = 0;
      state.plan.flew = 0;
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
      // A flying step's stance holds the trunk at its lean by its bearing hip (`WholeBodyAsk.turn`).
      const under = s.state.step.underway;
      const running = under.phase === "swing" && fliesOn(under.swing) && !under.flown;
      // One that leans (`StepTuning.leans`) holds it there in the air too, against its legs' swing.
      const leans = stepTuning.leans !== undefined && under.phase === "swing" && fliesOn(under.swing);
      s.ask.turn = running ? RUN_TURN : leans ? FLIGHT_TURN : 0;
      // And it asks the ground's moment that brings the body's pitch momentum to a run's at its speed (`RUN_PITCH`).
      const { velocity: v, momentum: L, centre } = s.state.reading;
      const speed = hypot(v.x, v.z);
      const pitch = s.ask.pitch;
      pitch.on = running && speed > 0.1;
      // And it is told what its bearing sole's ankle cannot give too (`WholeBodyAsk.ankle`); and a flying stride's step holds
      // its heading against the turn a foot's level force, to the side of the centre, gives the body, as a walk's own step does,
      // no catch, whose turn goes on through its steps (`WholeBodyAsk.yaw`).
      s.ask.ankle = running;
      const wheeling = s.tuning.wheels && ownOf(under) !== null && !recovering(under);
      s.ask.yaw = stepTuning.flies === true && under.phase === "swing" || wheeling ? TURN_YAW : 1;
      if (pitch.on) {
        pitch.axis.set(v.z / speed, 0, -v.x / speed);
        pitch.centre.copyFrom(centre);
        const { on, force: f, at } = s.state.plan.push;
        if (on) {
          // The moment the plan's force makes at the bearing sole's middle about the centre, along the pitch's axis.
          const arm = s.scratch.v.copyFrom(at).subtractInPlace(centre);
          pitch.moment = Vector3.Dot(Vector3.CrossToRef(arm, f, arm), pitch.axis);
        } else {
          const carries = L.x * pitch.axis.x + L.z * pitch.axis.z;
          const wanted = Math.min(RUN_MOMENTUM.rate * (speed - RUN_MOMENTUM.from), RUN_MOMENTUM.most);
          pitch.moment = (wanted - carries) / RUN_MOMENTUM.seconds;
        }
        pitch.weight = RUN_PITCH_WEIGHT;
      }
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

/** The weight a running stance holds the trunk's spin at (`WholeBodyAsk.turn`): a numeric setting. */
const RUN_TURN = 10;

/** The weight a leaning run holds it at in flight (`StepTuning.leans`): beside its swinging leg's, not over it. A numeric setting. */
const FLIGHT_TURN = 1e-4;

/** The weight a running stance asks the ground's pitching moment at (`WholeBodyAsk.pitch`): a numeric setting. */
const RUN_PITCH_WEIGHT = 10;

/**
 * How much more a flying stride's step (`StepTuning.flies`), or a walk's whose turn goes on through its steps
 * (`BalanceTuning.wheels`), weighs a miss of the ground's moment about the vertical in its share (`WholeBodyAsk.yaw`). Numeric
 * settings: probed on the dash from 2 to 100 in every phase, 3 the fewest down, 30 and past it the share gave up the stance's push
 * and braking; asked in the running stance alone it kept 11 of 32 down, in the stand too the stop never came still. On a walk told a
 * new way each .3 to 1 s, 14 of 192 runs down at 1, 15 at 3 and 25 at 10; asked in his kicks and catches too, he fell .286 times in
 * 8 s of the Crypt, twice each from 430 moments, for .241.
 */
const TURN_YAW = 3;

/**
 * A flying step's trailing foot's swing as it takes off (`StepState.aloft`): its stride the one under way's, from where it
 * leaves the ground, and its time in the air the one under way's whole.
 */
function trailingSwing(s: Balance, under: Swinging): Swinging {
  const foot = otherFoot(s.feet, under.swing.foot);
  const sole = soleMiddleToRef(foot, s.scratch.sole);
  const from = named(s.feet, under.swing.foot).memory.left;
  const to: [number, number] = [sole.x + under.swing.to[0] - from.x, sole.z + under.swing.to[1] - from.z];
  const swing = { ...under.swing, foot: foot.name, to, seconds: wholeSeconds(under.swing), aloft: undefined };
  return { phase: "swing", whose: under.whose, swing, pivoted: false, lifted: false, time: 0, met: false, flown: true, bore: true,
    launched: true, flew: 0, aim: null };
}

/** One command of balance (`BalanceControl.command`), its step under way left to be published. */
function commandStep(s: Balance, muscles: MuscleReading, asked: BalanceGoal | null, dt: number): void {
  const { feet, work } = s;
  work.dt = dt;
  bindChannels(s, muscles);
  askNothing(s);
  // Following ahead or as it starts (`BalanceTuning.ahead`, `starts`), the stride keeps its own acceleration and the pace follows by both
  // (`towardWalk`).
  const follow = s.tuning.ahead || s.tuning.starts ? Infinity : s.tuning.follow;
  work.stepTuning = strideWithin(asked?.step ?? s.tuning.step, s.tuning.least, follow, s.tuning.launch, s.tuning.starts);
  const { flies, heightAtPace } = work.stepTuning;
  const raised = flies && heightAtPace !== undefined ? heightAtPace * hypot(s.state.pace[0], s.state.pace[1]) : 0;
  work.height = asked ? asked.height + raised : 0;
  work.pose = asked?.pose ?? null;
  if (asked?.pose) {
    holdPose(s, asked, asked.pose);
    standStill(s);
    return;
  }
  const underway = takeStep(s, asked, dt);
  // From here on the body goes by the heading its step turns it to (`headingOf`).
  const heading = asked ? headingOf(s, asked) : 0;
  const goal = asked && asked.heading !== heading ? { ...asked, heading } : asked;
  // A stride that pushes (`StepTuning.push`) flies once the foot swinging has lifted and the one behind has left the ground
  // too. A flying step's (`flyingStep`) behind has left it once it has borne and its sole is up off it (`DOWN`), not only
  // pressing it for a step no more, as a sole landing flat does, or once its stance has launched it.
  if (underway.phase === "swing" && work.stepTuning.push !== undefined) {
    const behind = otherFoot(feet, underway.swing.foot);
    if (fliesOn(underway.swing)) {
      const bearing = soleOnGround(s, behind) || soleHeight(behind) < DOWN;
      if (bearing) underway.bore = true;
      underway.flown = underway.lifted && underway.bore && (underway.launched || !bearing);
    } else underway.flown = underway.lifted && !soleOnGround(s, behind);
  }
  const carried = carryPlan(s, goal, bearerOf(s, goal, underway), underway, dt);
  // In flight no sole bears and nothing carries the body: the pelvis is turned and the foot swung on to its landing.
  const flying = underway.phase === "swing" && underway.flown;
  const { plan } = s.state;
  if (flying) plan.aloft += dt;
  else if (plan.aloft > 0) {
    plan.flew = plan.aloft;
    plan.aloft = 0;
  }
  if (!asked || !goal || !carried && !flying) return;
  if (carried) shiftWeight(s, underway, carried.height, dt);
  const facing = facingOf(s, goal.heading);
  const turnOn = turnsOn(s, asked.heading);
  const spin = turnsAt(s, turnOn);
  if (carried) carryAims(s, facing, carried, spin);
  else flightAims(s, facing, spin);
  // A step lands facing the heading as far as the bearing foot's hip lets the pelvis turn over it
  // (`landingHeading`): a turn past that is taken step by step. Where the turn goes on, it lands as far on as its own hip lets it
  // from where the pelvis is (`BalanceTuning.wheels`).
  const swinging = s.state.step.underway;
  if (swinging.phase !== "swing") return;
  if (flying && fliesOn(swinging.swing)) {
    const aloft = s.state.step.aloft ??= trailingSwing(s, swinging);
    foldFoot(s, s.state, aloft, work, dt);
  }
  const to = swinging.swing.facing ?? facing;
  const lands = turnOn === null ? landingHeading(otherFoot(feet, swinging.swing.foot), to)
    : footToward(named(feet, swinging.swing.foot), s.state.reading.facing, to, turnOn);
  if (swingFoot(s, s.state, swinging, work, lands, dt)) {
    s.state.step.underway = { phase: "stand", whose: swinging.whose, swing: swinging.swing };
    landStep(s, swinging);
  }
}
