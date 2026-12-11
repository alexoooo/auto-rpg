import { Quaternion, Vector3 } from "../../math/vector.ts";
import { scoped } from "../../construction.ts";
import type { ColliderShape, EngineJoint, PhysicsWorld, Pose, SegmentBody } from "../../physics/engine.ts";
import type { ReadBody, ReadJoint, ReadSegment } from "../read-body.ts";
import { jointKinematics } from "./joint-kinematics.ts";
import type { StepHost } from "../step-host.ts";
import {
  frameOf,
  localDirection,
  localPoint,
  type BodySpec,
  type ConfigurationName,
  type JointSpec,
  type SegmentFrame,
  type SegmentSpec,
} from "../spec/body.ts";
import type { Vec3 } from "../../quantity.ts";
import { hasProducts, principalOf, type Rigid } from "./rigid.ts";
import { segmentShapes } from "./segment-shapes.ts";
import { rotationOfToRef } from "./joint-state.ts";
import { createConfigurations, type Configurations } from "./configurations.ts";
import { colliderOf } from "./collider.ts";
import { createToes, flatToes, type ToesState } from "./toes.ts";

/**
 * **`buildBody`: bodies and joints from a spec and an initial placement.**
 *
 * Each segment is a dynamic body whose pose sits at the segment frame's origin, turned to its
 * frame (`frameOf`). Its mass, centre of mass and inertia are set from the spec explicitly, so its
 * colliders carry no mass. A segment that holds an item (`BodySpec.held`) is one body with it: its
 * mass properties are the two together (`rigidOf`), turned to their principal axes, and it has a
 * collider for each shape of both. Each joint is a generic joint at the joint's centre whose free
 * angular axes are the spec's freedoms, limited to their ranges; every other axis is locked, and
 * the two segments it joins do not collide with each other (`src/core/physics/engine.ts`).
 *
 * Placement may supply joint angles and a root rotation; otherwise the reference pose applies.
 * Forward kinematics aligns the anchors before construction, preserving anatomical reference
 * frames. A joint that disagrees with its bodies is cleared by flinging the body.
 *
 * Nothing here drives a joint: the muscles do (`src/core/bodies/muscle/driver.ts`). A segment has the
 * declared sole compliance and contact geometry, with the engine's default friction, and collides
 * with everything but its joint partners.
 */

/** A segment as built: as read (`ReadSegment`), with its pose and its engine body. */
export interface BuiltSegment extends ReadSegment {
  readonly pose: Pose;
  readonly body: SegmentBody;
  readonly configuration?: { applied: ConfigurationName; requested: ConfigurationName };
  /** A foot's toes now (`toes.ts`): its body's state, which its `rigid` follows. */
  readonly toes?: ToesState;
  /** A foot's toes at each bend, made once (`toesOf`). */
  readonly bent?: (bend: number) => { readonly rigid: Rigid; readonly collider: ColliderShape };
}

/** A joint as built: as read (`ReadJoint`), with its engine joint. */
interface BuiltJoint extends ReadJoint {
  readonly parent: BuiltSegment;
  readonly child: BuiltSegment;
  readonly joint: EngineJoint;
}

/** A body as built: as read (`ReadBody`), with what acts on it. Its mind is given only the read. */
export interface BuiltBody extends ReadBody {
  /** The physics it was built in. */
  readonly physics: PhysicsWorld;
  readonly segments: ReadonlyMap<string, BuiltSegment>;
  readonly joints: ReadonlyMap<string, BuiltJoint>;
  readonly configurations: Configurations;
  /** Each foot's toes (`toes.ts`), by segment, as plain state. */
  readonly toes: Readonly<Record<string, ToesState>>;
  /**
   * The share of their peak torques each freedom's muscles give now, in its joints' order and each
   * joint's freedoms' (the muscle channels'), 1 whole, as plain state: a wound writes it
   * (`crippleLimb`), and every reader of a peak torque reads it through its joint (`ReadJoint.strength`).
   */
  readonly strength: Float64Array;
  dispose(): void;
}

interface Placement {
  /** Where the body frame's origin, between the soles, is put in the world. */
  readonly position: Vec3;
  /** Initial rotation of the body frame about its origin, xyzw; normalized during construction. */
  readonly rotation?: readonly [number, number, number, number];
  /** Initial angles by joint, in each freedom's declared sense; omitted joints start at zero. */
  readonly joints?: Readonly<Record<string, readonly number[]>>;
}
interface InitialPose {
  readonly position: Vector3;
  readonly rotation: Quaternion;
}

const v3 = (v: Vec3): Vector3 => new Vector3(v[0], v[1], v[2]);

