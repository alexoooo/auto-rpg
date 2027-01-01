import { Vector3 } from "../core/math/vector.ts";
import { solverNumbers, solvers } from "./solvers.ts";

/**
 * A flat sole on level ground (y up), bearing: where its middle is, which way it lies, how far its
 * centre of pressure may go from its middle each way, and the ankle its wrench loads.
 */
export interface BearingSole {
  readonly kind: "sole";
  /** The sole's middle, world. */
  readonly middle: Vector3;
  /** Unit, level: along the sole's length. */
  readonly along: Vector3;
  /** How far the centre of pressure may go along the sole from its middle, m. */
  readonly length: number;
  /** How far across, m. */
  readonly width: number;
  /** The ankle's centre, world: the joint the sole's wrench loads. */
  readonly ankle: Vector3;
  /**
   * The most moment about the ankle the sole's wrench may make, N m: `toe`, the centre of pressure
   * ahead of the ankle, the plantar flexors'; `heel`, behind it, the dorsiflexors'; `side`, to
   * either side, the invertors' and evertors'. Infinity, the ankle bounds nothing (`UNHELD`).
   */
  readonly hold: AnkleHold;
}

/** What an ankle holds about itself each way, N m (`BearingSole.hold`). */
export interface AnkleHold {
  readonly toe: number;
  readonly heel: number;
  readonly side: number;
}

/** A hold of nothing: a sole whose wrench no ankle bounds. */
export const UNHELD: AnkleHold = Object.freeze({ toe: Infinity, heel: Infinity, side: Infinity });

/** A point on level ground (y up), bearing: it gives a force at itself and no moment. */
export interface BearingPoint {
  readonly kind: "point";
  readonly at: Vector3;
}

/** What a body bears on the ground through. */
export type Patch = BearingSole | BearingPoint;

/** A patch's share of the ground's wrench: a force at its place (a sole's middle, a point) and a moment, a point's none. */
interface PatchWrench {
  readonly force: Vector3;
  readonly moment: Vector3;
}

/** The most patches that share, and with them unknowns and limits (`PATCHES` of `native/share.rs`). */
const PATCHES = 8;
const UNKNOWNS = PATCHES * unknownsOf("sole");
const LIMITS = PATCHES * limitsOf("sole");
/**
 * Where each part of a problem lies in the solver's numbers (`Io` of `native/share.rs`): the counts of unknowns and of
 * limits, the gradient, the limits' constants, the share, the Hessian and the limits.
 */
const GRADIENT = 2;
const CONSTANT = GRADIENT + UNKNOWNS;
const SHARE = CONSTANT + LIMITS;
const HESSIAN = SHARE + UNKNOWNS;
const LIMIT = HESSIAN + UNKNOWNS * UNKNOWNS;
const NUMBERS = LIMIT + LIMITS * UNKNOWNS;

/**
 * **What a share of the ground's wrench works in** (`prepareGroundWrench`), one a realm, as flat arrays read with the
 * call's own count of unknowns as their stride. Those the solver reads are its own numbers.
 */
interface GroundWrenchWork {
  /** How many problems were prepared: a wrench is shared in the last alone. */
  prepared: number;
  /** How many unknowns and limits the problem has. */
  readonly counts: Float64Array;
  /** Each patch's first column. */
  readonly first: Int32Array;
  /** The wrench the unknowns make about the centre (6 rows), and what it is asked (`b`). */
  readonly A: Float64Array;
  readonly b: Float64Array;
  /** The rows' weights: a moment's miss against a force's. */
  readonly Q: Float64Array;
  /** The regularizer's weight on each unknown. */
  readonly D: Float64Array;
  /** The problem's Hessian and gradient. */
  readonly H: Float64Array;
  readonly g: Float64Array;
  /** The limits, C x + d >= 0, a row of `C` and an entry of `d` a limit. */
  readonly C: Float64Array;
  readonly d: Float64Array;
  /** The share: where the solver starts, then what it finds. */
  readonly x: Float64Array;
  /** The wrench's miss. */
  readonly miss: Float64Array;
}

/**
 * **What a share asks of the muscles** (`shareGroundWrench`'s `effort`): `count` freedoms' torques,
 * each `t0 - C x` in x, the patches' wrenches, already weighed by its caller. A row is a freedom;
 * its columns are six a patch, in the patches' order: the patch's force, world, then its moment,
 * which a point has none of.
 */
