import type { BalanceReading } from "./balance/goal.ts";
import type { LegsState } from "./legs-state.ts";
import type { BodyControl } from "../core/bodies/body-control.ts";
import type { ContactIdentity } from "../core/bodies/contact-identity.ts";
import type { Quaternion, Vector3 } from "../core/math/vector.ts";
import type { AssistReading } from "../core/bodies/assist.ts";
import type { Frame } from "./kinematics.ts";
import type { Carrying, MotorCommand, MotorUnmet } from "./motor.ts";
import type { BalanceTuning } from "./balance/tuning.ts";
import type { WalkEnvelope } from "./balance/walk-envelope.ts";

import type { Senses } from "../core/bodies/senses.ts";
import type { BodyLevel, MuscleReading } from "../core/bodies/muscle/driver.ts";
import type { MotorMaker } from "./motor-part.ts";

import type { EffectorContact, EffectorFeedback } from "./effector-feedback.ts";
import type { BodySpec, ConfigurationName } from "../core/bodies/spec/body.ts";
import type { GroundReading } from "./ground-reading.ts";
import type { ReadBody } from "../core/bodies/read-body.ts";

/**
 * **A body, commanded and seen**: its muscles under motor control, commanded by goals and read
 * through a view. Whatever works at this level -- a skill, a routine, a test -- sees the view and
 * hands back a command (`BodyCommand`); a mind may drive the muscles itself instead.
 *
 * Each control step the view is read and the command now due is given to motor control, all
 * before the solver step, so a command acts in the step it was made for. While the body is held
 * by another, the view is read all the same and the other writes the muscles.
 */
export interface Body {
  readonly dt: number;
  readCommand(out: Pick<BodyControl, "muscles" | "assist">): void;
  readonly built: ReadBody;
  /** The muscles, for readings (a view of the torques); they are commanded through the layers. */
  readonly muscles: MuscleReading;
  /** The view as the last step left it, or as built before the first. */
  readonly view: BodyView;
  /**
   * What the balance was measured to hold with this body (`walk-envelope.ts`), so its mind asks for
   * its fastest walk and not a number; null under balance tuning other than the core's, which the
   * measurement did not see, or while the envelope is being measured (`LayerOptions.measuring`).
   */
  readonly envelope: WalkEnvelope | null;
  /**
   * Whether its balance turns a walk by its steps (`BalanceTuning.stepwise`): it is then asked the heading wanted at once, and
   * the steps it takes say how far they have turned (`SwingGoal.facing`).
   */
  readonly stepwise: boolean;
  /** Its assist (`Assist`), for its meter; a fight withdraws it. */
  readonly assist: AssistReading;
  /** The steps between a decision and motor control carrying it out (`OwnBody.delay`). */
  readonly delay: number;
  /**
   * What a contact with another physics body is read as (`OwnBody.contactIdentity`), where the body
   * is told; a skill that reads a touch of its own reads it so.
   */
  readonly contactIdentity?: ContactIdentity;
  /** Observe completed physics intervals after effector feedback is sampled, at full level under any holder (`CommandLayers.observe`). */
  afterPhysics(listener: (step: number, time: number) => void): () => void;
}

/** The command layers' ownership label (`MindHandle.name`), shared by them and their readers (`commandsBody`). */
export const COMMAND = "command";

/** Whether the command layers currently drive this body, rather than another holder or nobody. */
export function commandsBody(body: { readonly holder: string; readonly level: BodyLevel }): boolean {
  return body.level === "full" && body.holder === COMMAND;
}

/**
 * **A command is goals**: what its motor is asked (`MotorCommand`: a posture for the freedoms
 * nothing else owns, places for the effectors, the freedoms pushed flat out), and what the
 * command layers take themselves.
 */
export interface BodyCommand extends MotorCommand {
  readonly assist?: BodyControl["assist"];
  /** A coarse contact configuration, by the hand's segment; omitted hands retain their pending request. */
  readonly configurations?: Readonly<Partial<Record<string, ConfigurationName>>>;
  /**
   * With no balance, the centre of mass's height over the ground, m, at which the body is held low
   * on purpose (a kneel): it is down only once that far under it as under its standing height
   * (`Uprightness.down`). Absent, its standing height.
   */
  readonly held?: number;
}

/** Whether `command`'s balance bears on `segment`: one of the ends its feet name (`BodySpec.ends`) is that segment's. */
function bearsOn(command: BodyCommand, spec: BodySpec, segment: string): boolean {
  const feet = command.balance?.feet;
  if (!feet) return false;
  return (spec.ends ?? []).some((end) => end.segment === segment && feet.includes(end.name));
}

