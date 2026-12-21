import { rigidPoints } from "../core/bodies/build/rigid.ts";
import { Quaternion, Vector3 } from "../core/math/vector.ts";
import type { OwnBody } from "../core/bodies/own-body.ts";
import { NOTHING_SENSED, type Senses } from "../core/bodies/senses.ts";
import { attachment, type ReadBody, type ReadSegment } from "../core/bodies/read-body.ts";
import { centreOfToRef } from "../core/bodies/read-motion.ts";
import { dot } from "../core/bodies/spec/vec.ts";
import type { BodyView, EffectorView, PointMotion, SegmentView } from "./body.ts";
import type { EffectorFeedback } from "./effector-feedback.ts";
import { groundReading, type GroundReader } from "./ground-reading.ts";
import { uprightness, type Uprightness } from "./ground.ts";
import { rootFrameToRef } from "./kinematics.ts";
import { carries, type Carrying } from "./motor.ts";
import { centreReading } from "./observation.ts";

/** What a body's view is read with, beside the body itself. */
interface BodyViewParts {
  /** The body's motor. The view shows its reading and what it left unmet, in its root's frame. */
  readonly motor: Carrying<"effectors">;
  /** The centre of mass's height over the soles at the reference pose (`BodyView.standing`), or null. */
  readonly standing: number | null;
  /** Each effector's touch by its segment (`effectorFeedback`), or null where the body reads none. */
  readonly feedback: Readonly<Record<string, EffectorFeedback>> | null;
  /** The control step, s. */
  readonly dt: number;
}

/** A named point of an effector, with the reader of its motion. */
interface PointSample {
  readonly segment: string;
  readonly name: string;
  readonly motion: PointMotion;
  update(): void;
}

/**
 * **The reader of a body's view** (`BodyView`). It reads the body as its spec has it: each
 * effector's named points and their motion, the head where another body aims high
 * (`BodySpec.marks`), and what bears it on the ground (`groundReading`). The view's own fields are
 * its state: between steps a view shows the step its state is of.
 *
 * Whoever owns it calls `read` or `show` each step, and tells it what the view cannot read of the
 * body: when the body's own time starts (`bornAt`), when the body changes hands (`givenAway`,
 * `takenBack`, `decided`), and the height the last command held it low at (`holdLow`).
 */
export class BodyViewReader {
  /** The view it reads into. One object for the body's life. */
  readonly view: BodyView;
  /** Its memory: every field the view shows that changes step to step, and the flags below. */
  readonly state: {
    readonly effectors: Record<string, EffectorView>;
    readonly segments: Record<string, { -readonly [K in keyof SegmentView]: SegmentView[K] }>;
    time: number;
    /** The time the body's own time starts at (`BodyView.born`), or null before it has. */
    born: number | null;
    readonly angles: Record<string, number>;
    readonly pointMotion: Record<string, Record<string, PointMotion>>;
    readonly root: { position: Vector3; rotation: Quaternion };
    readonly head: Vector3;
    down: boolean;
    /** The height the last command held the body low at with no balance (`BodyCommand.held`), m, or null. */
    held: number | null;
    readonly ground: object;
    /** Whether another has the body (`givenAway`): the ground is then read whatever the balance. */
    released: boolean;
    groundActive: boolean;
    /** Whether the body is back with its mind and no decision has been queued since (`BodyView.resumed`). */
    resumed: boolean;
    /** Whether the body was read this step before its senses are shown. `read` sets it and `show` clears it. */
    felt: boolean;
  };
  private readonly built: ReadBody;
  /** Whether a segment is on the body now (`SegmentView.attached`). */
  private readonly attached: (segment: ReadSegment) => boolean;
  private readonly muscles: OwnBody["muscles"];
  private readonly motor: Carrying<"effectors">;
  private readonly balancing: Carrying<"balance"> | null;
  private readonly supporting: Carrying<"support"> | null;
  private readonly points: readonly PointSample[];
  private readonly head: { centre: Vector3; update(): void };
  private readonly upright: Uprightness;
  private readonly ground: GroundReader;
  // Work vectors of one read. They carry nothing between calls.
  private readonly inverse = new Quaternion();
  private readonly segmentTurn = new Quaternion();
  private readonly rootTurn = new Quaternion();
  // The step's own reading: the stamp, which moves wherever the view may, and the senses last
  // shown, which are shown again every step. It is no state and carries nothing on.
  private readonly step: { stamp: number; senses: Senses };

