import { Quaternion, Vector3 } from "../../math/vector.ts";
import type { Vec3 } from "../../quantity.ts";
import type { BuiltBody, BuiltSegment } from "./build-body.ts";
import type { ReadJoint } from "../read-body.ts";
import { jointAngles, motionAxesToRef } from "./joint-state.ts";
import { hypot } from "../../math/real.ts";
import { localPoint } from "../spec/body.ts";

/**
 * **The mass a contact meets**: at a point on a body, along a direction, the mass that an impulse
 * there moves as if it were a point, 1 / (n' J M^-1 J' n), with J the point's velocity in the
 * body's speeds and M the body's mass matrix in them. Both sides of a blow have one, and a blow's
 * energy is taken from the two together (`src/combat/impact.ts`).
 *
 * **The joints are free and the body floats.** A blow lasts a few milliseconds, less than a muscle
 * takes to answer it, so no joint resists within its freedoms; nothing holds the body's root, so a
 * blow on the trunk moves the whole body, and one on a hand moves the hand, and the arm and trunk
 * as far as the joints couple them. A joint at its limit is taken as free too, and the ground is
 * not there.
 *
 * **Muscles that hold through it** (`yielding`, `contactGive`) are the exception. A muscle does
 * not answer a blow, but one already pulling keeps pulling: a freedom whose muscles are given a
 * ceiling (`Hold`) does not turn until the blow asks more angular impulse of it than that ceiling
 * over the contact's time, and turns past it against the ceiling. So a braced arm meets a blow
 * with the body behind it, and a limp one with the hand alone.
 *
 * A free, floating arm's measured response to a pulse at the fist matches this mass. Motors and
 * the ground raise a fist's measured mass above it; damage uses the free-joint mass all the same
 * (`research/skills/strikes/straight-punch/punch-mass-audit.mjs` reads both).
 *
 * The speeds are the root's velocity and spin, then every freedom's (`dynamics.ts` has how a
 * freedom's speed turns what its joint carries, about its motion axis through the joint's centre).
 * Each segment's rigid body (`rigid.ts`) is read as it stands, from its pose's `position` and
 * `rotation`: its centre from its pose, its inertia turned with it.
 *
 * `update` takes the pose; every answer after it is for that pose, until the next `update`, so one
 * pose can be asked about while the body moves on.
 */
export interface ContactMass {
  /** Take the body's pose as it stands. */
  update(): void;
  /**
   * The mass met at `point` (world, on `segment`, as the pose stood at `update`) along `normal`
   * (world, any length; its direction is what counts), kg.
   */
  along(segment: BuiltSegment, point: Vec3, normal: Vec3): number;
  /**
   * The point's velocity change for a unit impulse there, as the pose stood: J M^-1 J', rows, 1/kg.
   * `along` is 1 over n' of it n.
   */
  mobility(segment: BuiltSegment, point: Vec3): number[][];
  /**
   * How the body gives at `point` on `segment` to an impulse pushing it along `direction`, with
   * `holds` holding for one second (`Yield`), as far as the change `most` (`blowChange`).
   */
  yielding(segment: BuiltSegment, point: Vec3, direction: Vec3, holds: readonly Hold[], most?: number): Yield;
}

/** A freedom whose muscles hold through a contact: its joint, its index there, and the torque they can give toward each sense, N m. */
export interface Hold {
  readonly joint: ReadJoint;
  readonly index: number;
  readonly negative: number;
  readonly positive: number;
}

/**
 * **How a body gives to an impulse at a point**, its holds lasting one second: the point's
 * velocity change along the push, against the impulse, piecewise linear from no impulse.
 * `impulse` and `change` are its corners (N s, m/s), and `slope` its rise past the last: one over
 * the free mass (`along`) once every hold has given, or the last leg's where the path was stopped
 * at a change it need not pass. Over a contact of T seconds the holds give T times the angular
 * impulse, and the change at impulse P is T times this one's at P / T: the problem is the same one
 * scaled.
 */
interface Yield {
  readonly impulse: readonly number[];
  readonly change: readonly number[];
  readonly slope: number;
}

