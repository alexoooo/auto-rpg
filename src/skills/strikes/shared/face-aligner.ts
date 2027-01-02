import { carriedAt } from "../../../core/bodies/spec/body.ts";
import { Vector3 } from "../../../core/math/vector.ts";
import type { BodyView } from "../../../control/body.ts";
import { carriedFrame, rigidPoints } from "../../../core/bodies/build/rigid.ts";
import { pointAtToRef, specChainTo } from "../../../control/kinematics.ts";
import type { MusclePush } from "../../../control/motor.ts";
import { solve3To } from "../../../core/math/flat.ts";
import { channelName } from "../../../core/bodies/muscle/driver.ts";
import type { JointKinematics } from "../../../core/bodies/read-body.ts";
import type { BodySpec } from "../../../core/bodies/spec/body.ts";
import type { Vec3 } from "../../../core/quantity.ts";
import type { StrikingFace } from "./carried-face.ts";
import type { Side } from "../../../core/bodies/bilateral.ts";

/** How far along its facing the second point that reads the face's facing stands from the face, m. */
const ALIGN_LEVER = 0.1;

/** How far each wrist freedom is turned to read what it does to the face's facing, rad. */
const ALIGN_PROBE = 0.01;

/** The damping of the wrist's least-squares turn, rad^2: how little a freedom that barely moves the facing is asked. */
const ALIGN_DAMPING = 0.01;

/** The most a step asks a wrist freedom ahead of where it stands, rad. */
const ALIGN_MOST = 0.5;

/** The turn a wrist freedom is pushed flat out toward, rad: a smaller one is pushed its share of that. */
const ALIGN_FULL = 0.2;

/**
 * **The wrist that turns `hand`'s face onto a way it is asked** (`ask`): the wrist's freedoms asked
 * the turn that brings the face's facing (`StrikingFace.facing`, as `hand` holds its item) onto
 * that way, by a damped least-squares step on their difference (`ALIGN_DAMPING`), each freedom's
 * effect read by turning it `ALIGN_PROBE` on the arm's chain as the body's angles stand, and each
 * pushed toward its turn, flat out from `ALIGN_FULL`, so the wrist holds the face against the
 * arm's pull on the item. Only the facing along the way counts as met (a point leads point first).
 * Null where `hand` holds no item or has no wrist.
 */
export function faceAligner(spec: BodySpec, hand: Side, face: StrikingFace) {
  const carried = carriedAt(spec, `hand.${hand}`);
  const segment = spec.segments.find((one) => one.name === `hand.${hand}`);
  if (!carried || !segment) return null;
  const chain: JointKinematics[] = specChainTo(spec, `hand.${hand}`);
  const wrist = chain.findIndex((joint) => joint.spec.name === `wrist.${hand}`);
  const at = rigidPoints(spec, segment).get(face.point)?.value;
  if (wrist < 0 || !at) return null;
  const frame = carriedFrame(carried);
  const f = face.facing;
  const way = [0, 1, 2].map((k) => frame.x[k]! * f[0] + frame.y[k]! * f[1] + frame.z[k]! * f[2]);
  const length = Math.sqrt(way[0]! * way[0]! + way[1]! * way[1]! + way[2]! * way[2]!);
  const ahead: Vec3 = [
    at[0]! + way[0]! / length * ALIGN_LEVER,
    at[1]! + way[1]! / length * ALIGN_LEVER,
    at[2]! + way[2]! / length * ALIGN_LEVER,
  ];
  const channels = chain.map((joint) => joint.dofs.map((_, k) => channelName(joint, k)));
  const freedoms = Math.min(chain[wrist]!.dofs.length, 3);
  const angles = chain.map((joint) => joint.dofs.map(() => 0));
  const p = new Vector3();
  const q = new Vector3();
  const facing = new Float64Array(3);
  const goal = new Float64Array(3);
  const base = new Float64Array(3);
  const J = new Float64Array(9);
  const A = new Float64Array(9);
  const b = new Float64Array(3);
  const x = new Float64Array(3);
  /** The face's facing, unit, root frame, with the chain at `angles`, onto `facing`. */
  const facingNow = () => {
    pointAtToRef(chain, angles, at, p);
    pointAtToRef(chain, angles, ahead, q);
    const dx = q.x - p.x;
    const dy = q.y - p.y;
    const dz = q.z - p.z;
    const n = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
    facing[0] = dx / n;
    facing[1] = dy / n;
    facing[2] = dz / n;
  };
  return {
    /** The wrist's channels: the ones it asks. */
    channels: Object.freeze(channels[wrist]!.slice(0, freedoms)),
    /**
     * Each wrist channel's angle that turns the face onto `way` (root frame, any length), onto
     * `posture`, and its push toward it onto `pushes`; false where `way` has no length, and nothing
     * is asked.
     */
    ask(view: BodyView, way: ArrayLike<number>, posture: Record<string, number>, pushes: MusclePush[]): boolean {
      const n = Math.sqrt(way[0]! * way[0]! + way[1]! * way[1]! + way[2]! * way[2]!);
      if (!(n > 0)) return false;
      for (let j = 0; j < chain.length; j++) for (let k = 0; k < angles[j]!.length; k++) angles[j]![k] = view.angles[channels[j]![k]!] ?? 0;
      facingNow();
      for (let i = 0; i < 3; i++) {
        goal[i] = way[i]! / n;
        base[i] = facing[i]! - goal[i]!;
      }
      J.fill(0);
      for (let k = 0; k < freedoms; k++) {
        const was = angles[wrist]![k]!;
        // The other way where it would reach a half turn, past which no angle is read (`rotationOfToRef`).
        const probe = was + ALIGN_PROBE < Math.PI ? ALIGN_PROBE : -ALIGN_PROBE;
        angles[wrist]![k] = was + probe;
        facingNow();
        angles[wrist]![k] = was;
        for (let row = 0; row < 3; row++) J[row * 3 + k] = (facing[row]! - goal[row]! - base[row]!) / probe;
      }
      // (J'J + damping) x = -J' r: the least turn that takes the facing onto the way.
      for (let i = 0; i < 3; i++) {
        for (let k = 0; k < 3; k++) {
          A[i * 3 + k] = J[i]! * J[k]! + J[3 + i]! * J[3 + k]! + J[6 + i]! * J[6 + k]! + (i === k ? ALIGN_DAMPING : 0);
        }
        b[i] = -(J[i]! * base[0]! + J[3 + i]! * base[1]! + J[6 + i]! * base[2]!);
      }
      solve3To(A, b, x);
      for (let k = 0; k < freedoms; k++) {
        const turn = Math.max(-ALIGN_MOST, Math.min(ALIGN_MOST, x[k]!));
        const channel = channels[wrist]![k]!;
        posture[channel] = angles[wrist]![k]! + turn;
        if (turn !== 0) pushes.push({ channel, sense: turn > 0 ? 1 : -1, level: Math.min(1, Math.abs(turn) / ALIGN_FULL) });
      }
      return true;
    },
  };
}
