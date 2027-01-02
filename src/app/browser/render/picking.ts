import type { AbstractEngine } from "@babylonjs/core/Engines/abstractEngine.js";
import { Matrix, Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import type { Camera } from "@babylonjs/core/Cameras/camera.js";
import type { Scene } from "@babylonjs/core/scene.js";
import type { GroundPoint } from "../../../skills/framework/movement.ts";
import { localShapeBounds } from "../../../core/bodies/spec/shape-bounds.ts";
import type { DrawnBody, DrawnSegment } from "./drawn-body.ts";

/**
 * Where `pointer` is on `engine`'s canvas, whose box on the page is `rect`, in the input space
 * Babylon picks in: it scales picking inputs itself, so viewport coordinates are converted once.
 */
export function pickingCoordinates(engine: AbstractEngine, { clientX, clientY }: { readonly clientX: number; readonly clientY: number },
  rect: { left: number; top: number; width: number; height: number }): { x: number; y: number } {
  const scaling = engine.getHardwareScalingLevel();
  return { x: (clientX - rect.left) * engine.getRenderWidth() * scaling / rect.width,
    y: (clientY - rect.top) * engine.getRenderHeight() * scaling / rect.height };
}

/** Where `camera` has the floor under `pointer` on the canvas `scene` is drawn on, or null where it has none there. */
export function floorUnder(
  scene: Scene, camera: Camera, pointer: { readonly clientX: number; readonly clientY: number },
): GroundPoint | null {
  const engine = scene.getEngine();
  const { x, y } = pickingCoordinates(engine, pointer, engine.getRenderingCanvas()!.getBoundingClientRect());
  const { origin, direction } = scene.createPickingRay(x, y, null, camera);
  const t = -origin.y / direction.y;
  return Number.isFinite(t) && t >= 0 ? { x: origin.x + t * direction.x, z: origin.z + t * direction.z } : null;
}

/** A segment of a body as a pointer is measured to it: a rod along its longest side, in its own frame, and how thick it is, m. */
export interface Limb {
  readonly segment: DrawnSegment;
  readonly from: Vector3;
  readonly to: Vector3;
  readonly radius: number;
}

/** Every segment of `body` as a rod. */
export function limbsOf(body: Pick<DrawnBody, "segments">): Limb[] {
  return [...body.segments.values()].map(segment => {
    const { min, max } = localShapeBounds(segment.spec, segment.spec.shape);
    const half = min.map((low, k) => (max[k]! - low) / 2);
    const long = half.indexOf(Math.max(...half));
    const radius = Math.max(...half.filter((_, k) => k !== long));
    const end = (way: number) => new Vector3(...min.map((low, k) =>
      (low + max[k]!) / 2 + (k === long ? way * (half[k]! - radius) : 0)));
    return { segment, from: end(-1), to: end(1), radius };
  });
}

/**
 * How far `pointer` is on the screen from the nearest of `limbs` as `scene` last drew them, px of the page: 0 on one, and
 * infinite where all are behind the camera.
 */
export function screenGap(scene: Scene, limbs: readonly Limb[], pointer: { readonly clientX: number; readonly clientY: number }): number {
  const camera = scene.activeCamera!;
  const rect = scene.getEngine().getRenderingCanvas()!.getBoundingClientRect();
  const viewport = camera.viewport.toGlobal(rect.width, rect.height);
  const project = (at: Vector3) => Vector3.Project(at, Matrix.IdentityReadOnly, scene.getTransformMatrix(), viewport);
  const aside = camera.getDirection(Vector3.RightReadOnly);
  const [px, py] = [pointer.clientX - rect.left, pointer.clientY - rect.top];
  let nearest = Infinity;
  for (const { segment, from, to, radius } of limbs) {
    // A part cut off is no longer the body.
    if (!segment.attached) continue;
    const pose = segment.node.getWorldMatrix();
    const start = Vector3.TransformCoordinates(from, pose);
    const a = project(start);
    const b = project(Vector3.TransformCoordinates(to, pose));
    if (a.z < 0 || a.z > 1 || b.z < 0 || b.z > 1) continue;
    const rim = project(start.addInPlace(aside.scale(radius)));
    const [dx, dy] = [b.x - a.x, b.y - a.y];
    const along = Math.min(1, Math.max(0, ((px - a.x) * dx + (py - a.y) * dy) / (dx * dx + dy * dy || 1)));
    const off = Math.hypot(px - a.x - along * dx, py - a.y - along * dy) - Math.hypot(rim.x - a.x, rim.y - a.y);
    nearest = Math.min(nearest, Math.max(0, off));
  }
  return nearest;
}
