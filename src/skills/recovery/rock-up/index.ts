import { MOTOR_BALANCE } from "../../../control/motor-part.ts";
import { SUPPORT_REFERENCE } from "../../../control/support-reference.ts";
import type { BodySpec } from "../../../core/bodies/spec/body.ts";
import { fitsAll } from "../../../parts/parts.ts";
import { recordFault, tunedOn } from "../../framework/records.ts";
import { variationFault, type Varied } from "../../framework/variations.ts";
import { techniquePart } from "../shared/bilateral.ts";
import { SIT_BACK_BODIES, STEP_UP_BODIES, stepUpTuning, validStepUp, type StepUpTuning } from "../shared/staged/records.ts";
import { stageFaults } from "../shared/staged/stages.ts";
import { RISE_ICON, type TechniquePart } from "../shared/technique.ts";
import { FROM, recipesOf, rockUp } from "./rock-up/rock-up.ts";

/** An experiment may pass a whole immutable recipe tuning in place of the body's record. */
interface RockUpConfig extends Varied {
  readonly kind: "rock-up";
  readonly tuning?: StepUpTuning;
}

declare module "../shared/technique.ts" {
  interface TechniqueConfigs {
    readonly "rock-up": RockUpConfig;
  }
}

const fitsStepUp = recordFault<never>("step up", tunedOn(STEP_UP_BODIES), () => false);
const fitsSitBack = recordFault<never>("sit-back", tunedOn(SIT_BACK_BODIES), () => false);

/** A body has it where it has a step-up and a sit-back record, or the config's tuning, whose stages its joints take. */
function fitsRecipe(spec: BodySpec, config: RockUpConfig): string | null {
  const missing = config.tuning === undefined ? fitsSitBack(spec, {}) ?? fitsStepUp(spec, {}) : null;
  if (missing) return missing;
  const tuning = config.tuning ?? stepUpTuning(spec);
  if (!validStepUp(tuning)) return "invalid step-up settings";
  const { rise, whole, other } = recipesOf(tuning);
  return [rise, whole, other].flatMap(recipe => stageFaults(recipe, spec))[0] ?? null;
}

/** Turn onto the front and rock back onto the feet in one attempt. */
export const ROCK_UP: TechniquePart<RockUpConfig> = Object.freeze({
  ...techniquePart<RockUpConfig>({
    asSkill: { group: "Stand-up", ends: ["standing"] },
    label: "Rock up",
    icon: RISE_ICON,
    defaults: { kind: "rock-up" },
    keys: { kind: true, variation: true, tuning: true },
    moving: true,
    sides: Object.freeze(["left"] as const),
    edges: Object.freeze(FROM.map(from => Object.freeze({ from, to: "standing" as const }))),
    requires: [SUPPORT_REFERENCE, MOTOR_BALANCE],
    reads: () => ["step-up", "sit-back"],
    make: (own, view, _clock, fitted, config) => rockUp(own, view, fitted, config.tuning ?? stepUpTuning(own.spec)),
  }),
  fitReads: ["step-up", "sit-back"] as const,
  fits: fitsAll<RockUpConfig>(variationFault("rock-up", "rock up", ["rock-up"]), fitsRecipe),
  tuning: ["settle", "climb", "stages", "rest", "over", "roll", "sideSwing", "heldSupport", "loadouts"],
  faults: (config: RockUpConfig) =>
    config.tuning === undefined || validStepUp(config.tuning) ? [] : ["tuning: invalid step-up settings"],
});