export interface ShareEffort {
  count: number;
  readonly C: Float64Array;
  readonly t0: Float64Array;
}

let shared: GroundWrenchWork | null = null;

/** This realm's work, made when a wrench is first shared. */
function groundWrenchWork(): GroundWrenchWork {
  if (shared) return shared;
  const { share_io, share_size } = solvers();
  const io = solverNumbers(share_io(), share_size(), NUMBERS);
  return shared = {
    prepared: 0,
    counts: io.subarray(0, GRADIENT),
    first: new Int32Array(PATCHES),
    A: new Float64Array(6 * UNKNOWNS),
    b: new Float64Array(6),
    Q: new Float64Array(6),
    D: new Float64Array(UNKNOWNS),
    H: io.subarray(HESSIAN, LIMIT),
    g: io.subarray(GRADIENT, CONSTANT),
    C: io.subarray(LIMIT, NUMBERS),
    d: io.subarray(CONSTANT, SHARE),
    x: io.subarray(SHARE, HESSIAN),
    miss: new Float64Array(6),
  };
}

/**
 * **The ground's wrench shared among bearing patches** (`patches`): each patch's force at its place
 * and moment, such that together they give the force `force` and the moment `moment` about
 * `centre`, as nearly as the patches can. A sole gives a force at its middle and a moment, and
 * - does not pull on the ground (its normal force is not negative),
 * - does not press outside itself (its centre of pressure, the point the moment's level part puts
 *   its normal force at, is within `length` along it and `width` across it of its middle),
 * - does not slide (its level force is within a pyramid inscribed in the cone of `friction`, along
 *   and across it), or twist on the ground (see below),
 * - loads its ankle no more than the ankle holds (`BearingSole.hold`): the moment its wrench makes
 *   about the ankle's centre, about the level line across the sole and about the one along it, is
 *   within the hold that way.
 *
 * A point gives a force at itself and no moment: it does not pull, and it does not slide, its
 * level force within the same pyramid along the world's x and z.
 *
 * It is the least-squares problem
 *
 *     minimize |A x - b|^2_Q + e |x|^2_D   subject to the patches' limits, linear in x,
 *
 * x being the patches' forces and the soles' moments, and A x the wrench they make about `centre`.
 * Q weighs a moment's miss against a force's at `lever` (a moment of `lever` N m counts as a
 * newton), and `e` D, each sole's force weighed against its moment at the sole's own length, is a
 * small regularizer that picks, among the shares that give the wrench, the least: the patches share
 * the weight as their levers do. x = 0 meets every limit (the ground's are homogeneous, the ankles'
 * holds are bounds), so a share always exists, and one close to zero load meets them strictly; the
 * problem is solved from there by a primal active-set method (`native/share.rs`). Where the patches can
 * give the wrench, the miss is zero to the regularizer's order; where
 * they cannot, the miss is the least they leave. Returns the miss, force and moment, into `miss`.
 *
 * A sole's limits are those of a rigid rectangular sole on rigid ground with a friction pyramid at
 * its corners, its contact wrench cone in closed form (Caron, Pham and Nakamura 2015, "Stability of
 * surface contacts for humanoid robots: closed-form formulae of the contact wrench cone", ICRA):
 * besides the three above, the sole's twist about the vertical is bounded by what friction at its
 * corners can give, so a sole that bears nothing twists nothing.
 *
 * `parts`, where given, is each patch's part of the load against the others': the regularizer
 * weighs a patch's wrench by its inverse, so among the shares that give the wrench the patches'
 * forces are as their parts, as nearly as the wrench lets them be. Without it they bear alike.
 *
 * `effort`, where given, is what each share asks of the muscles that carry it: the regularizer
 * weighs, besides the patches' wrenches, the sum of the squares of those torques as the caller has
 * weighed them, so that among the shares that give the wrench the one the muscles carry most
 * easily is taken: a share the limbs' parts favour but a weak freedom cannot carry is not.
 */
export function shareGroundWrench(
  patches: readonly Patch[], centre: Vector3, force: Vector3, moment: Vector3,
  friction: number, lever: number, out: PatchWrench[],
  miss?: { force: Vector3; moment: Vector3 }, parts?: readonly number[], effort?: ShareEffort,
): void {
  prepareGroundWrench(patches, centre, friction, lever, out, miss, parts, effort)(force, moment);
}

/**
 * **A prepared share of the ground's wrench** (`prepareGroundWrench`): each call shares `force` and
 * `moment` among the patches it was prepared for, into the outputs it was given.
 */
