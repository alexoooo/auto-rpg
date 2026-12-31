import { pointAtToRef, specChainTo } from "../../../control/kinematics.ts";
import { scalarPathToRef } from "../../../control/point-path.ts";
import type { JointKinematics } from "../../../core/bodies/read-body.ts";
import { rigidOf } from "../../../core/bodies/build/rigid.ts";
import { channelName } from "../../../core/bodies/muscle/driver.ts";
import { frameOf, localDirection, type BodySpec } from "../../../core/bodies/spec/body.ts";
import type { Pose } from "../../../core/bodies/spec/pose.ts";
import { add, dot, scale, sub } from "../../../core/bodies/spec/vec.ts";
import { cos, sin } from "../../../core/math/real.ts";
import { Vector3 } from "../../../core/math/vector.ts";
import type { Vec3 } from "../../../core/quantity.ts";
import type { SweepSample } from "../../perception/sweep.ts";

/**
 * **A stroke of a chain of joints**: each of its freedoms from its angle in `from` to that in `to` over `seconds`, one that
 * neither names held at zero. With `spans`, when each freedom sets off and how long it takes, s; absent, all of them the whole stroke.
 */
export interface JointStroke {
  readonly chain: readonly JointKinematics[];
  readonly from: Pose;
  readonly to: Pose;
  readonly seconds: number;
  readonly spans?: (channel: string) => readonly [begins: number, takes: number];
}

/** The angles of `chain`'s freedoms `time` into `stroke`: each along the path its motor follows (`scalarPathToRef`), from rest to rest. */
function anglesAt(stroke: Omit<JointStroke, "chain">, chain: readonly JointKinematics[], time: number): readonly number[][] {
  const { from, to, seconds, spans } = stroke;
  const sampled: [number, number, number] = [0, 0, 0];
  return chain.map((joint) => joint.dofs.map((_, k) => {
    const channel = channelName(joint, k);
    const [begins, takes] = spans?.(channel) ?? [0, seconds];
    scalarPathToRef(from[channel] ?? 0, 0, to[channel] ?? 0, Math.max(0, time - begins), takes, sampled);
    return sampled[0];
  }));
}

/**
 * **Where `points` of the chain's last segment go through `stroke`**, root's frame as the body stands upright, `intervals` equal
 * parts of it apart, its time counted from `begins`: the path is the body's own and the item's own, and no measurement of a throw.
 */
export function strokePath(stroke: JointStroke, points: readonly Vec3[], intervals: number, begins: number): readonly SweepSample[] {
  const point = new Vector3();
  return Array.from({ length: intervals + 1 }, (_, i) => {
    const t = stroke.seconds * i / intervals;
    const angles = anglesAt(stroke, stroke.chain, t);
    return { time: begins + t, points: points.map((p) => pointAtToRef(stroke.chain, angles, p, point).asArray()) };
  });
}

/** How much finer than its path a stroke's recoil is worked out. */
const FINER = 4;

/** `point` turned to the body's right by `angle` about the vertical. */
const turned = ([x, y, z]: Vec3, angle: number): Vec3 => [x * cos(angle) + z * sin(angle), y, z * cos(angle) - x * sin(angle)];

/**
 * **`path`, a stroke's (`strokePath`), as the rest of the body gives way to it.** Feet bear a body's weight but hardly keep it from
 * turning or sliding, so through a quick stroke its centre of mass goes on as it was, and what the limb and what it holds gain in
 * turning about the vertical the whole body loses. So a longer or heavier blade turns its body further. All of it is from the
 * body's own masses (`rigidOf`). With `holds`, s, the feet turn the body back as they give way, critically damped over that long.
 */
export function recoiled(
  spec: BodySpec, stroke: Omit<JointStroke, "chain">, path: readonly SweepSample[], holds?: number,
): readonly SweepSample[] {
  const parts = spec.segments.map((segment) => {
    const { mass, centre, tensor: [xx, yy, zz, xy, xz, yz] } = rigidOf(spec, segment);
    const [x, y, z] = localDirection(frameOf(segment), [0, 1, 0]);
    const spin = xx * x * x + yy * y * y + zz * z * z + 2 * (xy * x * y + xz * x * z + yz * y * z);
    return { mass, centre, spin, chain: specChainTo(spec, segment.name) };
  });
  const whole = parts.reduce((sum, { mass }) => sum + mass, 0);
  const spin = parts.reduce((sum, part) => sum + part.spin, 0);
  const at = new Vector3();
  const middle = (centres: readonly Vec3[]): Vec3 => scale(centres.map((c, k) => scale(c, parts[k]!.mass)).reduce(add), 1 / whole);
  const steps = (path.length - 1) * FINER;
  const centresAt = (i: number): readonly Vec3[] => parts.map(({ centre, chain }) => chain.length
    ? pointAtToRef(chain, anglesAt(stroke, chain, stroke.seconds * i / steps), centre, at).asArray() : centre);
  let centres = centresAt(0);
  let turn = 0;
  // How fast the feet have the body turning, rad/s.
  let fed = 0;
  const step = stroke.seconds / steps;
  const start = middle(centres);
  return path.map((sample, i) => {
    for (let k = 1; i > 0 && k <= FINER; k++) {
      const next = centresAt((i - 1) * FINER + k);
      const from = middle(centres);
      const to = middle(next);
      let gained = 0;
      let inertia = spin;
      next.forEach((c, n) => {
        const a = sub(centres[n]!, from);
        const b = sub(c, to);
        const { mass } = parts[n]!;
        gained += mass * (a[2] * b[0] - a[0] * b[2]);
        inertia += mass * dot([(a[0] + b[0]) / 2, 0, (a[2] + b[2]) / 2], [(a[0] + b[0]) / 2, 0, (a[2] + b[2]) / 2]);
      });
      const went = fed * step - gained / inertia;
      if (holds !== undefined) fed -= (turn / holds * step + 2 * went) / holds;
      turn += went;
      centres = next;
    }
    const now = middle(centres);
    return { time: sample.time, points: sample.points.map((point) => add(start, turned(sub(point, now), turn))) };
  });
}
