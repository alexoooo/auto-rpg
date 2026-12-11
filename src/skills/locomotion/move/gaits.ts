import type { GaitName } from "../../framework/skill.ts";
import type { BodySpec } from "../../../core/bodies/spec/body.ts";
import { nearestBody, type MeasuredBody } from "../../framework/profile/measured-body.ts";
import type { PartLookup } from "../../../parts/lookup.ts";
import type { Gait } from "../../framework/locomotion-part.ts";
import { deepFreeze } from "../../../core/state.ts";
import { STANCE_SPANS } from "../../framework/profile/nearest.ts";
import { type StanceNumbers } from "../../framework/profile/profile.ts";

/**
 * **The stock gaits** among `parts`: every registered gait part's own (`GaitPart.gaits`), in the
 * order registered; what Move walks by where its config names none. A body walks by those whose
 * variation its character holds, and Move changes between them on the move (`move`).
 */
export const stockGaits = (parts: PartLookup): readonly Gait[] => parts.candidates("gait").flatMap((legs) => parts.of("gait", legs).gaits);

/** The stock gaits among `parts` (`stockGaits`) as a choice offers them; a gait a config adds is named in its config. */
export const gaitChoices = (parts: PartLookup): readonly [GaitName, string][] => stockGaits(parts).map((gait) => [gait.name, gait.label]);

/**
 * **How a body walking by a gait stands** (`StanceNumbers`), by the body as numbers (its stature and
 * mass, `MeasuredBody`) and the gait's legs (`kind/variation`): the mean over the trials of a
 * Warrior sparring a Warrior, each square or staggered, 5,287 and 5,269 bodies (sd 0.10 m
 * stagger, 0.11 width, 0.015 and 0.020 height). What a walk by it leaves the body standing at in a
 * search (`Leaves.stance`); a body reads those of the measured body nearest it, however far, and a gait none was measured
 * walking by has none.
 */
const GAIT_STANCES: readonly (MeasuredBody & { readonly gaits: Readonly<Record<string, StanceNumbers>> })[] = deepFreeze([
  { stature: 1.77, mass: 79, gaits: {
    "stance-walk/stance-walk": { stagger: -.008, width: .279, height: .967 },
    "stance-walk/staggered": { stagger: -.01, width: .283, height: .922 },
  } },
]);

/**
 * The gaits' stances a body of `spec` stands by (`GAIT_STANCES`): those measured on the body
 * nearest it in its numbers, however far, what it holds aside (a stance is its legs'); null where
 * none was measured.
 */
const stancesFor = (spec: BodySpec) => nearestBody(GAIT_STANCES, spec, false)?.gaits ?? null;

/** How a body of `spec` walking on `legs` stands (`GAIT_STANCES`); null where none was measured. */
export const gaitStance = (legs: { readonly kind: string; readonly variation?: string }, spec: BodySpec): StanceNumbers | null =>
  stancesFor(spec)?.[`${legs.kind}/${legs.variation ?? legs.kind}`] ?? null;

/**
 * **The carriage a body of `spec` standing at `numbers` is in**: the gait stance measured on the
 * body nearest it (`GAIT_STANCES`) nearest them, each number over its span (`STANCE_SPANS`);
 * `numbers` where none was measured. A body read so stands as a walk in its carriage would leave
 * it, so the states after that walk ask what the state before it asked.
 */
export function carriageOf(spec: BodySpec, numbers: StanceNumbers): StanceNumbers {
  let nearest: StanceNumbers = numbers;
  let least = Infinity;
  for (const one of Object.values(stancesFor(spec) ?? {})) {
    let squared = 0;
    for (const key of ["stagger", "width", "height"] as const) {
      const d = (one[key] - numbers[key]) / STANCE_SPANS[key];
      squared += d * d;
    }
    if (squared < least) {
      least = squared;
      nearest = one;
    }
  }
  return nearest;
}

/** The gait of `gaits` called `name`; null where none is. */
export const gaitNamed = (gaits: readonly Gait[], name: GaitName): Gait | null => gaits.find((gait) => gait.name === name) ?? null;