export function contactMass(built: BuiltBody): ContactMass {
  const whole = articulatedMass(built);
  const joints = [...built.joints.values()];
  const topology = joints.map((joint) => joint.attached());
  let initialized = false;
  let components: ContactMass[] = [whole];
  const owner = new Map<BuiltSegment, { readonly mass: ContactMass; readonly joints: ReadonlySet<string> }>();
  const at = (segment: BuiltSegment): ContactMass => owner.get(segment)?.mass ?? whole;
  return {
    update() {
      let changed = !initialized;
      for (let k = 0; k < joints.length; k++) {
        const attached = joints[k]!.attached();
        if (attached !== topology[k]) {
          topology[k] = attached;
          changed = true;
        }
      }
      initialized = true;
      if (changed) {
        owner.clear();
        components = [];
        if (topology.every(Boolean)) components.push(whole);
        else {
          const unseen = new Set(built.segments.values());
          while (unseen.size) {
            const first = unseen.values().next().value!;
            const members = new Set([first]);
            unseen.delete(first);
            for (const segment of members) for (const joint of joints) {
              if (!joint.attached()) continue;
              const other = joint.parent === segment ? joint.child : joint.child === segment ? joint.parent : null;
              if (other && unseen.delete(other)) members.add(other);
            }
            const attached = new Map([...built.joints]
              .filter(([, joint]) => joint.attached() && members.has(joint.parent) && members.has(joint.child)));
            const within = new Map([...built.segments].filter(([, segment]) => members.has(segment)));
            const mass = articulatedMass({ ...built, segments: within, joints: attached });
            const component = { mass, joints: new Set(attached.keys()) };
            components.push(mass);
            for (const segment of members) owner.set(segment, component);
          }
        }
      }
      for (const component of components) component.update();
    },
    along: (segment, point, normal) => at(segment).along(segment, point, normal),
    mobility: (segment, point) => at(segment).mobility(segment, point),
    yielding(segment, point, direction, holds, most) {
      const component = owner.get(segment);
      const mass = at(segment);
      const within = component ? holds.filter((hold) => component.joints.has(hold.joint.spec.name)) : holds;
      return mass.yielding(segment, point, direction, within, most);
    },
  };
}

