import { pairedSegment, otherSide, SIDES, type Side } from "./bilateral.ts";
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
