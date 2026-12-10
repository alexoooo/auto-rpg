import { Quaternion, Vector3 } from "../core/math/vector.ts";
import { jointKinematics } from "../core/bodies/build/joint-kinematics.ts";
import {
  halfTansToRef, motionAxesOfHalfTansToRef, rotationOfHalfTansToRef, rotationOfToRef, turningOfHalfTansToRef,
} from "../core/bodies/build/joint-state.ts";
import type { BodySpec } from "../core/bodies/spec/body.ts";
import type { Vec3 } from "../core/quantity.ts";
import type { Pose } from "../core/bodies/spec/pose.ts";
import { linearWork, solve3To, solveLinearTo, type LinearWork } from "../core/math/flat.ts";
import { hypot, normIn } from "../core/math/real.ts";
import { spinBetweenToRef } from "../core/math/turn.ts";
import { channelName } from "../core/bodies/muscle/driver.ts";
import type { JointKinematics, ReadBody, ReadJoint, ReadSegment } from "../core/bodies/read-body.ts";

/**
 * **A body's kinematics in its joints' angles**, in the root's frame: where a point on a segment is
 * when the joints between it and the root stand at given angles, and the angles that put it at a
 * given place (inverse kinematics).
 *
 * The root's frame is the body frame carried by the root: a point is where it would be were the
 * root at its reference pose. A hand goal "in the body frame" is in this frame, so it moves with the
 * pelvis. Angles are each freedom's, in its own sense, as `jointAngles` reads them, and a joint's
 * rotation is theirs composed as the engine's limits measure them (`anglesOf`, `rotationOfToRef`):
 * each angle is twice the atan2 of its axis's part of the rotation against the scalar part, a
 * locked axis's part zero. A child's turn from its reference pose is its
 * parent's times its joint's (`relativeRotationToRef`: rel = D_parent^-1 D_child), and a point on it
 * swings about its joint's centre.
 */

/** The joints from the root out to `segment`, root first. */
export function chainTo(built: ReadBody, segment: ReadSegment): ReadJoint[] {
  const byChild = new Map([...built.joints.values()].map((joint) => [joint.child, joint]));
  const chain: ReadJoint[] = [];
  for (let joint = byChild.get(segment); joint; joint = byChild.get(joint.parent)) chain.unshift(joint);
  return chain;
}

/**
 * The joints from `spec`'s root out to its segment `segment`, root first, as `chainTo` walks a
 * built body's: what a pose is solved in before the body is built.
 */
export function specChainTo(spec: BodySpec, segment: string): JointKinematics[] {
  const byChild = new Map(spec.joints.map((joint) => [joint.child, joint]));
  const chain: JointKinematics[] = [];
  for (let joint = byChild.get(segment); joint; joint = byChild.get(joint.parent)) chain.unshift(jointKinematics(joint));
  return chain;
}

/**
 * `pose` as a placement's angles by joint (`buildBody`): each joint a channel of `pose` names
 * (`channelName`), its freedoms at the pose's angles read within their ranges, a freedom it does
 * not name at zero. A body built so stands in the pose from its first step.
 */
export function poseAngles(spec: BodySpec, pose: Pose): Record<string, number[]> {
  const angles: Record<string, number[]> = {};
  for (const joint of spec.joints) {
    const kinematics = jointKinematics(joint);
    const named = joint.dofs.map((_, k) => pose[channelName(kinematics, k)]);
    if (named.every((angle) => angle === undefined)) continue;
    angles[joint.name] = joint.dofs.map((dof, k) => Math.min(dof.max.value, Math.max(dof.min.value, named[k] ?? 0)));
  }
  return angles;
}

const scratch = { a: new Quaternion(), b: new Quaternion(), d: new Quaternion(), v: new Vector3(), at: new Vector3() };

/** `joint`'s rotation at `angles` (each freedom's, its own sense), body frame: `jointAngles` undone. */
export function rotationAtToRef(joint: JointKinematics, angles: readonly number[], out: Quaternion): Quaternion {
  return rotationOfToRef(joint.axes, engineAngle(joint, angles, 0), engineAngle(joint, angles, 1), engineAngle(joint, angles, 2), out);
}

/** Freedom `k` of `joint` at `angles` in the engine's sense, a locked one at zero. */
function engineAngle(joint: JointKinematics, angles: readonly number[], k: number): number {
  return k < joint.dofs.length ? joint.dofs[k]!.sign * angles[k]! : 0;
}

