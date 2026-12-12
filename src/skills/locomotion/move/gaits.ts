import type { GaitName } from "../../framework/skill.ts";
import type { BodySpec } from "../../../core/bodies/spec/body.ts";
import { measuredCarriages } from "../shared/measured.ts";
import type { PartLookup } from "../../../parts/lookup.ts";
import type { Gait } from "../../framework/locomotion-part.ts";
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
 * **The carriage a body of `spec` standing at `numbers` is in**: the carriage measured on the
 * body nearest it (`measuredCarriages`) nearest them, each number over its span (`CARRIAGE_SPANS`);
 * `numbers` where none was measured. A body read so stands as a walk in its carriage would leave
 * it, so the states after that walk ask what the state before it asked.
 */
export function carriageOf(spec: BodySpec, numbers: CarriageNumbers): CarriageNumbers {
  let nearest: CarriageNumbers = numbers;
  let least = Infinity;
  for (const one of Object.values(measuredCarriages(spec) ?? {})) {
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