  constructor(own: OwnBody, parts: BodyViewParts) {
    const { built, muscles } = own;
    const { motor, feedback } = parts;
    this.built = built;
    this.muscles = muscles;
    this.motor = motor;
    this.balancing = carries(motor, "balance") ? motor : null;
    this.supporting = carries(motor, "support") ? motor : null;
    this.points = (own.spec.effectors ?? []).flatMap((effector) => {
      const segment = built.segments.get(effector.segment);
      if (!segment) throw new Error(`no effector segment ${effector.segment}`);
      return [...rigidPoints(own.spec, segment.spec).keys()].map((name) => pointSample(built, effector.segment, name));
    });
    this.head = centreReading(built, own.spec.marks.high);
    this.upright = uprightness(built);
    this.ground = groundReading(built, parts.dt);
    const pointMotion = Object.fromEntries((own.spec.effectors ?? []).map((effector) => {
      const mine = this.points.filter((point) => point.segment === effector.segment);
      return [effector.segment, Object.fromEntries(mine.map((point) => [point.name, point.motion]))];
    }));
    const effectors: Record<string, EffectorView> = Object.fromEntries(motor.effectors.map((model) => [model.segment, {
      points: Object.fromEntries(Object.keys(model.points).map((name) => [name, new Vector3()])),
      rotation: new Quaternion(),
      ...(feedback ? { feedback: feedback[model.segment]! } : {}),
    }]));
    this.attached = attachment(built);
    const segments = Object.fromEntries([...built.segments].map(([name, segment]) => {
      const rest = Object.freeze({ x: segment.rest.x, y: segment.rest.y, z: segment.rest.z, w: segment.rest.w });
      return [name, {
        position: new Vector3(),
        rotation: new Quaternion(),
        rest,
        centre: new Vector3(),
        velocity: new Vector3(),
        spin: new Vector3(),
        attached: true,
      }];
    }));
    const state: BodyViewReader["state"] = {
      effectors,
      segments,
      time: 0,
      born: null,
      angles: {},
      pointMotion,
      root: { position: new Vector3(), rotation: new Quaternion() },
      head: this.head.centre,
      down: false,
      held: null,
      ground: this.ground.state,
      released: false,
      groundActive: false,
      resumed: false,
      felt: false,
    };
    this.state = state;
    const step = { stamp: 0, senses: NOTHING_SENSED };
    this.step = step;
    const groundState = this.ground.state;
    this.view = {
      configurations: built.configurations.state,
      effectors,
      segments,
      get time() { return state.time; },
      get born() { return state.born ?? state.time; },
      get senses() { return step.senses; },
      angles: state.angles,
      pointMotion,
      root: state.root,
      head: this.head.centre,
      legs: motor.reading,
      balance: motor.reading,
      unmet: motor.unmet,
      standing: parts.standing,
      get down() { return state.down; },
      get ground() { return state.groundActive ? groundState.reading : null; },
      get resumed() { return state.resumed; },
      reading: { get stamp() { return step.stamp; } },
    };
  }

  /** Says the view may have changed: an answer kept against the step's reading is stale (`StepReading.stamp`). */
  moved(): void {
    this.step.stamp++;
  }