/**
 * Where `point` (body frame, reference pose, on the chain's last segment) is in the root's frame
 * with the chain's joints at `angles` (by joint, in the chain's order).
 */
export function pointAtToRef(
  chain: readonly JointKinematics[], angles: readonly (readonly number[])[], point: Vec3, out: Vector3,
): Vector3 {
  const turn = scratch.d.copyFromFloats(0, 0, 0, 1);
  const first = chain[0]!.spec.centre.value;
  out.set(first[0], first[1], first[2]);
  chain.forEach((joint, j) => {
    turn.multiplyInPlace(rotationAtToRef(joint, angles[j]!, scratch.b));
    const centre = joint.spec.centre.value;
    const next = j + 1 < chain.length ? chain[j + 1]!.spec.centre.value : point;
    scratch.v.set(next[0] - centre[0], next[1] - centre[1], next[2] - centre[2]).applyRotationQuaternionToRef(turn, scratch.v);
    out.addInPlace(scratch.v);
  });
  return out;
}

/**
 * What a walk of a chain leaves (`walkTo`): the turn of everything before each joint; each
 * joint's centre as the chain stands; the turn of the chain's last segment; each joint's half
 * tangents, three a joint (`halfTansToRef`); and, for each freedom asked for, its spin: the axis,
 * root's frame, that everything beyond its joint turns about for a unit of its rate, from its
 * joint's axes and turning (`motionAxesToRef`, `turningToRef`), kept for each joint so that each
 * keeps its size. Grown to the longest chain walked in it: a walk writes every entry it or its
 * reader reads.
 */
interface ChainWalk {
  readonly before: Quaternion[];
  readonly centre: Vector3[];
  readonly last: Quaternion;
  half: Float64Array;
  readonly spin: Vector3[];
  readonly axes: [number, number, number][][];
  readonly turning: number[][][];
}

function chainWalk(): ChainWalk {
  return { before: [], centre: [], last: new Quaternion(), half: new Float64Array(0), spin: [], axes: [], turning: [] };
}

/**
 * Walk `chain` at `angles`, into `walk`. A freedom's spin is its joint's axes (`motionAxesToRef`,
 * which leans a two-freedom joint's as its lock asks) summed by what each freedom's speed is for a
 * unit of this one's rate (`turningToRef`), turned by everything before the joint.
 */
function walkTo(
  walk: ChainWalk, chain: readonly JointKinematics[], angles: readonly (readonly number[])[], free: readonly ReachFreedom[],
): void {
  const { before, centre, last, spin, axes, turning } = walk;
  if (walk.half.length < 3 * chain.length) walk.half = new Float64Array(3 * chain.length);
  const { half } = walk;
  last.copyFromFloats(0, 0, 0, 1);
  for (let j = 0; j < chain.length; j++) {
    const joint = chain[j]!;
    const at = (centre[j] ??= new Vector3());
    const c = joint.spec.centre.value;
    (before[j] ??= new Quaternion()).copyFrom(last);
    if (j === 0) at.set(c[0], c[1], c[2]);
    else {
      const from = chain[j - 1]!.spec.centre.value;
      scratch.v.set(c[0] - from[0], c[1] - from[1], c[2] - from[2]).applyRotationQuaternionToRef(last, scratch.v);
      at.copyFrom(centre[j - 1]!).addInPlace(scratch.v);
    }
    halfTansToRef(joint, angles[j]!, half, 3 * j);
    last.multiplyInPlace(rotationOfHalfTansToRef(joint.axes, half, 3 * j, scratch.b));
  }
  let read = -1;
  for (let c = 0; c < free.length; c++) {
    const f = free[c]!;
    const joint = chain[f.joint]!;
    const jointAxes = (axes[f.joint] ??= []);
    const jointTurning = (turning[f.joint] ??= []);
    if (f.joint !== read) {
      motionAxesOfHalfTansToRef(joint, half, 3 * f.joint, jointAxes);
      turningOfHalfTansToRef(joint, half, 3 * f.joint, jointTurning);
      read = f.joint;
    }
    let x = 0;
    let y = 0;
    let z = 0;
    for (let i = 0; i < joint.dofs.length; i++) {
      const axis = jointAxes[i]!;
      const share = jointTurning[i]![f.k]!;
      x += axis[0] * share;
      y += axis[1] * share;
      z += axis[2] * share;
    }
    (spin[c] ??= new Vector3()).set(x, y, z).applyRotationQuaternionToRef(before[f.joint]!, spin[c]!);
  }
}

