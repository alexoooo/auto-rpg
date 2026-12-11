import { Vector3 } from "../../math/vector.ts";
import type { BuiltBody, BuiltSegment } from "../build/build-body.ts";
import { readView } from "../build/read-view.ts";
import type { EngineJoint } from "../../physics/engine.ts";
import { isMuscleDof, type MuscleSpec } from "../spec/body.ts";
import { jointTracker, type JointTracker } from "../build/joint-state.ts";
import { bodyDynamics, type BodyDynamics } from "../build/dynamics.ts";
import type { Hook, StepHost } from "../step-host.ts";
import { forceVelocityFactor, forceVelocityReach, type ForceVelocityCurve } from "./force-velocity.ts";
import { attachment, type BuiltDof, type JointKinematics, type ReadBody, type ReadJoint, type ReadSegment } from "../read-body.ts";
import { CommandRing } from "../command-delay.ts";
import { exp } from "../../math/real.ts";
import { sourced } from "../../quantity.ts";

/** How fast a muscle's activation falls once its drive stops: a first-order fall of this time constant. */
const DEACTIVATION = sourced(0.04, "s", "zajac-1989-deactivation", "a muscle's deactivation time constant");

/**
 * **The muscle actuator**: each freedom's muscles as a velocity motor on its joint's axis
 * (`EngineJoint.setMotorBounds`) whose directional ceilings are what each side can do at the joint's speed.
 *
 * A controller commands, for each freedom, an activation (0-1) and a speed it would like the joint
 * to turn at. Every world step the driver reads each joint (`jointTracker`: angles from the
 * poses, speeds from the bodies' angular velocities, each read once), and sets each motor's target
 * to the commanded speed, held to the curve's reach (below), and its ceiling to
 *
 *     activation x peak isometric torque (the side that pulls) x strength x force-velocity(speed)
 *
 * where strength is the share of its peak a wound leaves the joint (`ReadJoint.strength`, 1 whole).
 *
 * The muscle shortens when the joint turns the way it pulls: the force-velocity relation reads the
 * speed in that direction (`forceVelocityFactor`). A speed past the reach makes the motor push at
 * its ceiling until the joint gets there; a speed of zero is a hold; a speed toward a pose is a
 * servo. The driver reads its step from the world it steps in (`StepHost`).
 *
 * **Under directional actuation each side has its own ceiling.** A finite-speed command permits the solver to pull or brake
 * within those bounds as the load requires. Both sides share the commanded activation, but keep
 * their own strength and force-velocity curve. `pulled` is the measured mean torque over the step;
 * `ceiling` reports the bound in that torque's sense (the requested sense when no torque was given).
 * An infinite-speed command is a torque source in that sense: it gives the opposite side no
 * activation. Its finite speed limit still prevents a light limb outrunning the muscle's curve.
 * `StepHost.actuation` also names the symmetric reference law: it uses the requested side's ceiling
 * in both directions, including when the opposite side supplies the braking. That law is a
 * comparison control, not a guarantee of each side's anatomical bound.
 *
 * **The curve is read at the speed the step begins with, and the motor's target is held to where
 * the curve's tangent there reaches zero** (`forceVelocityReach`). A light limb's own time
 * constant, the inertia beyond the joint times the unloaded speed over the peak times
 * (1 + 1/curvature), is far shorter than a step, so a motor asked for the unloaded speed with its
 * ceiling read at rest would carry it across its whole curve in one step at its isometric torque.
 * The shortening branch is convex, so its tangent lies under it: held to the tangent's zero, a push
 * gains no more speed in a step than the curve allows, and from rest reaches w0 k / (1 + k). A
 * joint the muscles are braking is held to the reach from rest, since the lengthening branch's
 * tangent reaches far past the unloaded speed. A heavy limb saturates its ceiling long before the
 * tangent's zero.
 *
 * The step's start, not its end: a ceiling solved at the step's end with the inertia beyond the
 * joint ignores every other torque on it, and lets a muscle stretched by a steady load yield too
 * fast; one read half a step on makes whole-body strikes depend on the physics rate.
 *
 * **A tendon** (`MuscleSpec.tendonPositive`, `tendonNegative`) is a spring in series with its side's
 * muscles that only pulls. While the motor pushes the way a side with a tendon pulls, under either
 * law, the motor is that spring (`EngineJoint.setSpring`), solved within the
 * step: of the tendon's stiffness, toward the fibres' angle -- the joint's angle at which the
 * tendon would be slack -- and bounded by what the fibres can give at their own speed. The fibres'
 * speed is the one at which what they can give, activation x peak x force-velocity, equals the
 * tendon's pull at the step's end, its stretch growing by the fibres' speed less the joint's
 * (`fibreSpeed`); a command of finite speed asks them no faster. Otherwise the motor is the
 * velocity motor above, the tendon taken as rigid. The tendon's stretch as a step begins is the
 * fibres' angle it was aimed at less the joint's, no more than what the fibres held over its
 * stiffness; none on a side that was not the spring.
 *
 * A stretched tendon gives its stretch back through the joint, as a person's does: its side keeps
 * the motor while it pulls harder than the other side is asked to (the net torque's sense), and
 * its fibres' activation falls over the muscle's deactivation time (`DEACTIVATION`) once they are
 * driven less, so their pull, and the tendon's with it, falls as the joint turns by the recoil.
 * Held so, unasked, its fibres keep their length or yield: it gives back what it stored, no more.
 * Dropped at once, the fibres would let the tendon go slack and its stored work would be lost.
 * A side without a tendon is driven as asked, its activation at once.
 *
 * A freedom's ceiling bounds its own axis only: a ball joint turning about two axes at once can
 * exceed either peak in the diagonal, by up to the root of the sum of their squares. Each peak was
 * measured about one axis at a time.
 */

