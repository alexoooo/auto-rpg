import type { GaitName } from "../../framework/skill.ts";
import type { BodySpec } from "../../../core/bodies/spec/body.ts";
import { nearestBody, type MeasuredBody } from "../../framework/profile/measured-body.ts";
import type { PartLookup } from "../../../parts/lookup.ts";
import type { Gait } from "../../framework/locomotion-part.ts";
import { deepFreeze } from "../../../core/state.ts";
import { CARRIAGE_SPANS } from "../../framework/profile/nearest.ts";
import { type CarriageNumbers } from "../../framework/profile/profile.ts";

/**
 * **The stock gaits** among `parts`: every registered gait part's own (`GaitPart.gaits`), in the
 * order registered; what Move walks by where its config names none. A body walks by those whose
 * variation its character has, and Move changes between them on the move (`move`).
 */
export const stockGaits = (parts: PartLookup): readonly Gait[] => parts.candidates("gait").flatMap((legs) => parts.of("gait", legs).gaits);

/** The stock gaits among `parts` (`stockGaits`) as a choice offers them; a gait a config adds is named in its config. */
export const gaitChoices = (parts: PartLookup): readonly [GaitName, string][] => stockGaits(parts).map((gait) => [gait.name, gait.label]);

/**
 * **How a body walking by a gait stands** (`CarriageNumbers`), by the body as numbers (its stature and
 * mass, `MeasuredBody`) and the gait's legs (`kind/variation`): the mean over the trials of a
 * Warrior sparring a Warrior, each square or staggered, 5,287 and 5,269 bodies (sd 0.10 m
 * stagger, 0.11 width, 0.015 and 0.020 height). What a walk by it leaves the body standing at in a
 * search (`Leaves.balance`); a body reads those of the measured body nearest it, however far, and a gait none was measured
 * walking by has none.
 */
const GAIT_CARRIAGES: readonly (MeasuredBody & { readonly gaits: Readonly<Record<string, CarriageNumbers>> })[] = deepFreeze([
  { stature: 1.77, mass: 79, gaits: {
    "walk/square": { stagger: -.008, width: .279, height: .967 },
    "walk/staggered": { stagger: -.01, width: .283, height: .922 },
  } },
]);

/**
 * The gaits' carriages a body of `spec` stands by (`GAIT_CARRIAGES`): those measured on the body
 * nearest it in its numbers, however far, what it holds aside (its carriage is its legs'); null where
 * none was measured.
 */
const carriagesFor = (spec: BodySpec) => nearestBody(GAIT_CARRIAGES, spec, false)?.gaits ?? null;

/** How a body of `spec` walking on `legs` stands (`GAIT_CARRIAGES`); null where none was measured. */
export const gaitCarriage = (legs: { readonly kind: string; readonly variation?: string }, spec: BodySpec): CarriageNumbers | null =>
  carriagesFor(spec)?.[`${legs.kind}/${legs.variation ?? legs.kind}`] ?? null;

/**
 * **The carriage a body of `spec` standing at `numbers` is in**: the gait's carriage measured on the
 * body nearest it (`GAIT_CARRIAGES`) nearest them, each number over its span (`CARRIAGE_SPANS`);
 * `numbers` where none was measured. A body read so stands as a walk in its carriage would leave
 * it, so the states after that walk ask what the state before it asked.
 */
export function carriageOf(spec: BodySpec, numbers: CarriageNumbers): CarriageNumbers {
  let nearest: CarriageNumbers = numbers;
  let least = Infinity;
  for (const one of Object.values(carriagesFor(spec) ?? {})) {
    let squared = 0;
    for (const key of ["stagger", "width", "height"] as const) {
      const d = (one[key] - numbers[key]) / CARRIAGE_SPANS[key];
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