/** Where `point` of the last segment of the chain walked into `walk` is, root's frame: `pointAtToRef`'s answer, by the walk's sums. */
function walkedPointToRef(walk: ChainWalk, chain: readonly JointKinematics[], point: Vec3, out: Vector3): Vector3 {
  const end = chain.length - 1;
  const c = chain[end]!.spec.centre.value;
  scratch.v.set(point[0] - c[0], point[1] - c[1], point[2] - c[2]).applyRotationQuaternionToRef(walk.last, scratch.v);
  return out.copyFrom(walk.centre[end]!).addInPlace(scratch.v);
}

/**
 * How a point at `at` moves for a unit of the walked chain's freedom `c` of joint `joint`: its spin
 * crossed with the arm from the joint's centre, into `out` from `from` on.
 */
function walkedColumn(walk: ChainWalk, c: number, joint: number, at: Vector3, out: number[] | Float64Array, from: number): void {
  const w = walk.spin[c]!;
  const centre = walk.centre[joint]!;
  const x = at.x - centre.x;
  const y = at.y - centre.y;
  const z = at.z - centre.z;
  out[from] = w.y * z - w.z * y;
  out[from + 1] = w.z * x - w.x * z;
  out[from + 2] = w.x * y - w.y * x;
}

/**
 * Where `point` (body frame, reference pose, on `segment`) stands now, in `root`'s frame, from the
 * poses' `position` and `rotation`: a segment's pose carries its reference pose by its turn since
 * then, rotation times rest^-1.
 */
export function pointNowToRef(segment: ReadSegment, root: ReadSegment, point: Vec3, out: Vector3): Vector3 {
  const origin = segment.frame.origin;
  Quaternion.InverseToRef(segment.rest, scratch.a);
  segment.pose.rotation.multiplyToRef(scratch.a, scratch.d);
  out.set(point[0] - origin[0], point[1] - origin[1], point[2] - origin[2])
    .applyRotationQuaternionToRef(scratch.d, out)
    .addInPlace(segment.pose.position);
  // Into the root's frame: its turn undone about its position.
  out.subtractInPlace(root.pose.position);
  root.rest.multiplyToRef(Quaternion.InverseToRef(root.pose.rotation, scratch.a), scratch.d);
  out.applyRotationQuaternionToRef(scratch.d, out);
  const rootOrigin = root.frame.origin;
  return out.addInPlaceFromFloats(rootOrigin[0], rootOrigin[1], rootOrigin[2]);
}

/** A frame in the world: a point `p` of it is at `position + rotation p`. */
export interface Frame {
  readonly position: Vector3;
  readonly rotation: Quaternion;
}

/**
 * The root's frame in the world, from `root`'s pose, into `out`: what `pointNowToRef` undoes, the
 * root's turn since its reference pose about its position.
 */
export function rootFrameToRef(root: ReadSegment, out: Frame): Frame {
  root.pose.rotation.multiplyToRef(Quaternion.InverseToRef(root.rest, scratch.a), out.rotation);
  const origin = root.frame.origin;
  scratch.v.set(origin[0], origin[1], origin[2]).applyRotationQuaternionToRef(out.rotation, scratch.v);
  out.position.copyFrom(root.pose.position).subtractInPlace(scratch.v);
  return out;
}

/** The world point `world` in `frame`: what is left of the frame's place, turned by its turn's conjugate. */
export function intoFrameToRef(frame: Frame, world: Vec3, out: Vector3): Vector3 {
  out.set(world[0], world[1], world[2]).subtractInPlace(frame.position);
  return out.applyRotationQuaternionToRef(Quaternion.InverseToRef(frame.rotation, scratch.a), out);
}

/** A point of the chain's last segment (body frame, reference pose, m) and where it goes (root's frame, m). */
interface ReachTask {
  readonly point: Vec3;
  readonly target: Vec3;
}

/** What `solveReach` may move: freedom `k` of the chain's joint `joint`, within `[min, max]`, drawn toward `preferred`. */
interface ReachFreedom {
  readonly joint: number;
  readonly k: number;
  readonly min: number;
  readonly max: number;
  readonly preferred: number;
}