export type GroundWrenchShare = (force: Vector3, moment: Vector3) => void;

/**
 * **Prepares the contacts once** (`shareGroundWrench`). Each call of what it returns shares a fresh wrench into
 * the outputs given, until contacts are prepared again, by anyone. A miss of the moment about the vertical
 * weighs `yaw` times one of the moment's level parts.
 */
export function prepareGroundWrench(patches: readonly Patch[], centre: Vector3,
  friction: number, lever: number, out: PatchWrench[], miss?: PatchWrench, parts?: readonly number[], effort?: ShareEffort, yaw = 1,
): GroundWrenchShare {
  const work = groundWrenchWork();
  const { first, A, b, Q, D, H, g, C, d, x } = work;
  const prepared = ++work.prepared;
  if (patches.length > PATCHES) throw new Error(`a share of ${patches.length} patches in a solver of ${PATCHES}`);
  // Each patch's first column: the widths before it; and the count of limits.
  let n = 0;
  let limits = 0;
  for (let s = 0; s < patches.length; s++) {
    const { kind } = patches[s]!;
    first[s] = n;
    n += unknownsOf(kind);
    limits += limitsOf(kind);
  }
  // A: rows force (3), moment about the centre (3); columns each patch's force (3) and, a sole's, moment (3).
  A.fill(0, 0, 6 * n);
  D.fill(1, 0, n);
  for (let s = 0; s < patches.length; s++) {
    const patch = patches[s]!;
    const o = first[s]!;
    const at = patchPlace(patch);
    const d0 = at.x - centre.x;
    const d1 = at.y - centre.y;
    const d2 = at.z - centre.z;
    const part = parts ? parts[s]! : 1;
    for (let a = 0; a < 3; a++) {
      A[a * n + o + a] = 1;
      D[o + a] = 1 / part;
      // d x e_a
      const e0 = a === 0 ? 1 : 0;
      const e1 = a === 1 ? 1 : 0;
      const e2 = a === 2 ? 1 : 0;
      A[3 * n + o + a] = d1 * e2 - d2 * e1;
      A[4 * n + o + a] = d2 * e0 - d0 * e2;
      A[5 * n + o + a] = d0 * e1 - d1 * e0;
      switch (patch.kind) {
        case "sole":
          A[(3 + a) * n + o + 3 + a] = 1;
          D[o + 3 + a] = 1 / (patch.length * patch.length * part);
          break;
        case "point": break;
        default: unknownKind(patch);
      }
    }
  }
  const turn = 1 / (lever * lever);
  Q[0] = 1;
  Q[1] = 1;
  Q[2] = 1;
  Q[3] = turn;
  Q[4] = turn * yaw;
  Q[5] = turn;
  // H = A' Q A + e D; e small against the problem's own scale.
  let scale = -Infinity;
  for (let r = 0; r < 6; r++) {
    let sum = 0;
    for (let j = 0; j < n; j++) sum = sum + A[r * n + j]! * A[r * n + j]!;
    scale = Math.max(scale, Q[r]! * sum);
  }
  const e = REGULARIZER * scale;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      let sum = 0;
      for (let r = 0; r < 6; r++) sum = sum + Q[r]! * A[r * n + i]! * A[r * n + j]!;
      H[i * n + j] = sum + (i === j ? e * D[i]! : 0);
    }
  }
  // The effort of carrying t0 - C x adds e C'C to H. Each patch has six columns in C.
  if (effort) {
    const width = 6 * patches.length;
    const { C } = effort;
    for (let s = 0; s < patches.length; s++) {
      const o = first[s]!;
      const k = unknownsOf(patches[s]!.kind);
      for (let a = 0; a < k; a++) {
        const i = o + a;
        const ci = 6 * s + a;
        for (let u = 0; u < patches.length; u++) {
          const ou = first[u]!;
          const ku = unknownsOf(patches[u]!.kind);
          for (let c = 0; c < ku; c++) {
            const cj = 6 * u + c;
            let sum = 0;
            for (let r = 0; r < effort.count; r++) sum = sum + C[r * width + ci]! * C[r * width + cj]!;
            H[i * n + ou + c] = H[i * n + ou + c]! + e * sum;
          }
        }
      }
    }
  }
  // The limits, C x + d >= 0, a row each, in the order written. A limit is a sum of a patch's
  // components, each a combination of the world ones it is written in, each column's terms
  // summed from 0 in the order they come.
  C.fill(0, 0, limits * n);
  d.fill(0, 0, limits);
  const mu = friction / Math.SQRT2;
  let row = 0;
  for (let s = 0; s < patches.length; s++) {
    const patch = patches[s]!;
    const o = first[s]!;
    switch (patch.kind) {
      case "sole": {
        // In the sole's frame: 1 along it, 2 across (up x along), 3 up; as world columns, f1 is
        // (0: u.x, 2: u.z), f2 (0: u.z, 2: -u.x), f3 (1: 1), and t1, t2, t3 the same on 3, 5 and 4.
        const ux = patch.along.x;
        const uz = patch.along.z;
        const across = -patch.along.x;
        const X = patch.length;
        const Y = patch.width;
        let at = row++ * n + o;
        C[at + 1] += 1 * 1;
        for (let k = 0; k < 2; k++) {
          const a = k === 0 ? 1 : -1;
          // Friction: |f1|, |f2| <= mu f3.
          at = row++ * n + o;
          C[at + 1] += mu * 1;
          C[at] += -a * ux;
          C[at + 2] += -a * uz;
          at = row++ * n + o;
          C[at + 1] += mu * 1;
          C[at] += -a * uz;
          C[at + 2] += -a * across;
          // Centre of pressure: |t1| <= Y f3 across, |t2| <= X f3 along.
          at = row++ * n + o;
          C[at + 1] += Y * 1;
          C[at + 3] += -a * ux;
          C[at + 5] += -a * uz;
          at = row++ * n + o;
          C[at + 1] += X * 1;
          C[at + 3] += -a * uz;
          C[at + 5] += -a * across;
          // Twist, Caron et al. 2015 eq. 8: t_min <= t3 <= t_max, each absolute value in them opened
          // both ways, t_min = -mu (X + Y) f3 + |Y f1 - mu t1| + |X f2 - mu t2| and
          // t_max = mu (X + Y) f3 - |Y f1 + mu t1| - |X f2 + mu t2|: the terms t3, f3, f1, t1, f2, t2.
          for (let l = 0; l < 2; l++) {
            const bb = l === 0 ? 1 : -1;
            for (let side = 0; side < 2; side++) {
              const k3 = side === 0 ? 1 : -1;
              const k1 = -a * Y;
              const kt1 = side === 0 ? a * mu : -a * mu;
              const k2 = -bb * X;
              const kt2 = side === 0 ? bb * mu : -bb * mu;
              at = row++ * n + o;
              C[at + 4] += k3 * 1;
              C[at + 1] += mu * (X + Y) * 1;
              C[at] += k1 * ux;
              C[at + 2] += k1 * uz;
              C[at + 3] += kt1 * ux;
              C[at + 5] += kt1 * uz;
              C[at] += k2 * uz;
              C[at + 2] += k2 * across;
              C[at + 3] += kt2 * uz;
              C[at + 5] += kt2 * across;
            }
          }
        }
        // The ankle's hold: the moment about the ankle's centre, t + r x f, r from the ankle to the
        // sole's middle, has its part about across (the centre of pressure ahead of the ankle makes
        // it negative) within -toe and heel, and its part about along within -side and side.
        // v . (r x f) = (v x r) . f.
        const { ankle, hold } = patch;
        const r0 = patch.middle.x - ankle.x;
        const r1 = patch.middle.y - ankle.y;
        const r2 = patch.middle.z - ankle.z;
        for (let k = 0; k < 2; k++) {
          const a = k === 0 ? 1 : -1;
          // About across: w = (uz, 0, -ux), w x r = (0 * r2 - (-ux) * r1, (-ux) * r0 - uz * r2, uz * r1 - 0 * r0).
          at = row++ * n + o;
          C[at] += a * (ux * r1);
          C[at + 1] += a * (-ux * r0 - uz * r2);
          C[at + 2] += a * (uz * r1);
          C[at + 3] += a * uz;
          C[at + 5] += a * across;
          d[row - 1] = a > 0 ? hold.toe : hold.heel;
          // About along: u = (ux, 0, uz), u x r = (0 * r2 - uz * r1, uz * r0 - ux * r2, ux * r1 - 0 * r0).
          at = row++ * n + o;
          C[at] += -a * (-uz * r1);
          C[at + 1] += -a * (uz * r0 - ux * r2);
          C[at + 2] += -a * (ux * r1);
          C[at + 3] += -a * ux;
          C[at + 5] += -a * uz;
          d[row - 1] = hold.side;
        }
        break;
      }
      case "point": {
        // In the world's frame: no pull, and friction along x and along z, |f.x|, |f.z| <= mu f.y.
        let at = row++ * n + o;
        C[at + 1] += 1 * 1;
        for (let k = 0; k < 2; k++) {
          const a = k === 0 ? 1 : -1;
          at = row++ * n + o;
          C[at + 1] += mu * 1;
          C[at] += -a * 1;
          at = row++ * n + o;
          C[at + 1] += mu * 1;
          C[at + 2] += -a * 1;
        }
        break;
      }
      default: unknownKind(patch);
    }
  }
  work.counts[0] = n;
  work.counts[1] = limits;
  const { share_prepare, share_solve } = solvers();
  share_prepare();
  return (force: Vector3, moment: Vector3): void => {
    if (work.prepared !== prepared) throw new Error("a wrench shared among contacts prepared before the last");
    b[0] = force.x;
    b[1] = force.y;
    b[2] = force.z;
    b[3] = moment.x;
    b[4] = moment.y;
    b[5] = moment.z;
    for (let i = 0; i < n; i++) {
      let sum = 0;
      for (let r = 0; r < 6; r++) sum = sum + Q[r]! * A[r * n + i]! * b[r]!;
      g[i] = -sum;
    }
    if (effort) {
      // The linear part of the same effort adds -e C't0 to this wrench's gradient.
      const width = 6 * patches.length;
      const { C, t0 } = effort;
      for (let s = 0; s < patches.length; s++) {
        for (let a = 0; a < unknownsOf(patches[s]!.kind); a++) {
          const i = first[s]! + a;
          const ci = 6 * s + a;
          for (let r = 0; r < effort.count; r++) g[i] = g[i]! - e * C[r * width + ci]! * t0[r]!;
        }
      }
    }
    x.fill(0, 0, n);
    // Strictly inside every limit: a light press at each patch's place.
    for (let s = 0; s < patches.length; s++) x[first[s]! + 1] = START;
    share_solve();
    for (let s = 0; s < patches.length; s++) {
      const patch = patches[s]!;
      const o = first[s]!;
      out[s]!.force.set(x[o]!, x[o + 1]!, x[o + 2]!);
      switch (patch.kind) {
        case "sole":
          out[s]!.moment.set(x[o + 3]!, x[o + 4]!, x[o + 5]!);
          break;
        case "point":
          out[s]!.moment.setAll(0);
          break;
        default: unknownKind(patch);
      }
    }
    if (miss) {
      const r = work.miss;
      for (let i = 0; i < 6; i++) {
        let sum = 0;
        for (let j = 0; j < n; j++) sum = sum + A[i * n + j]! * x[j]!;
        r[i] = sum - b[i]!;
      }
      miss.force.set(r[0]!, r[1]!, r[2]!);
      miss.moment.set(r[3]!, r[4]!, r[5]!);
    }
  };
}

