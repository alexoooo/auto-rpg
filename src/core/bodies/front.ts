import { isSide, pairedSegment, otherSide, SIDES, type Side } from "./bilateral.ts";
import { opposite } from "./mirror.ts";
import type { BodySpec, ItemSpec } from "./spec/body.ts";

/** Whether `item` is a shield: it has a face it covers with. */
const isShield = (item: ItemSpec): boolean => item.coverNormal !== undefined;

/**
 * **The foot a body of `spec` keeps ahead** in a stance that has one ahead: the one it chose (`BodySpec.front`), else by what it
 * holds. A shield in one hand alone goes in front; a weapon in one hand, the other empty, goes behind; else the left foot is ahead.
 */
export function frontOf(spec: Pick<BodySpec, "front" | "held">): Side {
  if (spec.front) return spec.front;
  const heldIn = (side: Side) => (spec.held ?? []).filter(({ segment }) => segment === pairedSegment("hand", side));
  const shielded = SIDES.filter((side) => heldIn(side).some(({ item }) => isShield(item)));
  if (shielded.length === 1) return shielded[0]!;
  const armed = SIDES.filter((side) => heldIn(side).length > 0);
  return armed.length === 1 ? otherSide(armed[0]!) : "left";
}

/** Which of a body's hands one is: the one on the side of its front foot, or the other. */
export type Place = "front" | "back";

/** **Whether `hand` of a body of `spec` is its front or its back hand** (`frontOf`). */
export const placeOf = (spec: Pick<BodySpec, "front" | "held">, hand: Side): Place => hand === frontOf(spec) ? "front" : "back";

/**
 * **`name` as it is called on the body everything was measured on**, which has its left foot ahead, for a body with its `front` foot
 * ahead: a limb (`hand.right`), or the side a body lies on (`right`). One with its right foot ahead is that body's mirror image, so
 * it reads what was measured with the two sides swapped.
 */
export function asMeasured(front: Side, name: string): string {
  if (front === "left") return name;
  return isSide(name) ? otherSide(name) : opposite(name);
}

/** The sign a number counted toward the right takes as it is read on the body everything was measured on (`asMeasured`). */
export const senseMeasured = (front: Side): 1 | -1 => front === "left" ? 1 : -1;