/** What a solve may do beside its passes: take a chain straight at a stop off it where the place is nearer (`unbent`). */
export interface ReachWays { readonly unbend?: boolean }

/**
 * How a solve ended: the passes it took, and whether it stopped of itself (no angle moved
 * `IK_TOLERANCE` in its last pass) or at `IK_PASSES`.
 */
export interface ReachEnd {
  passes: number;
  still: boolean
}

/** Segment turn since reference, in the root frame, with a positional lever for angular rows. */
export interface ReachOrientation {
  readonly target: Quaternion;
  readonly lever: number
}

/** The rows a reach of `tasks` tasks asks: one point's three, and a second point's two more. */
function rowsOf(tasks: number): number {
  return tasks === 1 ? 3 : 5;
}

/**
 * What `solveReach` works in, for up to `freedoms` freedoms: the walk of the chain; each freedom's
 * column of J (`stride` entries, the most rows a reach asks), range, whether it is stuck, its step
 * and the posture's pull on it; the tasks' errors; J J' and the system a pass solves (rows by rows,
 * end to end); J times the pull; the two answers; the line from the first point to the second, a
 * direction square to it, and the second point's column; and the places the solve goes to, the
 * first point's and the second's (`placesTo`). A solve writes every entry it reads.
 */
export interface ReachWork {
  readonly freedoms: number;
  readonly stride: number;
  readonly walk: ChainWalk;
  readonly J: Float64Array;
  readonly least: Float64Array;
  readonly most: Float64Array;
  readonly stuck: Uint8Array;
  readonly steps: Float64Array;
  readonly toward: Float64Array;
  readonly e: Float64Array;
  readonly JJ: Float64Array;
  readonly A: Float64Array;
  readonly Jp: Float64Array;
  readonly y: Float64Array;
  readonly z: Float64Array;
  readonly line: Float64Array;
  readonly square: Float64Array;
  readonly column: Float64Array;
  readonly goal: Float64Array;
  readonly linear: LinearWork;
  readonly at: Vector3;
  readonly at2: Vector3;
}

export function reachWork(freedoms: number): ReachWork {
  const stride = 6;
  return {
    freedoms,
    stride,
    walk: chainWalk(),
    J: new Float64Array(freedoms * stride),
    least: new Float64Array(freedoms),
    most: new Float64Array(freedoms),
    stuck: new Uint8Array(freedoms),
    steps: new Float64Array(freedoms),
    toward: new Float64Array(freedoms),
    e: new Float64Array(stride),
    JJ: new Float64Array(stride * stride),
    A: new Float64Array(stride * stride),
    Jp: new Float64Array(stride),
    y: new Float64Array(stride),
    z: new Float64Array(stride),
    line: new Float64Array(3),
    square: new Float64Array(3),
    column: new Float64Array(3),
    goal: new Float64Array(6),
    linear: linearWork(stride),
    at: new Vector3(),
    at2: new Vector3(),
  };
}

/**
 * The angles that carry out `tasks`, moving only `free` and holding every other angle in
 * `angles` as given; `angles` is the start and is overwritten with the answer. Returns the
 * greatest distance left over the tasks, m, and says in `end`, if given, how it ended. It works
 * in `work`, made for at least as many freedoms as `free`.
 *
 * One point with an independent orientation asks six rows, with angular errors scaled by its lever.
 * One point alone asks three rows. Two are two points of one rigid body, which
 * can be asked five things, not six: the first point's place, and the second's error taken across
 * the line between the two points as they lie (two rows, along two directions square to it), the
 * distance along that line being the body's own.
 *
 * Damped least squares: each pass moves the free angles by J+ e, J's pseudo-inverse damped by
 * `IK_DAMPING` so a straight arm does not fling, plus the null space's share of a pull toward the
 * preferred angles, so a redundant arm settles its swing where the posture asks rather than
 * wherever it began; then clamps each to its range. J is the kinematics' own derivative, in
 * closed form (`walkedColumn`): read by differences its noise is a thousand times what the
 * solve stops at, and a solve at its place never stops.
 * Where the free angles do not outnumber the rows there is no null space, and no pull.
 *
 * A place near the chain's full stretch, or beyond it, is solved otherwise (`placesTo`): it is
 * brought within the stretch, short of it, so the answer is the point as far toward the place as
 * the chain reaches with the arm still bent; the posture's pull is not asked, so the free angles
 * move the least way there from where the solve began; and the damping grows with the error
 * (`IK_DAMPING_GROWTH`), so a place the joints' ranges keep out of reach is closed on, not
 * overshot. There a pull in the null space bends the arm out of the place to second order and the
 * next step straightens it, and the two do not settle; and where a joint at its stop holds the
 * arm to the place, the pull drags it off a place it can reach.
 *
 * A range that reaches a half turn is taken `IK_SHORT` short of it: a joint's angles read within
 * a half turn (`rotationOfToRef`), so a limit at one or beyond never acts, and an angle there
 * has no rotation.
 *
 * With `ways.unbend`, a chain straight at a stop is first taken off it where the place is nearer
 * (`unbent`).
 */
