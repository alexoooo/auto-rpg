import type { Refused } from "../../../core/refusal.ts";
import type { MindConfig } from "../../catalog/config.ts";
import { withLegs, type OptionMindConfig } from "./config.ts";
import { GOING } from "../../../skills/locomotion/move/index.ts";
import { stockGaits } from "../../../skills/locomotion/move/gaits.ts";
import type { Gait } from "../../../skills/framework/locomotion-part.ts";
import type { ConfigFor, PartLookup } from "../../../parts/lookup.ts";
import type { StanceTuning } from "../../../control/stance/stance-tuning.ts";

/**
 * **Gaits given research settings**: `preset` on Move's stock gaits among `parts` (`GOING`), each
 * one `tunings` names given its tuning over its own research tuning (`WalkRunConfig.tuning` for the
 * run), and each one `variations` names walked as that variation of its part, all at once, as a
 * search over gaits' settings scores them in a drill. A gait Move has not is refused; a setting the
 * gait's part does not list is a fault where the tree is checked (`Part.tuning`).
 */
export function withGaitTunings(parts: PartLookup, preset: OptionMindConfig, tunings: Readonly<Record<string, object>>, variations: Readonly<Record<string, string>> = {}): OptionMindConfig | Refused {
  const stock = stockGaits(parts), unknown = [...Object.keys(tunings), ...Object.keys(variations)].filter((gait) => !stock.some((one) => one.name === gait));
  if (unknown.length > 0) return { refused: `Move has no gait ${unknown.join(", ")}: ${stock.map((one) => one.name).join(", ")}` };
  const gaits = stock.map((one): Gait => tunings[one.name] === undefined && variations[one.name] === undefined ? one
    : { ...one, legs: { ...one.legs, ...(variations[one.name] === undefined ? {} : { variation: variations[one.name] }),
      ...(tunings[one.name] === undefined ? {} : { tuning: { ...(one.legs as { readonly tuning?: object }).tuning, ...tunings[one.name] } }) } as ConfigFor<"gait"> });
  return withLegs(preset, { ...GOING, gaits });
}

/**
 * **A stance given research settings**: `preset` on the whole-body motor whose balance is the
 * stance, `tuning` over its body's calibration (`STANCE_BALANCE`), as a search over the stance's
 * settings scores it in a drill.
 */
export const withStanceTuning = (preset: OptionMindConfig, tuning: StanceTuning): OptionMindConfig =>
  ({ ...preset, tuning: { ...preset.tuning, parts: { ...preset.tuning?.parts, motor: { kind: "whole-body", balance: { kind: "stance", tuning } } } } });

/**
 * **A gait's training adapter**, the counterpart of a strike's (`profileLearningMind`): `preset` on
 * Move's stock gaits, the one called `gait` in learning mode where `steered` (its research `tuning`
 * of `{ steered: true }`: its record's settings, its actor's learner answered by a trainer).
 * Refused for a mind that is no Option Mind or a gait Move has not.
 */
export function gaitLearningMind(parts: PartLookup, preset: MindConfig, request: { readonly gait: string; readonly steered?: true }): MindConfig | Refused {
  if (preset.kind !== "option") return { refused: `${preset.kind} is not an Option Mind` };
  return withGaitTunings(parts, preset as OptionMindConfig, { [request.gait]: request.steered ? { steered: true } : {} });
}