/**
 * **How much of itself a body runs.** `full`: its joints are read, its mind steps and its motors
 * are driven. `limp`: none of the three, and its motors are released: the solver alone moves it.
 * `fixed`: limp, and every segment on it (`attachment`) fixed where it is; a part cut off stays free.
 * Passive springs remain anatomical constraints at every level.
 */
export type BodyLevel = "full" | "limp" | "fixed";

/** What the engine is asked for a body at `level`: whether its segments are fixed. */
function fixedAt(level: BodyLevel): boolean {
  switch (level) {
    case "full": case "limp": return false;
    case "fixed": return true;
    default: return level satisfies never;
  }
}

/** The channel of `joint`'s freedom `index`: the joint's name and the freedom's positive motion, e.g. "elbow.right flexion". */
export const channelName = (joint: JointKinematics, index: number): string => `${joint.spec.name} ${joint.dofs[index]!.spec.positive}`;

/** One freedom's muscles: which joint and freedom, and the curve each way. */
interface MuscleChannel {
  /** `joint.name` and the freedom's positive motion, e.g. "elbow.right flexion". */
  readonly name: string;
  readonly joint: ReadJoint;
  /** The freedom's index in its joint. */
  readonly index: number;
  readonly dof: BuiltDof;
  /** The muscles that turn the joint toward positive angles, and toward negative. */
  readonly positive: MuscleSide;
  readonly negative: MuscleSide;
}

interface MuscleSide {
  /** Peak isometric torque of the whole muscles, N m: the spec's, which its joint's strength scales (`peakOf`). */
  readonly peak: number;
  readonly curve: ForceVelocityCurve;
  /** Its tendon's stiffness about the joint, N m/rad; null, none. */
  readonly tendon: number | null;
}

/**
 * **The muscle actuator's readings**: its channels, each joint as last read and what its motors
 * were last given. No command, lifecycle or saved memory.
 */