export function solveReach(
  chain: readonly JointKinematics[], angles: number[][], free: readonly ReachFreedom[], tasks: readonly ReachTask[],
  end?: ReachEnd, work: ReachWork = reachWork(free.length), orientation?: ReachOrientation, ways?: ReachWays,
): number {
  if (tasks.length !== 1 && tasks.length !== 2) throw new Error(`a reach is one task or two, not ${tasks.length}`);
  if (orientation && (tasks.length !== 1 || !(orientation.lever > 0))) {
    throw new Error("an oriented reach needs one point and a positive lever");
  }
  const n = free.length;
  if (n > work.freedoms) throw new Error(`a reach of ${n} freedoms in a work made for ${work.freedoms}`);
  const [first, second] = tasks as readonly [ReachTask, ReachTask?];
  const rows = orientation ? 6 : rowsOf(tasks.length);
  const { stride, walk, J, least, most, stuck, steps, toward, e, JJ, A, Jp, y, z, line, square, column, goal, at, at2 } = work;
  // Each freedom's range, kept short of the half turn its joint's measure reads within.
  for (let k = 0; k < n; k++) {
    least[k] = Math.max(free[k]!.min, IK_SHORT - Math.PI);
    most[k] = Math.min(free[k]!.max, Math.PI - IK_SHORT);
  }
  let left = Infinity;
  let taken = 0;
  let still = false;
  let near = false;
  while (taken < IK_PASSES && !still) {
    taken++;
    walkTo(walk, chain, angles, free);
    // The held angles place the chain's base, and the first walk is at them.
    if (taken === 1) {
      near = placesTo(work, chain, free, tasks);
      walkedPointToRef(walk, chain, first.point, at);
      if (ways?.unbend && unbent(work, chain, free, angles, first.point, at)) walkTo(walk, chain, angles, free);
    }
    walkedPointToRef(walk, chain, first.point, at);
    e[0] = goal[0]! - at.x;
    e[1] = goal[1]! - at.y;
    e[2] = goal[2]! - at.z;
    left = hypot(first.target[0] - at.x, first.target[1] - at.y, first.target[2] - at.z);
    // The second point's two directions, a and b: square to the line from the first point to it, as they lie.
    let ax = 0;
    let ay = 0;
    let az = 0;
    let bx = 0;
    let by = 0;
    let bz = 0;
    if (second) {
      walkedPointToRef(walk, chain, second.point, at2);
      unitTo(at2.x - at.x, at2.y - at.y, at2.z - at.z, line);
      const lx = line[0]!;
      const ly = line[1]!;
      const lz = line[2]!;
      // The axis the line leans least toward, less its part along the line.
      const flat = Math.abs(ly) < Math.abs(lx);
      const px = flat ? 0 : 1;
      const py = flat ? 1 : 0;
      const pz = 0;
      const along = px * lx + py * ly + pz * lz;
      unitTo(px - lx * along, py - ly * along, pz - lz * along, square);
      ax = square[0]!;
      ay = square[1]!;
      az = square[2]!;
      bx = ly * az - lz * ay;
      by = lz * ax - lx * az;
      bz = lx * ay - ly * ax;
      const ex = goal[3]! - at2.x;
      const ey = goal[4]! - at2.y;
      const ez = goal[5]! - at2.z;
      e[3] = ex * ax + ey * ay + ez * az;
      e[4] = ex * bx + ey * by + ez * bz;
      left = Math.max(left, hypot(second.target[0] - at2.x, second.target[1] - at2.y, second.target[2] - at2.z));
    }
    if (orientation) {
      spinBetweenToRef(walk.last, orientation.target, 1, at2);
      e[3] = at2.x * orientation.lever;
      e[4] = at2.y * orientation.lever;
      e[5] = at2.z * orientation.lever;
      left = Math.max(left, hypot(e[3]!, e[4]!, e[5]!));
    }
    for (let c = 0; c < n; c++) {
      walkedColumn(walk, c, free[c]!.joint, at, J, c * stride);
      if (second) {
        walkedColumn(walk, c, free[c]!.joint, at2, column, 0);
        J[c * stride + 3] = column[0]! * ax + column[1]! * ay + column[2]! * az;
        J[c * stride + 4] = column[0]! * bx + column[1]! * by + column[2]! * bz;
      }
      if (orientation) {
        const spin = walk.spin[c]!;
        J[c * stride + 3] = spin.x * orientation.lever;
        J[c * stride + 4] = spin.y * orientation.lever;
        J[c * stride + 5] = spin.z * orientation.lever;
      }
    }
    // The step is J' (J J' + damping^2 I)^-1 e, and the posture's pull is projected off what J
    // sees, (I - J' (J J')^-1 J) p: a projector damped as the step is leaks a share of the pull
    // into the hand's place, and the solve settles that far from the target. A straight arm sees
    // no way along its own line, and J J' has no inverse there: the projector's is taken with
    // `IK_BLIND`, under which a way is not seen and the pull along it is left in.
    //
    // A freedom at an end of its range that the step would take past it has no part in the pass:
    // the step is found again without it. Left in and clamped after, the others move as though it
    // had moved, the posture's pull leaks into the tasks by its share, and the solve settles
    // short of a place the arm can reach.
    const damping = IK_DAMPING * IK_DAMPING + (near ? IK_DAMPING_GROWTH * normIn(e, 0, rows) : 0);
    stuck.fill(0, 0, n);
    for (let moving = n; ;) {
      for (let r = 0; r < rows; r++) for (let c = 0; c < rows; c++) {
        let sum = 0;
        for (let k = 0; k < n; k++) sum = sum + J[k * stride + r]! * J[k * stride + c]!;
        JJ[r * rows + c] = sum;
        A[r * rows + c] = sum + (r === c ? damping : 0);
      }
      solveTo(work, rows, A, e, y);
      if (moving > rows && !near) {
        for (let k = 0; k < n; k++) {
          toward[k] = stuck[k] ? 0 : IK_POSTURE_PULL * (free[k]!.preferred - angles[free[k]!.joint]![free[k]!.k]!);
        }
        for (let r = 0; r < rows; r++) {
          let sum = 0;
          for (let k = 0; k < n; k++) sum = sum + J[k * stride + r]! * toward[k]!;
          Jp[r] = sum;
        }
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < rows; c++) A[r * rows + c] = JJ[r * rows + c]! + (r === c ? IK_BLIND * IK_BLIND : 0);
        }
        solveTo(work, rows, A, Jp, z);
        for (let k = 0; k < n; k++) steps[k] = across(J, stride, k, y, rows) + toward[k]! - across(J, stride, k, z, rows);
      } else for (let k = 0; k < n; k++) steps[k] = across(J, stride, k, y, rows);
      let more = false;
      for (let k = 0; k < n; k++) {
        if (stuck[k]) continue;
        const angle = angles[free[k]!.joint]![free[k]!.k]!;
        if ((angle <= least[k]! && steps[k]! < 0) || (angle >= most[k]! && steps[k]! > 0)) {
          stuck[k] = 1;
          more = true;
          moving--;
          for (let r = 0; r < rows; r++) J[k * stride + r] = 0;
        }
      }
      if (!more) break;
    }
    // A pass turns no angle more than `IK_TURN`, the whole step scaled alike, so a target out of
    // reach draws the arm straight toward it rather than across the singularity at full stretch.
    let biggest = -Infinity;
    for (let k = 0; k < n; k++) biggest = Math.max(biggest, Math.abs(steps[k]!));
    const scale = Math.min(1, IK_TURN / biggest);
    let largest = 0;
    for (let k = 0; k < n; k++) {
      const f = free[k]!;
      const row = angles[f.joint]!;
      const was = row[f.k]!;
      row[f.k] = Math.max(least[k]!, Math.min(most[k]!, was + scale * steps[k]!));
      largest = Math.max(largest, Math.abs(row[f.k]! - was));
    }
    // Done when the angles no longer move: a path differenced for its rates must not carry a
    // solve's unfinished drift along the posture's pull.
    still = largest < IK_TOLERANCE;
  }
  if (end) {
    end.passes = taken;
    end.still = still;
  }
  return left;
}

