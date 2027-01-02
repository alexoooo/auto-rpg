import { atan2, hypot } from "../core/math/real.ts";
import type { Intent } from "../skills/framework/intent.ts";
import type { Orders } from "./orders.ts";

/**
 * The way ordered to face, rad, or null where none is: a facing under 8 cm names no direction, its aim point being over the body itself.
 */
export const orderedFacing = (face: Orders["face"]): number | null => face && hypot(face.x, face.z) > .08 ? atan2(face.x, face.z) : null;

/** The final approach's length, m: face as ordered before stopping, while the walk can still turn. */
const FACE_NEAR = 1;

/**
 * **Orders made an intent**: their movement, a direct walk as much as a place or a range, for the
 * body's navigator to go at the speed rule's speed (`travelSpeed`) under the orders' pace and walk;
 * going to a place or a range, facing the way it goes (`travelFacing`) until its final metre,
 * then as ordered while still walking, so a short correction keeps its ordered facing;
 * and walking a direction, facing as ordered or, ordered no facing, the way it goes; walking or
 * standing by the gait ordered, as low as ordered, and turning on the spot as near to its facing as ordered; the hands keep their guard.
 */
export function orderedIntent(
  { report }: { readonly report: { readonly legs: { readonly heading: number } } },
  { move: request, face, facing: within, pace, walk, gait, lower }:
    Pick<Orders, "move" | "face" | "facing" | "pace" | "walk" | "gait" | "lower">,
  guard: Intent["guard"],
): Intent {
  const facing = orderedFacing(face);
  const still: Intent = {
    move: null,
    face: facing ?? report.legs.heading,
    guard,
    actions: [],
    ...(facing === null || within === undefined ? {} : { facing: within }),
    ...(gait === undefined ? {} : { gait }),
    ...(lower === undefined ? {} : { lower }),
  };
  if (!request || request.kind === "direct" && hypot(request.direction.x, request.direction.z) === 0) return still;
  return { ...still, movement: request, ...(pace === undefined ? {} : { pace }), ...(walk ? { walk } : {}),
    ...(facing === null ? { travelFacing: true as const } : request.kind !== "direct" ? { travelFacing: FACE_NEAR } : {}) };
}