function buildSegment(body: BodySpec, spec: SegmentSpec, placement: Placement, world: StepHost, start?: InitialPose): BuiltSegment {
  const { frame, rigid, initial, poses, bent, rigidAt } = segmentShapes(body, spec);
  const pose: Pose = { name: `${body.model}.${spec.name}`, position: v3(frame.origin).addInPlace(v3(placement.position)),
    rotation: Quaternion.RotationQuaternionFromAxis(v3(frame.x), v3(frame.y), v3(frame.z)) };
  const rest = pose.rotation.clone();
  if (start) {
    pose.position.copyFrom(start.position);
    pose.rotation.copyFrom(start.rotation);
  }
  // A configured segment's collider is its initial pose's from the first step, as `configuration.applied` says.
  const shapes = poses ? poses[initial!]!.rigid.shapes : rigid.shapes;
  const [xx, yy, zz] = rigid.tensor;
  const principal = hasProducts(rigid.tensor) ? principalOf(rigid.tensor) : null;
  const physics = world.physics.addBody(pose, shapes.map((shape) => colliderOf(frame, shape)), {
    mass: rigid.mass,
    centre: localPoint(frame, rigid.centre),
    moments: principal ? principal.moments : [xx, yy, zz],
    orientation: principal
      ? Quaternion.RotationQuaternionFromAxis(v3(principal.axes[0]), v3(principal.axes[1]), v3(principal.axes[2]))
      : Quaternion.Identity(),
  }, { materials: rigid.owners.map((owner) => {
    const surface = (() => {
      switch (owner.kind) {
        case "segment": return spec.surface;
        case "region": return owner.region.surface;
        case "carried": return undefined;
        case "carried-region": return owner.region.surface;
        default: {
          const never: never = owner;
          throw new Error(`unknown material owner ${JSON.stringify(never)}`);
        }
      }
    })();
    return {
      ...(surface?.friction ? { friction: surface.friction.value } : {}) };
  }) });
  const configuration = spec.configurations ? { applied: initial!, requested: initial! } : undefined;
  const toes = spec.toes ? flatToes() : undefined;
  return {
    spec,
    frame,
    pose,
    body: physics,
    rest,
    ...(configuration ? { configuration } : {}),
    ...(poses ? { poses } : {}),
    ...(toes && bent ? { toes, bent } : {}),
    get rigid() { return rigidAt(configuration?.applied, toes); },
  };
}

/** The rotation taking a frame's own x, y and z onto `x`, `y` and `z`, given in that frame. */
const frameRotation = (x: Vec3, y: Vec3, z: Vec3): Quaternion => Quaternion.RotationQuaternionFromAxis(v3(x), v3(y), v3(z));

function buildJoint(spec: JointSpec, parent: BuiltSegment, child: BuiltSegment, world: StepHost, strength: Float64Array): BuiltJoint {
  const { dofs, axes } = jointKinematics(spec);
  const { x, y, z } = axes;
  const centre = spec.centre.value;
  const inFrame = (frame: SegmentFrame) => frameRotation(localDirection(frame, x), localDirection(frame, y), localDirection(frame, z));
  const joint = world.physics.addJoint(parent.body, child.body, {
    anchorParent: localPoint(parent.frame, centre),
    anchorChild: localPoint(child.frame, centre),
    frameParent: inFrame(parent.frame),
    frameChild: inFrame(child.frame),
    limits: dofs.map(({ spec: { min, max }, sign }) => (sign > 0 ? [min.value, max.value] as const : [-max.value, -min.value] as const)),
    ...(dofs.some(d => d.spec.passive) ? { springs: dofs.map(d => d.spec.passive ? {
      rest: d.sign * d.spec.passive.rest.value, stiffness: d.spec.passive.stiffness.value, damping: d.spec.passive.damping.value,
    } : null) } : {}),
  });
  return { spec, parent, child, joint, dofs, axes, strength: (dof) => strength[dof]!, attached: () => joint.attached };
}