/**
 * The places a solve goes to, into `work.goal`, the first point's and then the second's; and
 * whether the first is near the chain's full stretch. The chain's base is the centre of the first
 * joint `free` moves, where the walk in `work` puts it: the held angles place it. Its full stretch
 * is the sum of its links from there out to the first point, which no angles exceed; its last link
 * is the one from its last joint to the point. A place within `IK_NEAR` of the last link of the
 * stretch, or beyond it, is near. A place farther from the base than the stretch less twice
 * `IK_STRETCH` of the last link is brought in along its line from the base, the more the farther,
 * toward the stretch less `IK_STRETCH` of the last link and never past it, and a second place
 * moves with it. Elsewhere the places are the tasks' own. A chain of one joint keeps its places.
 */
function placesTo(work: ReachWork, chain: readonly JointKinematics[], free: readonly ReachFreedom[], tasks: readonly ReachTask[]): boolean {
  const { goal, walk } = work;
  const [first, second] = tasks as readonly [ReachTask, ReachTask?];
  let base = chain.length - 1;
  let near = false;
  let scale = 1;
  for (let k = 0; k < free.length; k++) base = Math.min(base, free[k]!.joint);
  const from = walk.centre[base]!;
  const dx = first.target[0] - from.x;
  const dy = first.target[1] - from.y;
  const dz = first.target[2] - from.z;
  if (base < chain.length - 1) {
    let stretch = 0;
    let link = 0;
    for (let j = base; j < chain.length; j++) {
      const c = chain[j]!.spec.centre.value;
      const next = j + 1 < chain.length ? chain[j + 1]!.spec.centre.value : first.point;
      link = hypot(next[0] - c[0], next[1] - c[1], next[2] - c[2]);
      stretch += link;
    }
    const apart = hypot(dx, dy, dz);
    const short = IK_STRETCH * link;
    const eased = stretch - 2 * short;
    near = apart > stretch - IK_NEAR * link;
    // Past `eased` the distance from the base is brought in smoothly: its rate falls from one to
    // none as it nears the stretch less `short`.
    if (eased > 0 && apart > eased) scale = (stretch - short - short * short / (apart - stretch + 3 * short)) / apart;
  }
  if (scale === 1) {
    goal[0] = first.target[0];
    goal[1] = first.target[1];
    goal[2] = first.target[2];
    if (second) {
      goal[3] = second.target[0];
      goal[4] = second.target[1];
      goal[5] = second.target[2];
    }
    return near;
  }
  const shiftX = dx * (scale - 1);
  const shiftY = dy * (scale - 1);
  const shiftZ = dz * (scale - 1);
  goal[0] = first.target[0] + shiftX;
  goal[1] = first.target[1] + shiftY;
  goal[2] = first.target[2] + shiftZ;
  if (second) {
    goal[3] = second.target[0] + shiftX;
    goal[4] = second.target[1] + shiftY;
    goal[5] = second.target[2] + shiftZ;
  }
  return near;
}

