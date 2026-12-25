import { Quaternion, Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import type { CameraMode } from "../../../game/appearance/view.ts";

/** Isometric's diagonal bearing. */
export const ISO_ALPHA = -3 * Math.PI / 4;
/** Isometric's polar angle, from straight down: the three axes foreshortened equally. */
export const ISO_BETA = Math.acos(1 / Math.sqrt(3));
/** Chase's polar angle, 21 degrees above level. */
export const CHASE_BETA = 1.2;
/** Side's polar angle, 8 degrees above level, set by eye. */
export const SIDE_BETA = 1.43;
/**
 * Side's frame, set by eye. It holds `beside` metres past each end of the line it stands beside,
 * and at least `half` metres over and under its middle. Its middle is `lift` of its half height
 * over the point followed, so that bodies stand in its lower part, clear of a HUD along its top.
 * A frame taller than it is wide, a phone's held upright, is all `tall` by the time it is `narrow`
 * times as wide as it is high: it stands `turn` round from beside the line, rad, which draws the
 * line's ends together and the bodies larger, and `rise` higher.
 */
const SIDE_FRAME = Object.freeze({ beside: .65, half: 1.65, lift: .17, tall: { narrow: .5, turn: .95, rise: .14 } });
/** Camera follow and turn rates chosen for body inspection, set by eye. */
export const VIEW_CAMERA = Object.freeze({ turnSeconds: .3, lookHeight: 1, follow: .05 });

/** The angle `from` approaches `to` by over `dt`, turning the short way round. */
function easeAngle(from: number, to: number, dt: number, seconds: number): number {
  const d = to - from;
  const short = d - 2 * Math.PI * Math.round(d / (2 * Math.PI));
  return from + short * (1 - Math.exp(-dt / seconds));
}

const AHEAD = new Vector3(0, 0, 1);
/**
 * Where a body faces on the ground: +z turned by the pelvis's rotation since `rest`, its rotation
 * facing +z. A pelvis turned onto its side keeps `last`.
 */
function facingOf(rotation: Quaternion, rest: Quaternion, last: { x: number; z: number }): { x: number; z: number } {
  const turn = rotation.multiply(Quaternion.Inverse(rest));
  const ahead = new Vector3();
  AHEAD.applyRotationQuaternionToRef(turn, ahead);
  return horizontalForward(ahead.x, ahead.z, last.x, last.z);
}

/**
 * `(x, z)` made a unit bearing on the ground; when it is too short to name one (a pelvis pointing
 * straight up or down), the fallback's bearing, and +z when that is too short as well.
 */
function horizontalForward(x: number, z: number, fallbackX: number, fallbackZ: number): { x: number; z: number } {
  const length = Math.hypot(x, z);
  if (length > 1e-6) return { x: x / length, z: z / length };
  const fallbackLength = Math.hypot(fallbackX, fallbackZ);
  if (fallbackLength > 1e-6) return { x: fallbackX / fallbackLength, z: fallbackZ / fallbackLength };
  return { x: 0, z: 1 };
}

export interface CameraFacing {
  readonly rotation: Quaternion;
  readonly rest: Quaternion
}

/** A line on the ground from one body to another, m: Side stands beside it and holds both its ends in the frame. */
export interface CameraSpan {
  readonly x: number;
  readonly z: number
}

/**
 * The common camera modes turn toward the isometric diagonal, behind the body's facing, or beside
 * a line: `span` where there is one, and the body's facing otherwise. `tall` is how tall Side's frame is (`tallness`).
 */
export function followCameraAngles(mode: CameraMode,
  state: { azimuth: number; pitch: number; facing: { x: number; z: number } }, subject: CameraFacing | null, dt: number,
  span: CameraSpan | null = null, tall = 0): void {
  const approach = 1 - Math.exp(-dt / VIEW_CAMERA.turnSeconds);
  switch (mode) {
    case "free": break;
    case "isometric":
      state.azimuth = easeAngle(state.azimuth, -Math.PI / 2 - ISO_ALPHA, dt, VIEW_CAMERA.turnSeconds);
      state.pitch += (Math.PI / 2 - ISO_BETA - state.pitch) * approach;
      break;
    case "chase":
      if (subject) state.facing = facingOf(subject.rotation, subject.rest, state.facing);
      state.azimuth = easeAngle(state.azimuth, Math.atan2(state.facing.x, state.facing.z), dt, VIEW_CAMERA.turnSeconds);
      state.pitch += (Math.PI / 2 - CHASE_BETA - state.pitch) * approach;
      break;
    case "side":
      // The line runs from the left of the frame to its right: a quarter turn back from looking along it.
      if (span) state.facing = horizontalForward(span.x, span.z, state.facing.x, state.facing.z);
      else if (subject) state.facing = facingOf(subject.rotation, subject.rest, state.facing);
      state.azimuth = easeAngle(state.azimuth, Math.atan2(state.facing.x, state.facing.z) - Math.PI / 2 + tall * SIDE_FRAME.tall.turn,
        dt, VIEW_CAMERA.turnSeconds);
      state.pitch += (Math.PI / 2 - SIDE_BETA + tall * SIDE_FRAME.tall.rise - state.pitch) * approach;
      break;
    default: {
      const never: never = mode;
      throw new Error(`no camera ${never}`);
    }
  }
}

/** How tall a frame `aspect` times as wide as it is high is to Side: 0 where it is no taller than wide, 1 a phone's held upright. */
export const tallness = (aspect: number): number => Math.min(1, Math.max(0, (1 - aspect) / (1 - SIDE_FRAME.tall.narrow)));

/**
 * Where Side stands to hold `span` and a standing body in a frame of vertical field of view `fov`:
 * how far back, by whichever of the frame's width and its height asks for more, and how far over
 * the point followed it looks.
 */
export function sideFrame(span: CameraSpan | null, fov: number, aspect: number): { distance: number; lift: number } {
  const turn = tallness(aspect) * SIDE_FRAME.tall.turn;
  const across = (span ? Math.hypot(span.x, span.z) / 2 * Math.cos(turn) : 0) + SIDE_FRAME.beside;
  const half = Math.max(across / aspect, SIDE_FRAME.half);
  return { distance: half / Math.tan(fov / 2), lift: half * SIDE_FRAME.lift };
}

/** The shares of the frame's height a panel covers, from its top edge and from its bottom one. */
export interface Covered {
  readonly top: number;
  readonly bottom: number;
}

/** The body the uncovered frame holds, standing or lying either way from the point followed, m, with a little room, set by eye. */
const HELD = Object.freeze({ half: 1.05, along: 1 });

/**
 * `framing`, of a camera `pitch` over level with half its field of view's tangent `slope`, moved so
 * that what `covered` leaves of the frame holds a body, standing or lying: farther back only where
 * that is too small, and then up or down no more than it takes. `zoom` is the person's own zoom,
 * which scales how far back that is.
 */
export function clearOf(framing: { readonly distance: number; readonly lift: number }, covered: Covered,
  { pitch, slope, zoom }: { readonly pitch: number; readonly slope: number; readonly zoom: number }): { distance: number; lift: number } {
  const held = HELD.half * Math.cos(pitch) + HELD.along * Math.sin(pitch);
  const half = Math.max(framing.distance * slope, zoom * held / (1 - covered.top - covered.bottom));
  const least = held - half * (1 - 2 * covered.top);
  const most = half * (1 - 2 * covered.bottom) - held;
  // Zoomed in closer than the body fits, its middle stands in the middle of what is left.
  const up = least > most ? (least + most) / 2 : Math.min(most, Math.max(least, framing.lift * Math.cos(pitch)));
  return { distance: half / slope, lift: up / Math.cos(pitch) };
}

/**
 * The orthographic extents that frame what the perspective camera frames at the target, `radius`
 * away with vertical field of view `fov`: switching projection keeps the body its size.
 */
export function orthoExtents(radius: number, fov: number, aspect: number): { top: number; bottom: number; left: number; right: number } {
  const half = radius * Math.tan(fov / 2);
  return { top: half, bottom: -half, left: -half * aspect, right: half * aspect };
}