/**
 * Refuses, with the reason, a command that `motor` cannot carry out on the body of `spec`: a
 * goal for an effector the body has not, a segment two goals own, a push or a driven point that
 * is not a number, and a goal the motor does not carry (`MotorControl.carries`).
 */
export function checkCommand(command: BodyCommand, motor: Carrying<"effectors">, spec: BodySpec): void {
  for (const [segment, goal] of Object.entries(command.effectors ?? {})) {
    if (!motor.effectors.some((model) => model.segment === segment)) throw new Error(`no effector ${segment}`);
    if (goal && bearsOn(command, spec, segment)) throw new Error(`two controllers own ${segment}`);
  }
  // A motor asked a speed or level that is not a number would leave its body's island to the
  // engine, which gives it up. An unbounded speed is directional (`MusclePush`).
  for (const push of command.pushes) {
    if (!Number.isFinite(push.level) || Number.isNaN(push.speed)) {
      throw new Error(`a push on ${push.channel} needs a finite level and a speed`);
    }
  }
  const refused = uncarried(command, motor);
  if (refused) throw new Error(`the command layers' motor carries no ${refused}`);
  for (const task of command.points ?? []) {
    if (command.effectors?.[task.segment]) throw new Error(`two controllers own ${task.segment}`);
    const chain = motor.effectors.find((model) => model.segment === task.segment)?.channels ?? [];
    if (command.pushes.some((push) => chain.includes(push.channel))) {
      throw new Error(`a push on ${task.segment}'s chain while its point is driven`);
    }
    if (bearsOn(command, spec, task.segment)) throw new Error(`two controllers own ${task.segment}`);
    if (!task.accel && !task.spin) throw new Error(`a point driven on ${task.segment} needs an acceleration or a spin`);
    const numbers = [...task.accel ?? [], ...task.spin ?? []];
    if (!numbers.every(Number.isFinite)) throw new Error(`a point driven on ${task.segment} needs a finite acceleration and spin`);
  }
}

/** The first goal `command` asks that `motor` does not carry, in the words of its refusal, or null where it carries them all. */
function uncarried(command: BodyCommand, motor: Carrying<"effectors">): string | null {
  const carried = motor.carries;
  if (command.points?.length && !carried.includes("points")) return "driven points";
  if (command.balance && !carried.includes("balance")) return "balance";
  if (command.support && !carried.includes("support")) return "a support";
  if (command.paths && Object.keys(command.paths).length && !carried.includes("paths")) return "freedoms' paths";
  return null;
}

/** **What a body shows the mind that commands it**, read at the start of each control step from the step before. */
/**
 * **An effector as a body sees it** (`BodyView.effectors`): its named points and its turn, in the
 * body frame, and its trusted detached touch where the body reads it.
 */
export interface EffectorView {
  readonly points: Readonly<Record<string, Vector3>>;
  readonly rotation: Quaternion;
  readonly feedback?: EffectorFeedback;
}

