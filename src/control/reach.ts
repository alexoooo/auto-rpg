import type { Quaternion } from "../core/math/vector.ts";
import type { Vec3 } from "../core/quantity.ts";
import type { JointKinematics } from "../core/bodies/read-body.ts";
import { dataInCode } from "../core/data/asset.ts";

/** The solver's WebAssembly, in base64, as `npm run native` builds it. */
const native = dataInCode(new URL("./native/reach.bin", import.meta.url)) as { readonly bytes: string };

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

/**
 * What a solve may do beside its passes: take a chain straight at a stop (a knee locked straight) off it
 * where the place is nearer.
 */
export interface ReachWays { readonly unbend?: boolean }

/** How a solve ended: the passes it took, and whether it stopped of itself or at the most it may take. */
export interface ReachEnd {
  passes: number;
  still: boolean
}

/** Segment turn since reference, in the root frame, with a positional lever for angular rows. */
export interface ReachOrientation {
  readonly target: Quaternion;
  readonly lever: number
}

/** The longest chain and the most freedoms the solver holds (`JOINTS` and `FREE` of `native/reach.rs`). */
const JOINTS = 16;
const FREEDOMS = 24;
/**
 * Where each part of a question and its answer lies in the solver's numbers (`Io` of `native/reach.rs`):
 * the counts first; each joint's centre, axes, count of freedoms and their signs; each freedom; each
 * task's point and target; the turn asked; each joint's three angles; then the turn's lever, and what is
 * left, the passes and whether it stopped of itself.
 */
const JOINT = 4;
const JOINT_SIZE = 16;
const FREEDOM = JOINT + JOINTS * JOINT_SIZE;
const FREEDOM_SIZE = 5;
const TASK = FREEDOM + FREEDOMS * FREEDOM_SIZE;
const TASK_SIZE = 6;
const TURN = TASK + 2 * TASK_SIZE;
const ANGLES = TURN + 4;
const LEVER = ANGLES + 3 * JOINTS;
const LEFT = LEVER + 1;
const PASSES = LEVER + 2;
const STILL = LEVER + 3;

/** The solver (`native/reach.rs`) in this realm: its numbers, and the call that solves what they ask. */
interface Solver {
  readonly io: Float64Array;
  readonly solve: () => number;
}

/** What the WebAssembly exports. */
interface SolverExports {
  readonly memory: WebAssembly.Memory;
  readonly io: () => number;
  readonly size: () => number;
  readonly solve: () => number;
}

let solver: Solver | null = null;

/** The solver, loaded at the realm's first solve. Its memory never grows, so its numbers stay where they are. */
function loaded(): Solver {
  const text = atob(native.bytes);
  const bytes = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i++) bytes[i] = text.charCodeAt(i);
  const { memory, io, size, solve } = new WebAssembly.Instance(new WebAssembly.Module(bytes)).exports as object as SolverExports;
  if (size() !== STILL + 1) throw new Error("src/control/native/reach.bin is not of this reach.ts: npm run native");
  return { io: new Float64Array(memory.buffer, io(), size()), solve };
}

/** `v` into `io` from `at` on. */
function put(io: Float64Array, at: number, v: Vec3): void {
  io[at] = v[0];
  io[at + 1] = v[1];
  io[at + 2] = v[2];
}

/**
 * **The angles that carry out `tasks`** (inverse kinematics), moving only `free` and holding every other
 * angle in `angles` as given; `angles` is the start and is overwritten with the answer. Returns the
 * greatest distance left over the tasks, m, and says in `end`, if given, how it ended.
 *
 * One task is a point's place, and `orientation`, where given, the segment's turn beside it, its angular
 * errors scaled by its lever. Two tasks are two points of one rigid body: the first's place, and the
 * second's across the line between them, the distance along that line being the body's own.
 *
 * Every angle is kept within its range and short of a half turn. A place out of reach is answered by the
 * point as far toward it as the chain reaches with the arm still bent. Where the free angles outnumber
 * what is asked, they settle toward their preferred angles without moving the point. The solver is
 * `native/reach.rs`, which says how it does each.
 */
export function solveReach(
  chain: readonly JointKinematics[], angles: number[][], free: readonly ReachFreedom[], tasks: readonly ReachTask[],
  end?: ReachEnd, orientation?: ReachOrientation, ways?: ReachWays,
): number {
  if (tasks.length !== 1 && tasks.length !== 2) throw new Error(`a reach is one task or two, not ${tasks.length}`);
  if (orientation && (tasks.length !== 1 || !(orientation.lever > 0))) {
    throw new Error("an oriented reach needs one point and a positive lever");
  }
  if (chain.length > JOINTS || free.length > FREEDOMS) {
    throw new Error(`a reach of ${chain.length} joints and ${free.length} freedoms in a solver of ${JOINTS} and ${FREEDOMS}`);
  }
  const { io, solve } = (solver ??= loaded());
  io[0] = chain.length;
  io[1] = free.length;
  io[2] = tasks.length;
  io[3] = ways?.unbend ? 1 : 0;
  for (let j = 0; j < chain.length; j++) {
    const { spec, axes, dofs } = chain[j]!;
    const row = angles[j]!;
    const at = JOINT + JOINT_SIZE * j;
    put(io, at, spec.centre.value);
    put(io, at + 3, axes.x);
    put(io, at + 6, axes.y);
    put(io, at + 9, axes.z);
    io[at + 12] = dofs.length;
    for (let k = 0; k < dofs.length; k++) {
      io[at + 13 + k] = dofs[k]!.sign;
      io[ANGLES + 3 * j + k] = row[k]!;
    }
  }
  for (let i = 0; i < free.length; i++) {
    const f = free[i]!;
    const at = FREEDOM + FREEDOM_SIZE * i;
    io[at] = f.joint;
    io[at + 1] = f.k;
    io[at + 2] = f.min;
    io[at + 3] = f.max;
    io[at + 4] = f.preferred;
  }
  for (let i = 0; i < tasks.length; i++) {
    const task = tasks[i]!;
    put(io, TASK + TASK_SIZE * i, task.point);
    put(io, TASK + TASK_SIZE * i + 3, task.target);
  }
  io[LEVER] = 0;
  if (orientation) {
    const { target, lever } = orientation;
    io[TURN] = target.x;
    io[TURN + 1] = target.y;
    io[TURN + 2] = target.z;
    io[TURN + 3] = target.w;
    io[LEVER] = lever;
  }
  const refused = solve();
  if (refused === 1) throw new Error("a reach's angles reach a half turn");
  if (refused === 2) throw new Error("a reach's two points are one");
  for (let i = 0; i < free.length; i++) {
    const f = free[i]!;
    angles[f.joint]![f.k] = io[ANGLES + 3 * f.joint + f.k]!;
  }
  if (end) {
    end.passes = io[PASSES]!;
    end.still = io[STILL] === 1;
  }
  return io[LEFT]!;
}