/** One connected tree's floating mass, retaining its independent root speeds. */
function articulatedMass(built: BuiltBody): ContactMass {
  const segments = [...built.segments.values()];
  const joints = [...built.joints.values()];
  const index = new Map(segments.map((segment, i) => [segment, i]));
  const jointIndex = new Map(joints.map((joint, j) => [joint.spec.name, j]));
  const byChild = new Map(joints.map((joint, j) => [joint.child, j]));
  const roots = segments.filter((segment) => !byChild.has(segment));
  if (roots.length !== 1) throw new Error(`${built.spec.model} has ${roots.length} roots; a contact mass needs one`);
  const root = roots[0]!;
  // Each freedom's column, from 6; and each segment's freedoms, its joints' and its ancestors'.
  const firstColumn: number[] = [];
  let n = 6;
  for (const joint of joints) {
    firstColumn.push(n);
    n += joint.dofs.length;
  }
  const lineage = segments.map((segment) => {
    const out: number[] = [];
    for (let at = byChild.get(segment); at !== undefined; at = byChild.get(joints[at]!.parent)) out.push(at);
    return out;
  });
  const localCentre = segments.map((segment) => new Vector3(...localPoint(segment.frame, segment.rigid.centre)));
  const localPivot = joints.map((joint) => new Vector3(...localPoint(joint.child.frame, joint.spec.centre.value)));

  // The pose, as `update` took it; and the arrays its sums are worked in, made once.
  const centres = segments.map(() => [0, 0, 0] as [number, number, number]);
  const inertias = segments.map(() => [[0, 0, 0], [0, 0, 0], [0, 0, 0]]);
  const pivots = joints.map(() => [0, 0, 0] as [number, number, number]);
  const axes: Vec3[][] = joints.map(() => []);
  const origin: [number, number, number] = [0, 0, 0];
  const square = (size = n) => Array.from({ length: size }, () => new Array<number>(size).fill(0));
  const M = square();
  const factor = square();
  const rows6 = Array.from({ length: 6 }, () => new Array<number>(n).fill(0));
  const Iw = rows6.slice(0, 3).map(() => new Array<number>(n).fill(0));
  const R = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  const local = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  // M^-1's columns asked of the pose since `update`, by column; and the factor a yield's held block is worked in, grown as needed.
  const inverseColumns = new Map<number, number[]>();
  let lower: number[][] = [];
  const v = new Vector3();
  const q = new Quaternion();
  const carry = new Quaternion();
  const bodyAxes: [number, number, number][] = [];

  /** The rows of J at `point` on segment `i`, its velocity in the speeds, written in `J`'s first three rows. */
  const velocityRows = (i: number, point: Vec3, J: number[][]): number[][] => {
    for (let k = 0; k < 3; k++) J[k]!.fill(0);
    const r = [point[0] - origin[0], point[1] - origin[1], point[2] - origin[2]];
    // The root's velocity, and its spin across the point: w x r = -r x w.
    for (let k = 0; k < 3; k++) J[k]![k] = 1;
    J[0]![4] = r[2]!;
    J[0]![5] = -r[1]!;
    J[1]![3] = -r[2]!;
    J[1]![5] = r[0]!;
    J[2]![3] = r[1]!;
    J[2]![4] = -r[0]!;
    for (const j of lineage[i]!) {
      const p = pivots[j]!;
      const d = [point[0] - p[0], point[1] - p[1], point[2] - p[2]];
      axes[j]!.forEach((a, k) => {
        const col = firstColumn[j]! + k;
        J[0]![col] = a[1] * d[2]! - a[2] * d[1]!;
        J[1]![col] = a[2] * d[0]! - a[0] * d[2]!;
        J[2]![col] = a[0] * d[1]! - a[1] * d[0]!;
      });
    }
    return J;
  };
  /** Segment `i`'s spin in the speeds, written in `J`'s rows 3 to 5. */
  const spinRows = (i: number, J: number[][]): number[][] => {
    for (let k = 3; k < 6; k++) J[k]!.fill(0);
    for (let k = 0; k < 3; k++) J[3 + k]![3 + k] = 1;
    for (const j of lineage[i]!) {
      axes[j]!.forEach((a, k) => {
        const col = firstColumn[j]! + k;
        J[3]![col] = a[0];
        J[4]![col] = a[1];
        J[5]![col] = a[2];
      });
    }
    return J;
  };
  /** M^-1 b, from the Cholesky factor. */
  const solve = (b: number[]): number[] => {
    const y = b.slice();
    for (let i = 0; i < n; i++) {
      let s = y[i]!;
      for (let k = 0; k < i; k++) s -= factor[i]![k]! * y[k]!;
      y[i] = s / factor[i]![i]!;
    }
    for (let i = n - 1; i >= 0; i--) {
      let s = y[i]!;
      for (let k = i + 1; k < n; k++) s -= factor[k]![i]! * y[k]!;
      y[i] = s / factor[i]![i]!;
    }
    return y;
  };
  const segmentIndex = (segment: BuiltSegment): number => {
    const i = index.get(segment);
    if (i === undefined) throw new Error(`${segment.spec.name} is not a segment of ${built.spec.model}`);
    return i;
  };
  const mobility = (segment: BuiltSegment, point: Vec3): number[][] => {
    const J = velocityRows(segmentIndex(segment), point, Array.from({ length: 3 }, () => new Array<number>(n).fill(0)));
    const columns = J.map((row) => solve(row));
    return J.map((row) => columns.map((column) => row.reduce((sum, x, k) => sum + x * column[k]!, 0)));
  };

  return {
    update() {
      inverseColumns.clear();
      segments.forEach((segment, i) => {
        const rotation = segment.pose.rotation;
        localCentre[i]!.applyRotationQuaternionToRef(rotation, v).addInPlace(segment.pose.position);
        const centre = centres[i]!;
        centre[0] = v.x;
        centre[1] = v.y;
        centre[2] = v.z;
        // R T R' with R's columns the segment frame's axes as they are now.
        const T = segment.rigid.tensor;
        local[0]![0] = T[0];
        local[0]![1] = T[3];
        local[0]![2] = T[4];
        local[1]![0] = T[3];
        local[1]![1] = T[1];
        local[1]![2] = T[5];
        local[2]![0] = T[4];
        local[2]![1] = T[5];
        local[2]![2] = T[2];
        for (let k = 0; k < 3; k++) {
          v.set(k === 0 ? 1 : 0, k === 1 ? 1 : 0, k === 2 ? 1 : 0).applyRotationQuaternionToRef(rotation, v);
          R[k]![0] = v.x;
          R[k]![1] = v.y;
          R[k]![2] = v.z;
        }
        const inertia = inertias[i]!;
        for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) {
          let s = 0;
          for (let k = 0; k < 3; k++) for (let l = 0; l < 3; l++) s += R[k]![a]! * local[k]![l]! * R[l]![b]!;
          inertia[a]![b] = s;
        }
      });
      joints.forEach((joint, j) => {
        localPivot[j]!.applyRotationQuaternionToRef(joint.child.pose.rotation, v).addInPlace(joint.child.pose.position);
        const pivot = pivots[j]!;
        pivot[0] = v.x;
        pivot[1] = v.y;
        pivot[2] = v.z;
        // A body-frame axis as the parent now carries it: P P0^-1.
        Quaternion.InverseToRef(joint.parent.rest, q);
        joint.parent.pose.rotation.multiplyToRef(q, carry);
        axes[j] = motionAxesToRef(joint, jointAngles(joint), bodyAxes).map((a) => {
          v.set(a[0], a[1], a[2]).applyRotationQuaternionToRef(carry, v);
          return [v.x, v.y, v.z] as Vec3;
        });
      });
      const c = centres[index.get(root)!]!;
      origin[0] = c[0];
      origin[1] = c[1];
      origin[2] = c[2];
      // M = sum of m Jv' Jv + Jw' I Jw over the segments, at their centres.
      for (const row of M) row.fill(0);
      segments.forEach((segment, i) => {
        const J = spinRows(i, velocityRows(i, centres[i]!, rows6));
        const m = segment.rigid.mass;
        const I = inertias[i]!;
        for (let a = 0; a < 3; a++) {
          for (let col = 0; col < n; col++) Iw[a]![col] = I[a]![0]! * J[3]![col]! + I[a]![1]! * J[4]![col]! + I[a]![2]! * J[5]![col]!;
        }
        for (let a = 0; a < n; a++) {
          for (let b = a; b < n; b++) {
            const value = m * (J[0]![a]! * J[0]![b]! + J[1]![a]! * J[1]![b]! + J[2]![a]! * J[2]![b]!)
              + J[3]![a]! * Iw[0]![b]! + J[4]![a]! * Iw[1]![b]! + J[5]![a]! * Iw[2]![b]!;
            M[a]![b]! += value;
            if (b !== a) M[b]![a]! += value;
          }
        }
      });
      // Cholesky: M = L L'.
      for (const row of factor) row.fill(0);
      for (let i = 0; i < n; i++) {
        for (let j = 0; j <= i; j++) {
          let s = M[i]![j]!;
          for (let k = 0; k < j; k++) s -= factor[i]![k]! * factor[j]![k]!;
          if (i === j) {
            if (!(s > 0)) throw new Error(`${built.spec.model}'s mass matrix is not positive definite at speed ${i}`);
            factor[i]![i] = Math.sqrt(s);
          } else factor[i]![j] = s / factor[j]![j]!;
        }
      }
    },
    along(segment, point, normal) {
      const g = pushRow(segment, point, normal);
      const x = solve(g);
      return 1 / g.reduce((sum, gi, k) => sum + gi * x[k]!, 0);
    },
    mobility,
    yielding(segment, point, direction, holds, most) {
      const g = pushRow(segment, point, direction);
      const Ag = solve(g);
      const a = g.reduce((sum, gi, k) => sum + gi * Ag[k]!, 0);
      const resisting = holds.filter((hold) => hold.negative > 0 || hold.positive > 0).map((hold) => {
        const j = jointIndex.get(hold.joint.spec.name);
        if (j === undefined) throw new Error(`${hold.joint.spec.name} is not a joint of ${built.spec.model}`);
        return { column: firstColumn[j]! + hold.index, low: -hold.negative, high: hold.positive };
      });
      // The resisting freedoms' block of M^-1, and the push's column of it there.
      const columns = resisting.map(({ column }) => inverseColumn(column));
      const K = resisting.map((_, i) => resisting.map(({ column }) => columns[i]![column]!));
      const c = resisting.map(({ column }) => Ag[column]!);
      return yieldPath({ a, c, K, low: resisting.map(({ low }) => low), high: resisting.map(({ high }) => high), most: most ?? Infinity,
        L: resisting.length > lower.length ? (lower = square(resisting.length)) : lower });
    },
  };

  /** Column `column` of M^-1 as the pose stood at `update`, solved the first time it is asked. */
  function inverseColumn(column: number): number[] {
    let found = inverseColumns.get(column);
    if (!found) {
      const e = new Array<number>(n).fill(0);
      e[column] = 1;
      inverseColumns.set(column, found = solve(e));
    }
    return found;
  }

  /** The push along `direction` at `point` on `segment` as a row of the body's speeds: n' J, with n of unit length. */
  function pushRow(segment: BuiltSegment, point: Vec3, direction: Vec3): number[] {
    const J = velocityRows(segmentIndex(segment), point, rows6);
    const size = hypot(direction[0], direction[1], direction[2]);
    return J[0]!.map((_, col) => (direction[0] * J[0]![col]! + direction[1] * J[1]![col]! + direction[2] * J[2]![col]!) / size);
  }
}