export interface BodyView {
  /** Every segment as it is now (`SegmentView`), by name. */
  readonly segments: Readonly<Record<string, SegmentView>>;
  /**
   * Each effector's named points (`rigidPoints`: a hand's knuckles, the points of what it holds) and
   * turn, in the body frame where its goal is set, with its trusted detached touch when the body
   * reads it (`LayerOptions.feedback`).
   */
  readonly effectors: Readonly<Record<string, EffectorView>>;
  /** Each configurable segment: its applied configuration and the one last requested. */
  readonly configurations: Readonly<Record<string, { readonly applied: ConfigurationName; readonly requested: ConfigurationName }>>;
  /** Seconds of the world's clock. */
  readonly time: number;
  /**
   * Seconds of the world's clock at the body's first view, as it was built, that a command is made
   * on: at a delay, the first step a decision is carried out. Where its own time starts,
   * so a body behaves the same in a world that has run before it, and what it takes at birth (the
   * legs' heading, `locomotion`) it takes from the body as it was built.
   */
  readonly born: number;
  /** What the body senses of the world this step (`Senses`): the clock, its side, and every other body. */
  readonly senses: Senses;
  /** Each freedom's angle, rad, by channel name (`jointAngles`). */
  readonly angles: Readonly<Record<string, number>>;
  /** Each effector's named points in the world, and their rigid-body velocities. */
  readonly pointMotion: Readonly<Record<string, Readonly<Record<string, PointMotion>>>>;
  /**
   * The body frame in the world, as the last step left it: the root segment's place and turn
   * (`rootFrameToRef`), the frame an effector's goal is set in. A world point is brought into it with
   * `intoFrameToRef`.
   */
  readonly root: Frame;
  /**
   * The head's centre of mass, world, the segment another body aims high at (`BodySpec.marks`):
   * where a strike's reach is measured from (`placedReach`, `src/skills/reach/arm-reach.ts`).
   */
  readonly head: Vector3;
  /** What the legs publish of how the body stands and steps (`LegsState`): all a skill, a mind or a measure reads of them. */
  readonly legs: LegsState;
  /**
   * Balance's own reading (`BalanceReading`), the same as `legs` and more: read only by balance, its walk
   * (`balanceWalk`) and the tools that measure balance (the lab, research and the hub); every other reader reads `legs`.
   */
  readonly balance: BalanceReading;
  /** What the motor did not carry out of the last step's command (`MotorUnmet`). */
  readonly unmet: MotorUnmet;
  /**
   * The centre of mass's height over the soles' middle in the reference pose, m (`standingHeight`):
   * what the body stands at, whatever posture it was built in.
   */
  readonly standing: number | null;
  /** Whether the body is down (`uprightness`, `src/control/ground.ts`): true while it is, false once it is up again. */
  readonly down: boolean;
  /**
   * Current physical ground support while down, released to another holder, or, once down, while the
   * command asks no balance (an action that holds the legs and asks none, `ActionClaim.legs`); null
   * while the host stands.
   */
  readonly ground: GroundReading | null;
  /** Whether its mind has the body back this step from another holder or from nobody: whatever the mind had under way is over. */
  readonly resumed: boolean;
  /** What the body reads once a step for all its callers (`StepReading`). */
  readonly reading: StepReading;
}

/**
 * **A segment of the body's own as its view shows it**, world: its frame's origin and turn, and that
 * turn at the reference pose; its rigid body's centre of mass, with what it holds, that centre's
 * velocity and its spin, as another body's are sensed (`BodySense.segments`); and whether it is
 * on the body (`attachment`), a part cut off being shown where it lies.
 */
export interface SegmentView {
  readonly position: Vector3;
  readonly rotation: Quaternion;
  readonly rest: Readonly<Pick<Quaternion, "x" | "y" | "z" | "w">>;
  readonly centre: Vector3;
  readonly velocity: Vector3;
  readonly spin: Vector3;
  readonly attached: boolean;
}

/**
 * **What a body's readings are kept by**: an answer every caller shares while what it was read
 * from stands (a foe's colliders, `stepObstacle`; an opening, `SURFACE_AIM`), kept by its reader
 * against this reading's stamp (`BodyViewReader.moved`). It carries nothing from one step to the next, so
 * it is no state.
 */
export interface StepReading {
  /**
   * A count that moves wherever the body's view may have: at each look, after each command and
   * after each physics step. An answer kept from another count is stale; one read of a foe is
   * stale too once that foe's observation time (`BodySense.time`) moves, as the senses show it again.
   */
  readonly stamp: number;
}

/** Where a named point is and how it moves in the world, as the last step left it. */
export interface PointMotion {
  readonly position: Vector3;
  readonly velocity: Vector3;
}

/**
 * The joint servo's time constant, s (`servo`): twelve steps at 120 Hz, a choice, not the servo's
 * floor.
 */
export const SERVO_SECONDS = 0.1;

/** **What the command layers are made with** (`CommandLayers`), beside the body and its clock. */
export interface LayerOptions {
  /** Read each effector's external contacts and striking-point motion into the body's view. */
  readonly feedback?: boolean;
  /** Trusted material contacts of an effector's segment from the last completed step, alongside native solver contacts. */
  readonly contacts?: (segment: string) => readonly EffectorContact[];
  /**
   * The joint servo's time constant, s (`servo`): a goal's error decays as a critically damped
   * motion with natural frequency 1 / servoSeconds.
   */
  readonly servoSeconds: number;
  /** An experiment's balance tuning in place of the balance's constants. */
  readonly balance?: BalanceTuning;
  /** The envelope's own measurement (`research/skills/locomotion/walk/walk-envelope.mjs`): the body has none to read yet. */
  readonly measuring?: boolean;
  /** The configured motor and its implementation-owned calibration (`motorOf`). */
  readonly motor: MotorMaker;
}

/** Research overrides for the command layers: balance tuning and envelope measurement. */
export type Experiment = Pick<LayerOptions, "balance" | "measuring">;