export interface MuscleReading {
  readonly channels: readonly MuscleChannel[];
  /**
   * The channel's joint as last read: angle (rad), its rate (rad/s), and speed (rad/s): the
   * relative angular velocity along the axis its motor drives. Speed and rate are equal at a joint
   * of one freedom and at the reference pose; elsewhere `turning` relates them
   * (`src/core/bodies/build/joint-state.ts`).
   */
  angle(channel: number): number;
  rate(channel: number): number;
  speed(channel: number): number;
  /**
   * The channel's speed per rad/s of the rate of freedom `k` of its joint, at its angles as last
   * read (`turningToRef`). A joint's channels are consecutive, in its freedoms' order: freedom k
   * of channel i's joint is channel `i - channels[i].index + k`.
   */
  turning(channel: number, k: number): number;
  /**
   * The body's mass matrix and gravity in the channels' speeds, as last read (`bodyDynamics`): a
   * channel's index is its freedom's.
   */
  readonly dynamics: BodyDynamics;
  /** The torque the channel's muscles toward `sense` (+1 or -1) can give at full activation at its speed, N m. */
  strength(channel: number, sense: 1 | -1): number;
  /** The ceiling last given to the channel's motor, N m. */
  readonly ceiling: Float64Array;
  /** The nonnegative directional torque ceilings given to the solver, N m, in the channel's senses. */
  readonly bounds: { readonly negative: Float64Array; readonly positive: Float64Array };
  /** Mean torque delivered over the last world step, N m, positive in the channel's positive sense. */
  readonly pulled: Float64Array;
  /** The channel named `name`; throws if there is none. */
  channel(name: string): number;
}

/** **The muscle actuator** as what drives it holds it: its readings, its command, its memory and its level. */
export interface MuscleDriver extends MuscleReading {
  /**
   * The command, by channel: activation 0-1, and the speed asked for (rad/s, the freedom's sense).
   * What is written here on a step is applied the world's delay later (`StepHost.delay`): what the
   * motors are given this step is the command sent that many steps ago.
   */
  readonly activation: Float64Array;
  readonly velocity: Float64Array;
  /**
   * Its memory (`src/core/state.ts`): its level, command, the commands sent and not yet applied,
   * ceilings, delivered torque, and each joint as last read.
   */
  readonly state: object;
  /** Its level (`BodyLevel`), `full` as made. */
  readonly level: BodyLevel;
  /**
   * Put the body at `level`. Leaving `full`, whatever has the body is told it is nobody's
   * (`idle`), and the command, the commands sent and every motor are zeroed. The joints as last read stay as they
   * were read until it is at `full` again, where its first step reads them before its mind steps.
   */
  setLevel(level: BodyLevel): void;
  /** Stop driving: the motors are released and its step hook removed. */
  dispose(): void;
}

/**
 * The speed of channel `i` for its joint's freedoms turning at `rates[first + k]`, rad/s each
 * (`MuscleDriver.turning`): `first` is where the joint's first freedom is in `rates`. Joint rates,
 * an error closed or a path's derivative, become what a motor is asked.
 */
export function channelSpeed(
  muscles: Pick<MuscleReading, "channels" | "turning">, i: number, rates: ArrayLike<number>, first: number,
): number {
  let speed = 0;
  for (let k = 0; k < muscles.channels[i]!.joint.dofs.length; k++) speed += muscles.turning(i, k) * rates[first + k]!;
  return speed;
}

/** The activation and requested velocity for each muscle channel. */
export interface MuscleCommand {
  readonly activation: Float64Array;
  readonly velocity: Float64Array;
}

/** Coordinates in joint order: passive slots preserve dynamics indexing and expose zero muscle capability. */
export function muscleChannels(read: Pick<ReadBody, "joints">): MuscleChannel[] {
  return [...read.joints.values()].flatMap((joint) => joint.dofs.map((dof, index) => {
    if (!isMuscleDof(dof.spec)) return {
      name: channelName(joint, index), joint, index, dof, positive: PASSIVE_SIDE, negative: PASSIVE_SIDE,
    };
    const muscle = dof.spec.muscle;
    const positive = muscle.tendonPositive?.stiffness.value ?? null;
    const negative = muscle.tendonNegative?.stiffness.value ?? null;
    return {
      name: channelName(joint, index), joint, index, dof,
      positive: { peak: muscle.peakPositive.value, curve: curveOf(muscle, "positive"), tendon: positive },
      negative: { peak: muscle.peakNegative.value, curve: curveOf(muscle, "negative"), tendon: negative },
    };
  }));
}

// Unactuated coordinates retain the dynamics' indexing and have identically zero capability.
const PASSIVE_SIDE: MuscleSide = Object.freeze({ peak: 0, tendon: null,
  curve: Object.freeze({ unloadedSpeed: 1, curvature: 1, eccentricCeiling: 1, eccentricSlopeRatio: 1 }) });