/**
 * **The path of a push against freedoms that hold** (`Yield`), followed exactly as the impulse
 * grows. The point moves by `a` P + c' l along the push, and the held freedoms turn by c P + K l,
 * where l is what each held freedom's muscles give, within [`low`, `high`]. A freedom whose l is
 * inside its bounds does not turn; one at a bound turns the way the push takes it. With no impulse
 * every freedom holds; each leg of the path runs to the next freedom that reaches a bound or,
 * turning, comes to a stop, and changes it over, the first of equals first. K is a principal block
 * of the inverse of a mass matrix, positive definite, so there is one path. It is followed until
 * the change has reached `most`, the most a blow reads of it (`blowChange`), or every freedom is
 * done changing: its later legs reach impulses no blow carries.
 */
function yieldPath({ a, c, K, low, high, most, L }: {
  readonly a: number; readonly c: readonly number[]; readonly K: readonly (readonly number[])[]; readonly low: readonly number[];
  readonly high: readonly number[]; readonly most: number; readonly L: number[][];
}): Yield {
  const h = c.length;
  const given = new Array<number>(h).fill(0);
  const turning = new Array<number>(h).fill(0);
  // 0 holds; +1 gives at its high bound, -1 at its low.
  const at = new Array<number>(h).fill(0);
  const impulse = [0];
  const change = [0];
  const holding: number[] = [];
  const rate = new Array<number>(h).fill(0);
  const dGiven = new Array<number>(h).fill(0);
  const dTurning = new Array<number>(h).fill(0);
  let P = 0;
  for (let leg = 0; leg <= 4 * h + 8; leg++) {
    holding.length = 0;
    for (let i = 0; i < h; i++) if (at[i] === 0) holding.push(i);
    // What the holding freedoms give per newton second: K_HH r = -c_H.
    solveBlock(K, c, holding, L, rate);
    dGiven.fill(0);
    dTurning.fill(0);
    holding.forEach((i, k) => { dGiven[i] = rate[k]!; });
    let slope = a;
    for (const i of holding) slope += c[i]! * dGiven[i]!;
    if (change[change.length - 1]! >= most) return { impulse, change, slope };
    for (let i = 0; i < h; i++) {
      if (at[i] === 0) continue;
      let d = c[i]!;
      for (const k of holding) d += K[i]![k]! * dGiven[k]!;
      dTurning[i] = d;
    }
    let next = Infinity;
    let which = -1;
    for (let i = 0; i < h; i++) {
      let t = Infinity;
      if (at[i] === 0) {
        if (dGiven[i]! > 0) t = (high[i]! - given[i]!) / dGiven[i]!;
        else if (dGiven[i]! < 0) t = (low[i]! - given[i]!) / dGiven[i]!;
      } else if (at[i]! > 0 ? dTurning[i]! > 0 : dTurning[i]! < 0) t = -turning[i]! / dTurning[i]!;
      if (t < next) {
        next = t;
        which = i;
      }
    }
    if (which < 0) return { impulse, change, slope };
    const t = Math.max(0, next);
    P += t;
    for (let i = 0; i < h; i++) {
      given[i] = given[i]! + dGiven[i]! * t;
      turning[i] = turning[i]! + dTurning[i]! * t;
    }
    if (at[which] === 0) {
      at[which] = dGiven[which]! > 0 ? 1 : -1;
      given[which] = at[which]! > 0 ? high[which]! : low[which]!;
    } else at[which] = 0;
    turning[which] = 0;
    if (t > 0) {
      let v = a * P;
      for (let i = 0; i < h; i++) v += c[i]! * given[i]!;
      impulse.push(P);
      change.push(v);
    }
  }
  throw new Error("a push against held freedoms changed them over more than four times as often as there are freedoms");
}