/**
 * Whether a freedom was moved off a stop so the solve can bring the first point (`point`, at `at`)
 * nearer the chain's base: a chain straight at a stop (a knee locked straight) has no column along
 * the line from its base, and its solve sees no way to shorten it. Where the point is near the
 * chain's full stretch (`IK_NEAR`, as `placesTo` reads a place) and the first place (`work.goal`)
 * is nearer the base than it, each free freedom at an end of its range whose preferred angle lies
 * inside it is begun `IK_ESCAPE` toward it; the solve takes the way from there.
 */
function unbent(
  work: ReachWork, chain: readonly JointKinematics[], free: readonly ReachFreedom[], angles: number[][], point: Vec3, at: Vector3,
): boolean {
  const { goal, walk, least, most } = work;
  let base = chain.length - 1;
  for (let k = 0; k < free.length; k++) base = Math.min(base, free[k]!.joint);
  if (base === chain.length - 1) return false;
  let stretch = 0;
  let link = 0;
  for (let j = base; j < chain.length; j++) {
    const c = chain[j]!.spec.centre.value;
    const next = j + 1 < chain.length ? chain[j + 1]!.spec.centre.value : point;
    link = hypot(next[0] - c[0], next[1] - c[1], next[2] - c[2]);
    stretch += link;
  }
  const from = walk.centre[base]!;
  const apart = hypot(at.x - from.x, at.y - from.y, at.z - from.z);
  if (!(apart > stretch - IK_NEAR * link) || !(hypot(goal[0]! - from.x, goal[1]! - from.y, goal[2]! - from.z) < apart)) return false;
  let moved = false;
  for (let k = 0; k < free.length; k++) {
    const f = free[k]!;
    const row = angles[f.joint]!;
    const angle = row[f.k]!;
    if (angle <= least[k]! && f.preferred > least[k]!) row[f.k] = Math.min(least[k]! + IK_ESCAPE, f.preferred);
    else if (angle >= most[k]! && f.preferred < most[k]!) row[f.k] = Math.max(most[k]! - IK_ESCAPE, f.preferred);
    else continue;
    moved = true;
  }
  return moved;
}

