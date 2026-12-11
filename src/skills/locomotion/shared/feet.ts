import type { Side } from "../../../core/bodies/bilateral.ts";
import { sideOf, type Feet } from "../../../control/support.ts";
import { FIELD_BIT, type LegsGoal, type LegsAsked } from "../../framework/skill.ts";
import type { Footing } from "./locomotion.ts";

/** **A legs goal on balance's feet**: its footing by side (`onFeet`). */
export type SidedAsk<G extends LegsGoal = LegsAsked> = Omit<G, "footing"> & { readonly footing?: Footing };

/**
 * `goal` on the balance's feet: its footing by side (`Footing`), and the mask of the fields that
 * name an end the balance does not stand on, which are left out for the legs to report unmet.
 */
export function onFeet<G extends LegsGoal>(goal: G, feet: Feet): { readonly goal: SidedAsk<G>; readonly refused: number } {
  let refused = 0;
  const { feet: ends, footing, pose, swing, ...rest } = goal;
  const out: { -readonly [K in keyof SidedAsk]?: SidedAsk[K] } = { ...rest };
  if (ends !== undefined) {
    if (ends.every((end) => sideOf(feet, end) !== undefined)) out.feet = ends; else refused |= FIELD_BIT.feet;
  }
  if (footing !== undefined) {
    const placed: Partial<Record<Side, readonly [number, number]>> = {};
    let fits = true;
    for (const [end, at] of Object.entries(footing)) {
      const side = sideOf(feet, end);
      if (side === undefined || placed[side]) fits = false; else placed[side] = at;
    }
    if (fits && placed.left && placed.right) out.footing = { left: placed.left, right: placed.right }; else refused |= FIELD_BIT.footing;
  }
  if (pose !== undefined) {
    if (Object.keys(pose.anchors ?? {}).every((end) => sideOf(feet, end) !== undefined)) out.pose = pose; else refused |= FIELD_BIT.pose;
  }
  if (swing !== undefined) {
    if (swing === null || sideOf(feet, swing.foot) !== undefined) out.swing = swing; else refused |= FIELD_BIT.swing;
  }
  return { goal: out as SidedAsk<G>, refused };
}
