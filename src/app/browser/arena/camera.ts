import { Camera } from "@babylonjs/core/Cameras/camera.js";
import type { FreeCamera } from "@babylonjs/core/Cameras/freeCamera.js";
import { Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import { VIEW_CAMERA } from "../render/camera-math.ts";
import { orbitCamera, orbitPosition, type CameraSubject } from "../render/orbit-camera.ts";
import type { ArenaView } from "./view.ts";
import type { ArenaSeat as Side } from "../../../game/arena/seat.ts";

export type ArenaSubjects = Readonly<Record<Side, CameraSubject>>;

/**
 * Arena setup framing, set by eye for the band the setup shows the stage in: `distance` where the
 * band is wide, and farther where it is narrow, so the room stays between the contenders' cards.
 */
const OVERVIEW = Object.freeze({ pitch: .78, distance: 32, width: 44 });

/**
 * The Arena supplies its selected fighter, or the fighters' midpoint and the line from the left one to the right, to the common
 * camera, which looks `lookHeight` metres over the floor there.
 */
export function arenaCameraRig(camera: FreeCamera, initial: ArenaView, lookHeight: number = VIEW_CAMERA.lookHeight) {
  const rig = orbitCamera(camera, initial);
  const target = new Vector3();
  let view = initial;
  return {
    choose(next: ArenaView) {
      view = next;
      rig.choose(next);
    },
    reset: rig.reset, orbit: rig.orbit, zoom: rig.zoom, cover: rig.cover,
    get azimuth() { return rig.azimuth; },
    frame(screen: "setup" | "fight", subjects: ArenaSubjects | null, dt: number, aspect: number) {
      if (screen === "setup") {
        target.set(0, 0, 0);
        camera.mode = Camera.PERSPECTIVE_CAMERA;
        camera.position.set(...orbitPosition(target, 0, OVERVIEW.pitch, Math.max(OVERVIEW.distance, OVERVIEW.width / aspect)));
        camera.setTarget(target);
        rig.reset();
        return;
      }
      if (!subjects) return;
      const selected = view.focus === "both" ? null : subjects[view.focus];
      const a = subjects.left.position;
      const b = subjects.right.position;
      target.set(selected?.position.x ?? (a.x + b.x) / 2, lookHeight, selected?.position.z ?? (a.z + b.z) / 2);
      rig.frame(target, selected, dt, aspect, selected ? null : { x: b.x - a.x, z: b.z - a.z });
    },
  };
}
