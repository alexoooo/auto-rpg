import { pointAtToRef } from "../../../control/kinematics.ts";
import { scalarPathToRef } from "../../../control/point-path.ts";
import type { JointKinematics } from "../../../core/bodies/read-body.ts";
import { channelName } from "../../../core/bodies/muscle/driver.ts";
import type { Pose } from "../../../core/bodies/spec/pose.ts";
import { Vector3 } from "../../../core/math/vector.ts";
import type { Vec3 } from "../../../core/quantity.ts";
import type { SweepSample } from "../../perception/sweep.ts";

/**
 * **A stroke of a chain of joints**: each of its freedoms from its angle in `from` to that in `to` over `seconds`, one that
 * neither names held at zero.
 */
export interface JointStroke {
  readonly chain: readonly JointKinematics[];
  readonly from: Pose;
  readonly to: Pose;
  readonly seconds: number;
}

/**
 * **Where `points` of the chain's last segment go through `stroke`**, root's frame as the body stands upright, `intervals` equal
 * parts of it apart, its time counted from `begins`: each freedom goes along the path its motor follows (`scalarPathToRef`), from
 * rest to rest, so the path is the body's own and the item's own, and no measurement of a throw.
 */
export function strokePath(stroke: JointStroke, points: readonly Vec3[], intervals: number, begins: number): readonly SweepSample[] {
  const { chain, from, to, seconds } = stroke;
  const sampled: [number, number, number] = [0, 0, 0];
  const point = new Vector3();
  return Array.from({ length: intervals + 1 }, (_, i) => {
    const t = seconds * i / intervals;
    const angles = chain.map((joint) => joint.dofs.map((_, k) => {
      const channel = channelName(joint, k);
      scalarPathToRef(from[channel] ?? 0, 0, to[channel] ?? 0, t, seconds, sampled);
      return sampled[0];
    }));
    return { time: begins + t, points: points.map((p) => pointAtToRef(chain, angles, p, point).asArray()) };
  });
}