/**
 * `y`'s first entries the x with A x = b, A = K's block on the rows and columns `holding` names and b
 * = -c there, symmetric positive definite, by Cholesky, worked in `L`'s lower triangle.
 */
function solveBlock(K: readonly (readonly number[])[], c: readonly number[], holding: readonly number[], L: number[][], y: number[]): void {
  const m = holding.length;
  for (let i = 0; i < m; i++) {
    const Ki = K[holding[i]!]!;
    const Li = L[i]!;
    for (let j = 0; j <= i; j++) {
      let s = Ki[holding[j]!]!;
      const Lj = L[j]!;
      for (let k = 0; k < j; k++) s -= Li[k]! * Lj[k]!;
      if (i === j) {
        if (!(s > 0)) throw new Error("a held block of the mass matrix's inverse is not positive definite");
        Li[i] = Math.sqrt(s);
      } else Li[j] = s / Lj[j]!;
    }
  }
  for (let i = 0; i < m; i++) y[i] = -c[holding[i]!]!;
  for (let i = 0; i < m; i++) {
    let s = y[i]!;
    for (let k = 0; k < i; k++) s -= L[i]![k]! * y[k]!;
    y[i] = s / L[i]![i]!;
  }
  for (let i = m - 1; i >= 0; i--) {
    let s = y[i]!;
    for (let k = i + 1; k < m; k++) s -= L[k]![i]! * y[k]!;
    y[i] = s / L[i]![i]!;
  }
}