/**
 * The torque `channel`'s muscles toward `sense` give at full activation at `speed`, N m
 * (`MuscleReading.strength`): their peak at their joint's strength now (`ReadJoint.strength`).
 */
export function strengthAt(channel: MuscleChannel, sense: 1 | -1, speed: number): number {
  if (!isMuscleDof(channel.dof.spec)) return 0;
  const side = sense > 0 ? channel.positive : channel.negative;
  return peakOf(channel, side) * forceVelocityFactor(sense * speed, side.curve);
}

/** `side`'s peak isometric torque at its joint's strength now, N m. */
const peakOf = (channel: MuscleChannel, side: MuscleSide): number => channel.joint.strength(channel.index) * side.peak;

/**
 * What a driver is made with beside its body and world, how it reads for its mind: without the
 * body's dynamics (`dynamics: false`, where its mind reads them from a mirror); and as the step is
 * prepared rather than just before its control (`prepared`, where its mind reads the body before the
 * step's controls run, `StepHost.prepare`). The ring its commands wait in (`ring`): one of its
 * own at the world's delay, unless it is given the one its body's assist and configuration
 * requests wait in too (`commandPipeline`).
 */
interface DrivingOptions {
  readonly dynamics?: false;
  readonly prepared?: true;
  readonly ring?: CommandRing;
}

/**
 * **A body's muscle control**, run every world step before the driver sends the command and
 * applies the one sent `delay` steps ago; `dt` is the step, s.
 */
type MuscleController = (driver: MuscleDriver, dt: number) => void;

/** A value for each side of every channel: its negative side's and its positive side's. */
interface BySide {
  readonly negative: Float64Array;
  readonly positive: Float64Array;
}

/** A `BySide` of `n` channels, all 0. */
const bySide = (n: number): BySide => ({ negative: new Float64Array(n), positive: new Float64Array(n) });

/** The two senses a channel's muscles pull, and the side of the channel that pulls each way. */
const SENSES = [1, -1] as const;
const sideKey = (sense: number): "positive" | "negative" => sense > 0 ? "positive" : "negative";

/**
 * **What a body's tendons hold from step to step** (`DriverState.tendons`): each tendon'd side's
 * spring as the last step left it, the fibres' angle (rad) and what they held (N m, 0 where that
 * side was not the spring); and each tendon'd side's fibres' activation after the last step,
 * falling over `DEACTIVATION` (0 where the side has no tendon).
 */
interface TendonMemory {
  readonly spring: { readonly angle: BySide; readonly held: BySide };
  readonly fibres: BySide;
}

/** A driver's memory (`MuscleDriver.state`). Its three pieces each write their own part of it. */
interface DriverState {
  /** The body's level (`BodyLevels`). */
  level: BodyLevel;
  /** The command its mind writes (`MuscleDriver.activation`, `velocity`). */
  readonly activation: Float64Array;
  readonly velocity: Float64Array;
  /** What the motors were last given and what they delivered (`MuscleLaw`). */
  readonly ceiling: Float64Array;
  readonly pulled: Float64Array;
  readonly bounds: { readonly negative: Float64Array; readonly positive: Float64Array };
  /** Each side's tendon's stretch as the step began, rad; 0 where it has none. */
  readonly stretch: BySide;
  /** What the tendons hold from step to step, where the body has one (`TendonMemory`). */
  readonly tendons?: TendonMemory;
  /** Each joint as last read (`JointReadings.state`). */
  readonly trackers: readonly object[];
  /** The commands sent and not yet applied (`CommandRing.state`). */
  readonly ring: object;
}

/**
 * **The joints' readings**: each channel's angle, rate and speed as of the last `read`, and the
 * body's dynamics at those angles where the driver reads them (`DrivingOptions.dynamics`).
 */
class JointReadings {
  readonly dynamics: BodyDynamics;
  /** Each joint's angles, speeds, rates and turning as last read, in the joints' order: the driver's memory of them. */
  readonly state: readonly object[];
  private readonly trackers: JointTracker[] = [];
  // Each channel's joint's tracker, and its freedom's index in that joint.
  private readonly trackerOf: JointTracker[] = [];
  private readonly index: number[];
  // Each segment's angular velocity, read once per step: a velocity read allocates. Found by the built segment or its view.
  private readonly spins: { readonly body: BuiltSegment["body"]; readonly w: Vector3 }[];
  private readonly spin = new Map<ReadSegment, Vector3>();
  private readonly angles: number[][];
  private readonly motion: { readonly spin: (segment: ReadSegment) => Vector3 };
  private readonly withDynamics: boolean;