/** Compute a connected tree's initial pose before creating any physical segment or joint. */
function initialPoses(spec: BodySpec, placement: Placement): ReadonlyMap<string, InitialPose> | undefined {
  if (placement.position.length !== 3 || !Array.from(placement.position).every(Number.isFinite)) throw new Error("invalid body placement");
  if (!placement.rotation && !Object.keys(placement.joints ?? {}).length) return undefined;
  const components = placement.rotation ?? [0, 0, 0, 1];
  const lengthSquared = components.reduce((sum, v) => sum + v * v, 0);
  if (components.length !== 4 || !Array.from(components).every(Number.isFinite)
    || !(lengthSquared > 0) || !Number.isFinite(lengthSquared)) throw new Error("invalid initial body rotation");
  const rotation = new Quaternion(...components).normalize();
  const segments = new Map(spec.segments.map((s) => [s.name, s]));
  const joints = new Map(spec.joints.map((j) => [j.name, j]));
  const parent = new Map(spec.joints.map((j) => [j.child, j]));
  if (segments.size !== spec.segments.length || joints.size !== spec.joints.length || parent.size !== spec.joints.length
    || spec.joints.some((j) => !segments.has(j.parent) || !segments.has(j.child))) throw new Error("initial pose requires a body tree");
  const roots = spec.segments.filter((s) => !parent.has(s.name));
  if (roots.length !== 1) throw new Error("initial pose requires one root");
  for (const [name, angles] of Object.entries(placement.joints ?? {})) {
    const joint = joints.get(name);
    if (!joint || !Array.isArray(angles) || angles.length !== joint.dofs.length
      || !angles.every((v, i) => Number.isFinite(v) && v >= joint.dofs[i]!.min.value && v <= joint.dofs[i]!.max.value)) {
      throw new Error(`invalid initial angles for ${name}`);
    }
  }
  const frames = new Map(spec.segments.map((s) => [s.name, frameOf(s)]));
  const poses = new Map<string, InitialPose>();
  const visiting = new Set<string>();
  const poseOf = (name: string): InitialPose => {
    const existing = poses.get(name);
    if (existing) return existing;
    if (visiting.has(name)) throw new Error("initial pose contains a joint cycle");
    visiting.add(name);
    const frame = frames.get(name)!;
    const rest = frameRotation(frame.x, frame.y, frame.z);
    const joint = parent.get(name);
    let position: Vector3;
    let turn: Quaternion;
    if (!joint) {
      position = v3(frame.origin).applyRotationQuaternionToRef(rotation, new Vector3()).addInPlace(v3(placement.position));
      turn = rotation.multiply(rest);
    } else {
      const above = poseOf(joint.parent);
      const parentFrame = frames.get(joint.parent)!;
      const carry = above.rotation.multiply(Quaternion.Inverse(frameRotation(parentFrame.x, parentFrame.y, parentFrame.z)));
      const { axes, dofs } = jointKinematics(joint);
      const angles = placement.joints?.[joint.name] ?? joint.dofs.map(() => 0);
      const native = [0, 1, 2].map((i) => i < angles.length ? dofs[i]!.sign * angles[i]! : 0);
      turn = carry.multiply(rotationOfToRef(axes, native[0]!, native[1]!, native[2]!, new Quaternion())).multiply(rest);
      position = v3(localPoint(parentFrame, joint.centre.value))
        .applyRotationQuaternionToRef(above.rotation, new Vector3())
        .addInPlace(above.position);
      position.subtractInPlace(v3(localPoint(frame, joint.centre.value)).applyRotationQuaternionToRef(turn, new Vector3()));
    }
    const result = { position, rotation: turn };
    poses.set(name, result);
    visiting.delete(name);
    return result;
  };
  for (const segment of spec.segments) poseOf(segment.name);
  return poses;
}

/** Build `spec` at its declared initial pose, with coincident joint anchors before physics starts. */
export function buildBody(spec: BodySpec, world: StepHost, placement: Placement): BuiltBody {
  const poses = initialPoses(spec, placement);
  return scoped((lifetime) => {
    const segments = new Map<string, BuiltSegment>();
    for (const segment of spec.segments) {
      if (segments.has(segment.name)) throw new Error(`${spec.model} names ${segment.name} twice`);
      const made = buildSegment(spec, segment, placement, world, poses?.get(segment.name));
      lifetime.own({ dispose: () => world.physics.removeBody(made.body) });
      segments.set(segment.name, made);
    }
    for (const carried of spec.held ?? []) {
      if (!segments.has(carried.segment)) throw new Error(`${spec.model} has no ${carried.segment} to hold ${carried.item.name}`);
    }
    const joints = new Map<string, BuiltJoint>();
    const strength = new Float64Array(spec.joints.reduce((sum, joint) => sum + joint.dofs.length, 0)).fill(1);
    let channel = 0;
    for (const joint of spec.joints) {
      const parent = segments.get(joint.parent);
      const child = segments.get(joint.child);
      if (!parent || !child) throw new Error(`${spec.model}'s ${joint.name} joins a segment it does not have`);
      joints.set(joint.name, buildJoint(joint, parent, child, world, strength.subarray(channel, channel += joint.dofs.length)));
    }
    const configurations = lifetime.own(createConfigurations(spec, segments, world));
    const toes = lifetime.own(createToes([...segments.values()], world));
    return {
      spec, physics: world.physics, segments, joints,
      configurations, toes: toes.state, strength,
      dispose: lifetime.dispose,
    };
  });
}
