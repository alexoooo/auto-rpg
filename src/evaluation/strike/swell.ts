import type { Rigid } from "../../core/bodies/build/rigid.ts";

/**
 * **The colliders of a carried club's swell** on a hand's rigid body, by their index among its shapes:
 * each carried item's capsule that spans its declared `swellFrom` to `swellTo`. Empty where the hand
 * holds nothing with a swell.
 */
export function swellShapes(rigid: Rigid): ReadonlySet<number> {
  return new Set(rigid.owners.flatMap((owner, index) => {
    if (owner.kind !== "carried") return [];
    const own = rigid.owners.slice(0, index).filter(one => one.kind === "carried" && one.carried === owner.carried).length;
    const shape = owner.carried.item.shapes[own];
    const from = owner.carried.item.points.swellFrom?.value;
    const to = owner.carried.item.points.swellTo?.value;
    return shape?.kind === "capsule" && from && to
      && shape.from.value.every((v, k) => v === from[k]) && shape.to.value.every((v, k) => v === to[k]) ? [index] : [];
  }));
}