  constructor(built: BuiltBody, read: ReadBody, channels: readonly MuscleChannel[], dynamics: BodyDynamics, withDynamics: boolean) {
    for (const joint of built.joints.values()) {
      const tracker = jointTracker(joint);
      this.trackers.push(tracker);
      for (let k = 0; k < joint.dofs.length; k++) this.trackerOf.push(tracker);
    }
    this.index = channels.map((channel) => channel.index);
    this.spins = [...built.segments].map(([name, segment]) => {
      const w = new Vector3();
      this.spin.set(segment, w);
      this.spin.set(read.segments.get(name)!, w);
      return { body: segment.body, w };
    });
    this.angles = this.trackers.map((tracker) => tracker.angles);
    this.motion = { spin: this.spinOf };
    this.dynamics = dynamics;
    this.withDynamics = withDynamics;
    this.state = this.trackers.map(({ angles, speeds, rates, turning }) => ({ angles, speeds, rates, turning }));
  }

  /** Reads every joint as the body stands, and the dynamics where they are read. */
  read(): void {
    for (const { body, w } of this.spins) body.angularVelocityToRef(w);
    for (const tracker of this.trackers) tracker.update(this.spinOf);
    if (this.withDynamics) this.dynamics.update(this.angles, this.motion);
  }

  /** The channel's joint as last read (`MuscleReading.angle`, `rate`, `speed`, `turning`). */
  readonly angle = (i: number): number => this.trackerOf[i]!.angles[this.index[i]!]!;
  readonly rate = (i: number): number => this.trackerOf[i]!.rates[this.index[i]!]!;
  readonly speed = (i: number): number => this.trackerOf[i]!.speeds[this.index[i]!]!;
  readonly turning = (i: number, k: number): number => this.trackerOf[i]!.turning[this.index[i]!]![k]!;

  private readonly spinOf = (segment: ReadSegment): Vector3 => this.spin.get(segment)!;
}

/**
 * **The muscle law** (above): each step it gives every channel's motor its target and its
 * ceilings from the command applied and the joint's speed (`drive`), and after the step it reads
 * what each delivered (`measure`).
 */
class MuscleLaw {
  private readonly channels: readonly MuscleChannel[];
  private readonly motors: EngineJoint[] = [];
  private readonly joints: JointReadings;
  private readonly state: DriverState;
  private readonly directional: boolean;
  private readonly dt: number;
  // A step's fall of a muscle's activation, and its mean over the step, both as shares of the activation at its start.
  private readonly decay: number;
  private readonly fall: number;

  constructor(built: BuiltBody, channels: readonly MuscleChannel[], joints: JointReadings, state: DriverState, world: StepHost) {
    for (const joint of built.joints.values()) {
      for (let k = 0; k < joint.dofs.length; k++) this.motors.push(joint.joint);
    }
    this.channels = channels;
    this.joints = joints;
    this.state = state;
    this.directional = directionalLaw(world);
    this.dt = world.dt;
    this.decay = exp(-this.dt / DEACTIVATION.value);
    this.fall = (1 - this.decay) * DEACTIVATION.value / this.dt;
    this.release();
  }

  /** The torque the channel's muscles toward `sense` can give at full activation at its speed, N m (`MuscleReading.strength`). */
  readonly strength = (i: number, sense: 1 | -1): number => strengthAt(this.channels[i]!, sense, this.joints.speed(i));

