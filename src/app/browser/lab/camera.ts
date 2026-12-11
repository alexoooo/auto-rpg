import type { ArcRotateCamera } from "@babylonjs/core/Cameras/arcRotateCamera.js";
import { Camera } from "@babylonjs/core/Cameras/camera.js";
import { Quaternion, Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import type { CameraMode, Projection } from "../../../game/appearance/view.ts";
import { followCameraAngles, orthoExtents, VIEW_CAMERA } from "../render/camera-math.ts";

/**
 * **How the lab's camera follows the body.** One orbit camera, in one of four ways:
 *
 * - **Free**: the pointer orbits, pans and zooms, and the target follows the pelvis softly.
 * - **Isometric**: the classic isometric angle -- a quarter turn off the axes, looking down at
 *   atan(1/sqrt 2), about 35.3 deg -- held, following the pelvis. Orthographic draws it flat, as
 *   isometric art is drawn; Perspective draws the same view in depth.
 * - **Chase**: behind the body's facing, a little above it, turning after it.
 * - **Side**: beside the body, which faces the right of the frame, turning with it.
 *
 * Only in Free does the pointer turn or pan the camera; the wheel zooms in all four.
 * The body is read from the pelvis node's position and rotation, never a world matrix, whose cache
 * the first reader in a frame freezes; and a replay, which poses the nodes, is followed like the
 * live body.
 */

interface LabCameraRig {
  choose(camera: CameraMode, projection: Projection): void;
  /** Follow a pelvis at `position`, turned `rotation`; `rest` is its rotation facing +z. */
  follow(position: Vector3, rotation: Quaternion, rest: Quaternion, dt: number, aspect: number): void;
}

export function labCameraRig(camera: ArcRotateCamera): LabCameraRig {
  const free = { x: camera.angularSensibilityX, y: camera.angularSensibilityY, pan: camera.panningSensibility };
  let mode: CameraMode = "free";
  let projection: Projection = "orthographic";
  const angles = { azimuth: -Math.PI / 2 - camera.alpha, pitch: Math.PI / 2 - camera.beta, facing: { x: 0, z: 1 } };
  const target = new Vector3();
  return {
    choose(to, drawn) {
      mode = to;
      projection = drawn;
      // Fixed, the pointer neither turns nor pans; the wheel still zooms.
      const fixed = mode !== "free";
      camera.angularSensibilityX = fixed ? Infinity : free.x;
      camera.angularSensibilityY = fixed ? Infinity : free.y;
      camera.panningSensibility = fixed ? 0 : free.pan;
    },
    follow(position, rotation, rest, dt, aspect) {
      target.set(position.x, VIEW_CAMERA.lookHeight, position.z);
      camera.target = Vector3.Lerp(camera.target, target, VIEW_CAMERA.follow);
      if (mode !== "free") {
        angles.azimuth = -Math.PI / 2 - camera.alpha;
        angles.pitch = Math.PI / 2 - camera.beta;
        followCameraAngles(mode, angles, { rotation, rest }, dt);
        camera.alpha = -Math.PI / 2 - angles.azimuth;
        camera.beta = Math.PI / 2 - angles.pitch;
      }
      const flat = mode === "isometric" && projection === "orthographic";
      camera.mode = flat ? Camera.ORTHOGRAPHIC_CAMERA : Camera.PERSPECTIVE_CAMERA;
      if (flat) {
        const e = orthoExtents(camera.radius, camera.fov, aspect);
        camera.orthoTop = e.top;
        camera.orthoBottom = e.bottom;
        camera.orthoLeft = e.left;
        camera.orthoRight = e.right;
      }
    },
  };
}