/** How many unknowns a patch of `kind` has: a sole's force and moment, a point's force. */
function unknownsOf(kind: Patch["kind"]): number {
  switch (kind) {
    case "sole": return 6;
    case "point": return 3;
    default: return unknownKind(kind);
  }
}

/** How many limits a patch of `kind` has: the rows `shareGroundWrench` writes for it. */
function limitsOf(kind: Patch["kind"]): number {
  switch (kind) {
    case "sole": return 21;
    case "point": return 5;
    default: return unknownKind(kind);
  }
}

/**
 * Where `patch`'s force is given: a sole's middle, a point itself. A joint's share of the patch's
 * wrench, and its muscles' load, are taken about this place, not about the point whose motion the
 * controller asks for (`Limb.work.at`).
 */
export function patchPlace(patch: Patch): Vector3 {
  switch (patch.kind) {
    case "sole": return patch.middle;
    case "point": return patch.at;
    default: return unknownKind(patch);
  }
}

function unknownKind(patch: never): never {
  throw new Error(`a patch of no known kind: ${JSON.stringify(patch)}`);
}

/**
 * The regularizer's weight against the problem's largest, a numeric setting: small enough not to
 * move a share the soles can give by a measurable amount.
 */
const REGULARIZER = 1e-6;
/** The press each patch starts from, N: strictly inside every limit, and far below any share. A numeric setting. */
const START = 1e-3;