  /** Gives every motor its target and ceilings for the step, from the activation `asked` and the speed `wanted` of each channel. */
  drive(asked: Float64Array, wanted: Float64Array): void {
    const { channels, motors, joints, state, directional, dt } = this;
    for (let i = 0; i < channels.length; i++) {
      const c = channels[i]!;
      if (!isMuscleDof(c.dof.spec)) {
        state.activation[i] = 0;
        state.velocity[i] = 0;
        state.bounds.positive[i] = 0;
        state.bounds.negative[i] = 0;
        state.ceiling[i] = 0;
        continue;
      }
      const speed = joints.speed(i);
      const target = wanted[i]!;
      const activation = Math.max(0, Math.min(1, asked[i]!));
      const push = target - speed;
      // The sense the command asks the joint to turn.
      const asks: 1 | -1 = push > 0 ? 1 : push < 0 ? -1 : c.positive.peak <= c.negative.peak ? 1 : -1;
      const tendons = state.tendons;
      // Each tendon's stretch now: the fibres' angle less the joint's, bounded by what they held.
      for (const sense of SENSES) {
        const key = sideKey(sense);
        const tendon = c[key].tendon;
        if (tendon === null || !tendons) continue;
        const held = tendons.spring.held[key][i]!;
        const stretched = sense * (tendons.spring.angle[key][i]! - joints.angle(i));
        state.stretch[key][i] = held > 0 ? Math.max(0, Math.min(stretched, held / tendon)) : 0;
        tendons.spring.held[key][i] = 0;
      }
      // A stretched tendon on the side not asked keeps the motor while it pulls harder than the side asked can.
      const other = c[sideKey(-asks)];
      const recoils = other.tendon !== null && other.tendon * state.stretch[sideKey(-asks)][i]! > activation * this.strength(i, asks);
      const toward: 1 | -1 = recoils ? (asks > 0 ? -1 : 1) : asks;
      const side = c[sideKey(toward)];
      // Each tendon'd side's fibres: driven as asked, or falling over the deactivation time. The side
      // that pulls is given their mean over the step.
      let level = 0;
      for (const sense of SENSES) {
        const key = sideKey(sense);
        if (c[key].tendon === null || !tendons) continue;
        const fibres = tendons.fibres[key];
        const driven = sense === asks ? activation : 0;
        const start = fibres[i]!;
        if (sense === toward) level = Math.max(driven, start * this.fall);
        fibres[i] = Math.max(driven, start * this.decay);
      }
      if (side.tendon !== null) {
        const stretch = state.stretch[sideKey(toward)][i]!;
        const force = level * peakOf(c, side);
        // A tendon recoiling against the command is not driven on by it.
        const most = toward !== asks ? 0 : Number.isFinite(target) ? toward * target : Infinity;
        const v = fibreSpeed({ force, curve: side.curve, stiffness: side.tendon, stretch, joint: toward * speed, dt, most });
        const capacity = force > 0 ? force * forceVelocityFactor(v, side.curve) : 0;
        const positive = toward > 0 ? capacity : 0;
        const negative = toward > 0 ? 0 : capacity;
        state.bounds.positive[i] = positive;
        state.bounds.negative[i] = negative;
        state.ceiling[i] = capacity;
        const along = c.dof.sign > 0;
        const fibre = joints.angle(i) + toward * (stretch + v * dt);
        if (tendons) {
          tendons.spring.angle[sideKey(toward)][i] = fibre;
          tendons.spring.held[sideKey(toward)][i] = capacity;
        }
        motors[i]!.setSpring(c.index, c.dof.sign * fibre, side.tendon, along ? negative : positive, along ? positive : negative);
        continue;
      }
      // Within a step the muscles turn the joint no further than their curve's tangent reaches.
      const reach = forceVelocityReach(toward * speed, (toward > 0 ? c.positive : c.negative).curve);
      const beyond = toward * target > reach;
      const reference = directional ? 0 : activation * this.strength(i, toward);
      const positive = directional ? target === -Infinity ? 0 : activation * this.strength(i, 1) : reference;
      const negative = directional ? target === Infinity ? 0 : activation * this.strength(i, -1) : reference;
      state.bounds.positive[i] = positive;
      state.bounds.negative[i] = negative;
      state.ceiling[i] = toward > 0 ? positive : negative;
      // The motor's axis may run against the freedom's positive sense.
      const along = c.dof.sign > 0;
      const commanded = c.dof.sign * (beyond ? toward * reach : target);
      if (directional) motors[i]!.setMotorBounds(c.index, commanded, along ? negative : positive, along ? positive : negative);
      else motors[i]!.setMotor(c.index, commanded, reference);
    }
  }

