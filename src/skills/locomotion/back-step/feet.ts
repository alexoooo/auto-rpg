import type { BodyView } from "../../../control/body.ts";
import type { BearingEnd } from "../../../core/bodies/spec/body.ts";
import { deepFreeze } from "../../../core/state.ts";
import { cos, sin } from "../../../core/math/real.ts";
import type { LegsGoal } from "../../framework/skill.ts";

/** A foot's step: its time, s, and lift, m; the most it is waited for, s, before it is given up. */
export const STEP = deepFreeze({ seconds: .3, lift: .05, most: 1 });

/**
 * One foot's step under way: the foot, the one it bears on, where it goes (world x, z, m), whether
 * it has lifted, and how long it has gone, s.
 */
export interface FootStep {
  readonly foot: BearingEnd;
  readonly bearing: BearingEnd;
  readonly to: readonly [number, number];
  lifted: boolean;
  seconds: number
}

/** The balance's ends from the furthest ahead along `heading` to the furthest back, with how far ahead each is, m. */
export function endsAlong(view: BodyView, heading: number) {
  const fx = sin(heading);
  const fz = cos(heading);
  return Object.entries(view.legs.ends)
    .map(([name, end]) => ({ name: name as BearingEnd, middle: end.middle, along: end.middle.x * fx + end.middle.z * fz }))
    .sort((a, b) => b.along - a.along);
}

/** Whether both feet are down, neither in the air of a step. */
export const planted = (view: BodyView): boolean =>
  view.legs.phase !== "swing" && Object.values(view.legs.ends).every((end) => end.touching);

/** Whether the balance stands on both feet, taking no step. */
export const squared = (view: BodyView): boolean => planted(view) && view.legs.phase === "stand" && !view.legs.own;

/**
 * The legs goal that swings `step`'s foot to its place, bearing on the other, with no walk: once the
 * weight is shifted off it, or at once (`shift`, `SwingGoal`).
 */
export const stepping = (step: FootStep, shift = true): LegsGoal => ({
  walk: null,
  feet: [step.bearing],
  centre: null,
  swing: { foot: step.foot, to: step.to, seconds: STEP.seconds, lift: STEP.lift, shift },
});

/**
 * Whether `step` is over, `dt` s on: landed once lifted, or gone longer than `STEP.most`. It has
 * lifted once its foot swings: a swing the balance takes of itself (`own`) is of the foot it names,
 * so a catch begun before the step lifts is not taken for it.
 */
export function stepOver(step: FootStep, view: BodyView, dt: number): boolean {
  if (view.legs.phase === "swing" && (view.legs.own?.foot ?? step.foot) === step.foot) step.lifted = true;
  step.seconds += dt;
  return step.lifted && view.legs.phase === "stand" || step.seconds > STEP.most;
}