  /** Reads the body as it is at `time`: everything the view shows but the senses. */
  read(time: number): void {
    const { built, muscles, motor, state } = this;
    const { angles, segments, effectors } = state;
    this.moved();
    state.felt = true;
    state.time = time;
    const channels = muscles.channels;
    for (let i = 0; i < channels.length; i++) angles[channels[i]!.name] = muscles.angle(i);
    for (let i = 0; i < this.points.length; i++) this.points[i]!.update();
    rootFrameToRef(motor.root, state.root);
    for (const name in segments) {
      const segment = built.segments.get(name)!;
      const shown = segments[name]!;
      shown.position.copyFrom(segment.pose.position);
      shown.rotation.copyFrom(segment.pose.rotation);
      centreOfToRef(segment, shown.centre);
      segment.body.linearVelocityToRef(shown.velocity);
      segment.body.angularVelocityToRef(shown.spin);
      shown.attached = this.attached(segment);
    }
    for (const segment in effectors) {
      const out = effectors[segment]!;
      const part = built.segments.get(segment)!;
      for (const name in out.points) motor.pointToRef(segment, name, out.points[name]!);
      part.pose.rotation.multiplyToRef(Quaternion.InverseToRef(part.rest, this.inverse), this.segmentTurn);
      Quaternion.InverseToRef(state.root.rotation, this.rootTurn).multiplyToRef(this.segmentTurn, out.rotation).normalize();
    }
    this.head.update();
    motor.read();
    const standing = this.balancing?.standing ?? null;
    const borne = standing !== null || (this.supporting?.supported ?? null) !== null;
    state.down = this.upright.down(standing ? standing.height : state.held ?? undefined, standing?.pose !== undefined);
    state.groundActive = state.down || state.released || state.groundActive && !borne;
    if (state.groundActive) this.ground.read();
    else this.ground.reset();
  }

  /** Shows `senses` in the view, and reads the body too unless `read` read it this step. */
  show(senses: Senses): void {
    if (this.state.felt) this.moved();
    else this.read(senses.time);
    this.state.felt = false;
    this.step.senses = senses;
  }

  /** Says the body's own time starts at `time` (`BodyView.born`), where it has not started. */
  bornAt(time: number): void {
    this.state.born ??= time;
  }

  /** Says the last command held the body low at `height` m with no balance (`BodyCommand.held`), or at none with null. */
  holdLow(height: number | null): void {
    this.state.held = height;
  }

  /** Says another has the body, or nobody. */
  givenAway(): void {
    this.state.released = true;
  }

  /** Says the body is back with its mind. The view says so until a decision is queued (`decided`). */
  takenBack(): void {
    this.state.released = false;
    this.state.resumed = true;
  }

  /** Says its mind has queued a decision: the body is no longer just back. */
  decided(): void {
    this.state.resumed = false;
    this.moved();
  }
}

/** A segment's named point and its rigid-body velocity, read without differencing corrected poses. */
function pointSample(built: ReadBody, segment: string, point: string): PointSample {
  const part: ReadSegment | undefined = built.segments.get(segment);
  const named = part && rigidPoints(built.spec, part.spec).get(point);
  if (!part || !named) throw new Error(`${built.spec.model} has no point ${point} at ${segment}`);
  const { origin, x, y, z } = part.frame;
  const local = (p: readonly number[]): Vector3 => {
    const o = p.map((c, i) => c - origin[i]!);
    return new Vector3(dot(o, x), dot(o, y), dot(o, z));
  };
  // The rigid body's centre, and from it to the named point, in the segment's frame.
  const centre = local(part.rigid.centre);
  const arm = local(named.value).subtractInPlace(centre);
  const lever = new Vector3();
  const angular = new Vector3();
  const motion: PointMotion = { position: new Vector3(), velocity: new Vector3() };
  return {
    segment,
    name: point,
    motion,
    update() {
      const turn = part.pose.rotation;
      arm.applyRotationQuaternionToRef(turn, lever);
      centre.applyRotationQuaternionToRef(turn, motion.position).addInPlace(part.pose.position).addInPlace(lever);
      part.body.linearVelocityToRef(motion.velocity);
      part.body.angularVelocityToRef(angular);
      motion.velocity.addInPlace(Vector3.CrossToRef(angular, lever, angular));
    },
  };
}