  /** Reads what every motor delivered over the step just taken. */
  measure(): void {
    const { channels, motors, state, dt } = this;
    for (let i = 0; i < channels.length; i++) {
      const c = channels[i]!;
      if (!isMuscleDof(c.dof.spec)) {
        state.pulled[i] = 0;
        continue;
      }
      state.pulled[i] = c.dof.sign * motors[i]!.motorStepImpulse(c.index) / dt;
      if (state.pulled[i] !== 0) state.ceiling[i] = state.pulled[i]! > 0 ? state.bounds.positive[i]! : state.bounds.negative[i]!;
    }
  }

  /** Forgets what the motors were given and releases them: the body is no longer driven. */
  rest(): void {
    const { state } = this;
    state.ceiling.fill(0);
    state.bounds.negative.fill(0);
    state.bounds.positive.fill(0);
    state.stretch.negative.fill(0);
    state.stretch.positive.fill(0);
    if (state.tendons) {
      state.tendons.spring.held.negative.fill(0);
      state.tendons.spring.held.positive.fill(0);
      state.tendons.fibres.negative.fill(0);
      state.tendons.fibres.positive.fill(0);
    }
    this.release();
  }

  /** Releases every muscle's motor: no target and no ceiling. */
  release(): void {
    const { channels, motors } = this;
    for (let i = 0; i < channels.length; i++) {
      const c = channels[i]!;
      if (isMuscleDof(c.dof.spec)) motors[i]!.setMotor(c.index, 0, 0);
    }
  }
}

/** Whether `world`'s actuation law gives each side its own ceiling (`StepHost.actuation`). */
function directionalLaw(world: StepHost): boolean {
  const law = world.actuation;
  switch (law) {
    case "symmetric": return false;
    case "directional": return true;
    default: throw new Error(`unknown actuation ${law satisfies never}`);
  }
}

/**
 * **The body's level** (`BodyLevel`): `set` puts the body at a level. Leaving `full` it calls
 * `rest`, which empties what drove the body; into or out of `fixed` it fixes or frees every
 * segment still on the body.
 */
class BodyLevels {
  private readonly built: BuiltBody;
  private readonly state: DriverState;
  private readonly rest: () => void;
  private readonly on: (segment: ReadSegment) => boolean;

  constructor(built: BuiltBody, state: DriverState, rest: () => void) {
    this.built = built;
    this.state = state;
    this.rest = rest;
    this.on = attachment(built);
  }

  set(next: BodyLevel): void {
    const { state } = this;
    if (next === state.level) return;
    if (state.level === "full") this.rest();
    if (fixedAt(next) !== fixedAt(state.level)) {
      for (const segment of this.built.segments.values()) {
        if (!fixedAt(next) || this.on(segment)) segment.body.setFixed(fixedAt(next));
      }
    }
    state.level = next;
  }
}

/**
 * Drive every freedom of `built` from its spec's muscles, before each step of `world` while the
 * body is at `full`, its joints read just before (`DrivingOptions`). `idle` is called as it leaves
 * `full`, before its motors are zeroed.
 */