/** `(x, y, z)` scaled to a unit, into `out`: `normalize`'s arithmetic (`src/core/bodies/spec/vec.ts`). */
function unitTo(x: number, y: number, z: number, out: Float64Array): void {
  const length = hypot(x, y, z);
  if (!(length > 0)) throw new Error("cannot normalize a zero vector");
  const s = 1 / length;
  out[0] = x * s;
  out[1] = y * s;
  out[2] = z * s;
}

/** Freedom `k`'s column of `J` against `x`, summed in the rows' order. */
function across(J: Float64Array, stride: number, k: number, x: Float64Array, rows: number): number {
  let sum = J[k * stride]! * x[0]!;
  for (let r = 1; r < rows; r++) sum += J[k * stride + r]! * x[r]!;
  return sum;
}

/** `A x = y` of `rows` rows (`A` its rows end to end), into `x`: Cramer's rule for three (`solve3To`), elimination for more. */
function solveTo(work: ReachWork, rows: number, A: Float64Array, y: Float64Array, x: Float64Array): void {
  if (rows === 3) solve3To(A, y, x);
  else solveLinearTo(work.linear, A, y, rows, x);
}

/**
 * The solver's numeric settings, which are not anatomy: passes at most, the largest change of an
 * angle it stops at (rad), its damping (m), and how far short
 * of a half turn it keeps every angle (rad): there the half angle's tangent is 20, and a servo
 * that follows the angle a few degrees off reads it on the same side; and the least a place
 * moves for a radian, m, for the posture's pull to be kept off that way: at a decimetre a
 * radian, an arm's own, the pull's leak into the place is a part in a hundred million.
 *
 * Near full stretch (`placesTo`), as shares of the chain's last link (a hand, or a hand and what
 * it holds): within how much of the stretch a place is near and the posture's pull is not asked,
 * and how far short of the stretch a place out of reach is brought, which keeps the arm bent where
 * J has full rank. The joints' ranges keep the last link's line from lining up with the rest, and
 * its length sets the reach that costs. Then how the damping's square grows near full stretch for
 * each metre of error, m, so a step on a place the ranges keep out of reach does not overshoot.
 * A fixed margin of a few millimetres in place of a share leaves a club arm's solves slow and
 * sensitive to the place.
 * Last, how far inside its range a freedom at a stop is begun where the place asks the chain
 * shorter (`unbent`), rad.
 */
const IK_PASSES = 200;
const IK_TOLERANCE = 1e-10;
const IK_DAMPING = 0.01;
const IK_SHORT = 0.1;
const IK_BLIND = 1e-5;
const IK_NEAR = 0.2;
const IK_STRETCH = 0.04;
const IK_DAMPING_GROWTH = 0.1;
const IK_ESCAPE = 0.05;
/**
 * What shapes the path an arm takes to a place: the share of the way to the preferred angles each
 * pass asks in the null space, and the most any angle turns in one pass (rad), the whole step
 * scaled alike. They shape the path, not where it ends.
 */
const IK_POSTURE_PULL = 0.5;
const IK_TURN = 0.2;