/** A contact's time, half the period of the mass `mu` on the stiffness `stiffness`: pi sqrt(mu / k), s. */
function contactSeconds(mu: number, stiffness: number): number {
  return Math.PI * Math.sqrt(mu / stiffness);
}

/**
 * **The most change a blow reads of either side's path** (`Yield`, `contactGive`), m/s: the closing
 * speed over the shortest contact the blow can have, the free masses' (`along`, kg) on the contact's
 * stiffness. The holds only lengthen it, and each side's change is at most the two's together.
 */
export function blowChange(aKg: number, bKg: number, closing: number, stiffness: number): number {
  return closing / contactSeconds(aKg * bKg / (aKg + bKg), stiffness);
}

/** The change `y` makes at impulse `P` (`Yield`). */
function changeAt(y: Yield, P: number): number {
  const last = y.impulse.length - 1;
  if (P >= y.impulse[last]!) return y.change[last]! + y.slope * (P - y.impulse[last]!);
  let k = 0;
  while (y.impulse[k + 1]! < P) k++;
  const P0 = y.impulse[k]!;
  const P1 = y.impulse[k + 1]!;
  return y.change[k]! + (y.change[k + 1]! - y.change[k]!) * (P - P0) / (P1 - P0);
}

/** The impulse at which the changes of `a` and `b` together come to `v`: both rise, so there is one. */
function impulseFor(a: Yield, b: Yield, v: number): number {
  const corners = [...a.impulse, ...b.impulse].sort((x, y) => x - y);
  let P0 = 0;
  let v0 = 0;
  for (const P1 of corners) {
    if (!(P1 > P0)) continue;
    const v1 = changeAt(a, P1) + changeAt(b, P1);
    if (v1 >= v) return P0 + (P1 - P0) * (v - v0) / (v1 - v0);
    P0 = P1;
    v0 = v1;
  }
  return P0 + (v - v0) / (a.slope + b.slope);
}

/**
 * **What two bodies pass between them in a blow, their muscles holding** (`Yield`): the impulse
 * that stops their closing at `closing` m/s, and the mass each side meets it with, that impulse
 * over the change it makes there. The holds last the contact's time, T = pi sqrt(mu / k), half the
 * period of the two masses on the contact's stiffness `stiffness` (N/m, the surfaces in series). mu
 * is what the holds make it, and the holds last what mu makes T: from the free masses up, each
 * answer raises the other, to where they agree. A contact with no compliance lasts no time, and
 * meets the free masses.
 */
export function contactGive(
  a: Yield,
  b: Yield,
  closing: number,
  stiffness: number,
): { readonly impulse: number; readonly aKg: number; readonly bKg: number } {
  if (!(closing > 0) || !(stiffness < Infinity)) return { impulse: 0, aKg: 1 / a.slope, bKg: 1 / b.slope };
  let mu = 1 / (a.slope + b.slope);
  let x = 0;
  let T = 0;
  for (let round = 0; round < 32; round++) {
    T = contactSeconds(mu, stiffness);
    x = impulseFor(a, b, closing / T);
    const next = T * x / closing;
    if (!(next > mu)) break;
    mu = next;
  }
  // A side that holds nothing meets its free mass exactly.
  return {
    impulse: T * x,
    aKg: a.impulse.length > 1 ? x / changeAt(a, x) : 1 / a.slope,
    bKg: b.impulse.length > 1 ? x / changeAt(b, x) : 1 / b.slope,
  };
}