export function driveMuscles(built: BuiltBody, world: StepHost, control?: MuscleController, idle?: () => void,
  { dynamics: reading = undefined, prepared = undefined, ring: given = undefined }: DrivingOptions = {}): MuscleDriver {
  // Its mind reads the body through its view (`readView`): the channels' joints and the dynamics' segments are the view's.
  const read = readView(built);
  const channels = muscleChannels(read);
  const byName = new Map(channels.map((c, i) => [c.name, i]));
  const n = channels.length;
  const dt = world.dt;
  const joints = new JointReadings(built, read, channels, bodyDynamics(read, world.physics.gravity), reading !== false);
  // The commands sent and not yet applied wait in the ring; none where none was sent that long ago.
  const ring = given ?? new CommandRing(world.delay, n);
  if (ring.channels !== n) throw new Error(`a command ring of ${ring.channels} channels cannot hold the commands of ${n}`);
  const none = new Float64Array(n);
  // A tendon's memory, kept only where a channel has a tendon, so a body without one keeps its state as it was.
  const hasTendon = channels.some((c) => c.positive.tendon !== null || c.negative.tendon !== null);
  const tendons: TendonMemory | null = hasTendon ? {
    spring: { angle: bySide(n), held: bySide(n) },
    fibres: bySide(n),
  } : null;
  const state: DriverState = {
    level: "full",
    activation: new Float64Array(n), velocity: new Float64Array(n), ceiling: new Float64Array(n), pulled: new Float64Array(n),
    bounds: { negative: new Float64Array(n), positive: new Float64Array(n) },
    stretch: { negative: new Float64Array(n), positive: new Float64Array(n) },
    trackers: joints.state,
    ring: ring.state,
    ...(tendons ? { tendons } : {}),
  };
  const law = new MuscleLaw(built, channels, joints, state, world);
  // Leaving `full`: whatever has the body is told, then the command, the commands sent and the motors are emptied.
  const levels = new BodyLevels(built, state, () => {
    idle?.();
    state.activation.fill(0);
    state.velocity.fill(0);
    ring.reset();
    law.rest();
  });
  const hooks: Hook[] = [];
  const driver: MuscleDriver = {
    channels, state,
    activation: state.activation,
    velocity: state.velocity,
    ceiling: state.ceiling,
    pulled: state.pulled,
    bounds: state.bounds,
    angle: joints.angle,
    rate: joints.rate,
    speed: joints.speed,
    turning: joints.turning,
    dynamics: joints.dynamics,
    get level() { return state.level; },
    setLevel(next) { levels.set(next); },
    strength: law.strength,
    channel(name) {
      const i = byName.get(name);
      if (i === undefined) throw new Error(`${built.spec.model} has no muscle channel "${name}"`);
      return i;
    },
    dispose() {
      for (const hook of hooks.splice(0)) hook.dispose();
      law.release();
    },
  };
  if (prepared) hooks.push(world.prepare(() => { if (state.level === "full") joints.read(); }));
  hooks.push(world.beforeStep(() => {
    if (state.level !== "full") return;
    if (!prepared) joints.read();
    control?.(driver, dt);
    const slot = ring.written();
    slot.activation.set(state.activation);
    slot.velocity.set(state.velocity);
    const due = ring.applied();
    ring.advance();
    law.drive(due === null ? none : due.activation, due === null ? none : due.velocity);
  }));
  hooks.push(world.afterStep(() => law.measure()));
  return driver;
}

/**
 * The fibres' shortening speed, rad/s in the joint's terms, behind a tendon of `stiffness` N m/rad
 * stretched `stretch` rad, the joint turning `joint` rad/s the way they pull, over a step `dt`:
 * where what they can give, `force` x force-velocity, equals the tendon's pull at the step's end,
 * stiffness x (stretch + (speed - joint) dt), and no faster than `most`. What they can give falls
 * with speed and the pull rises, so the speed is one, found by halving between a speed at which the
 * tendon goes slack and the unloaded speed: 40 halvings, a numeric setting. With no force the
 * tendon goes slack.
 */
function fibreSpeed({ force, curve, stiffness, stretch, joint, dt, most }: {
  readonly force: number; readonly curve: ForceVelocityCurve; readonly stiffness: number; readonly stretch: number;
  readonly joint: number; readonly dt: number; readonly most: number;
}): number {
  const slack = joint - stretch / dt;
  if (!(force > 0)) return slack;
  let lo = Math.min(slack, -curve.unloadedSpeed);
  let hi = curve.unloadedSpeed;
  for (let k = 0; k < 40; k++) {
    const mid = (lo + hi) / 2;
    if (force * forceVelocityFactor(mid, curve) > stiffness * Math.max(0, stretch + (mid - joint) * dt)) lo = mid; else hi = mid;
  }
  return Math.min(lo, most);
}

/** The curve for the muscles turning a freedom toward `side`, in SI, from its spec. */
function curveOf(muscle: MuscleSpec, side: "positive" | "negative"): ForceVelocityCurve {
  const spec = side === "positive" ? muscle.speedPositive : muscle.speedNegative;
  return {
    unloadedSpeed: spec.unloadedSpeed.value,
    curvature: spec.curvature.value,
    eccentricCeiling: spec.eccentricCeiling.value,
    eccentricSlopeRatio: spec.eccentricSlopeRatio.value,
  };
}
