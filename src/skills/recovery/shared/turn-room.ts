import { liesInTheWay } from "../../../core/bodies/senses.ts";
import type { BodyView } from "../../../control/body.ts";
import type { Side } from "../../../core/bodies/bilateral.ts";
import { segmentOf, type BodySpec } from "../../../core/bodies/spec/body.ts";
import { Vector3 } from "../../../core/math/vector.ts";
import { hypot } from "../../../core/math/real.ts";
import { footprints, NO_SOLIDS, roomAmong } from "../../locomotion/shared/navigation/clear-step.ts";
import { bodyClearance, stepObstacle } from "../../locomotion/shared/navigation/sensed-bounds.ts";

const RIGHT = Object.freeze(new Vector3(1, 0, 0));

/**
 * How much of the ground a body of `spec` lying on its back would turn over to a side is free, 0 to 1: of points its clearance
 * (`bodyClearance`) apart beside its whole length, out as far as the leg that goes over is long, the share with no solid sensed and
 * no part of a body lying within that clearance.
 */
export function turnRoom(spec: BodySpec): (view: BodyView, side: Side) => number {
  const hip = spec.joints.find((joint) => joint.name === "hip.left")!.centre.value;
  const sole = segmentOf(spec, "foot.left")!.distal.value;
  const radius = bodyClearance(spec);
  const steps = Math.floor(hypot(hip[0] - sole[0], hip[1] - sole[1], hip[2] - sole[2]) / radius);
  const right = new Vector3();
  // Midway between his hips, on his body's middle.
  const middle = Object.freeze(new Vector3(0, hip[1], hip[2]));
  const hips = new Vector3();
  return (view, side) => {
    const { root, senses, legs } = view;
    RIGHT.applyRotationQuaternionToRef(root.rotation, right);
    const step = (side === "right" ? radius : -radius) / hypot(right.x, right.z);
    const dx = right.x * step;
    const dz = right.z * step;
    // The body's frame stands at its feet: lying, that is a leg's length from its hips.
    const { x, y, z } = middle.applyRotationQuaternionToRef(root.rotation, hips).addInPlace(root.position);
    const lying = senses.others.flatMap((other) => liesInTheWay(other) ? stepObstacle(view, other).bounds : []);
    const room = roomAmong([...footprints(senses.solids ?? NO_SOLIDS, y, legs.support.y), ...lying], y, radius);
    let free = 0;
    // Hips at the middle, it is about as long above them as below.
    for (let out = 1; out <= steps; out++) for (let along = -steps; along <= steps; along++)
      if (room(x + dx * out - dz * along, z + dz * out + dx * along)) free++;
    return free / (steps * (2 * steps + 1));
  };
}
