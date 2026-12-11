import { Matrix, Quaternion, Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import type { DrawnBody } from "./drawn-body.ts";
import { isBodyModel, modelSpec } from "../../../core/bodies/models.ts";
import { frameOf } from "../../../core/bodies/spec/body.ts";
import { localShapeBounds } from "../../../core/bodies/spec/shape-bounds.ts";
import { distance } from "../../../core/bodies/spec/vec.ts";

/** Authored body-frame coordinates into a configured segment's local frame, including its surface deformation. */
export function skinReference(built: DrawnBody, name: string): Matrix {
  const { model } = built.spec;
  if (!isBodyModel(model)) throw new Error(`a skin is referenced to a model's body, not ${model}'s`);
  const source = modelSpec(model).segments.find(s => s.name === name)!;
  const target = built.segments.get(name)!.spec;
  const frame = frameOf(source);
  const reference = Matrix.Compose(Vector3.One(), Quaternion.RotationQuaternionFromAxis(
    Vector3.FromArray(frame.x), Vector3.FromArray(frame.y), Vector3.FromArray(frame.z)), Vector3.FromArray(frame.origin));
  if (source === target) return Matrix.Invert(reference);
  const from = localShapeBounds(source, source.configurations?.shapes[source.configurations.initial] ?? source.shape);
  const to = localShapeBounds(target, target.configurations?.shapes[target.configurations.initial] ?? target.shape);
  const factors = [0, 1, 2].map(i => i === 1
    ? distance(target.proximal.value, target.distal.value) / distance(source.proximal.value, source.distal.value)
    : (to.max[i]! - to.min[i]!) / (from.max[i]! - from.min[i]!));
  const offset = factors.map((k, i) => (to.max[i]! + to.min[i]! - (from.max[i]! + from.min[i]!) * k) / 2);
  return Matrix.Invert(reference).multiply(Matrix.Scaling(factors[0]!, factors[1]!, factors[2]!))
    .multiply(Matrix.Translation(offset[0]!, offset[1]!, offset[2]!));
}
