import { variationItHas, variationFault, type Varied, type Variations } from "../../framework/variations.ts";
import { fitsAll } from "../../../parts/parts.ts";
import { deepFreeze } from "../../../core/state.ts";
import type { BalancePart } from "../../../control/balance-part.ts";
import { balanceControl } from "../../../control/balance/balance.ts";
import { BALANCE_STEP, validStepTuning, type BalanceTuning } from "../../../control/balance/tuning.ts";
import { LIFT_RISE } from "../../../control/swing-path.ts";
import { soleRefusal, standingHeight } from "../../../control/support.ts";
import { balanceCalibration } from "../shared/balance/calibration.ts";
import { walkEnvelope } from "../shared/measured.ts";

/**
 * **The balance** (`balanceControl`): the centre of mass carried over two feet, stepping to catch it;
 * with a research `tuning`, which a link does not carry, those settings in place of its body's
 * calibration's and its variation's, as a mind's config carries them into a drill
 * (`OptionMindConfig.tuning.parts.motor`).
 */
interface BalanceConfig extends Varied {
  readonly kind: "balance";
  readonly tuning?: BalanceTuning
}

/**
 * The balance's variations, each the settings it runs over its body's calibration (`BalanceTuning`):
 * the balance as it is calibrated. How its walk steps is a gait's (`StepTuning`), not balance's.
 * `feet` is the empty-handed man's, where his feet are placed, developed beside `balance` so the
 * two are read on the same drills: each setting it holds is one the old does not, so `balance` and
 * every other body run as they did. A swing of its asks its sole to rise no quicker than balance's own
 * walk's does (`rise`), whatever stride a gait asks: a quicker swing lifts its foot lower.
 */
const VARIATIONS: Variations<BalanceTuning> = deepFreeze({
  balance: {}, feet: { rise: LIFT_RISE * BALANCE_STEP.lift / (BALANCE_STEP.seconds * BALANCE_STEP.seconds) },
});

/** Whether `config` tunes the balance: a research tuning with a setting in it. */
const tuned = (config: BalanceConfig): boolean => Object.keys(config.tuning ?? {}).length > 0;

/**
 * **Balance**, the game's balance part, in the variation its body's character has
 * (`variationItHas`). Each variation reads the one envelope, measured on the balance as it is
 * calibrated (`walkEnvelope`). A tuned balance, by its config or an experiment's, was not
 * measured, so it reads no envelope, as the envelope's own measurement reads none.
 */
export const BALANCE_PART = deepFreeze<BalancePart<BalanceConfig>>({
  role: "balance",
  label: "Balance",
  fields: [],
  slots: [],
  defaults: { kind: "balance" },
  keys: { kind: true, variation: true, tuning: true },
  tuning: ["seconds", "track", "recovery", "step", "least", "rise"],
  reference: { fits: soleRefusal, read: standingHeight },
  fits: fitsAll(soleRefusal, variationFault("balance", "balance", VARIATIONS)),
  faults: (config) => config.tuning === undefined ? []
    : typeof config.tuning !== "object" || config.tuning === null || Array.isArray(config.tuning)
      ? ["balance's tuning is a record of its settings (`BalanceTuning`)"]
    : config.tuning.step !== undefined && !validStepTuning(config.tuning.step)
      ? ["balance's tuned steps give every setting of a walk's steps, each valid"]
    : config.tuning.least !== undefined && !(Number.isFinite(config.tuning.least) && config.tuning.least > 0)
      ? ["balance's least swing time is a time, s, above 0"]
    : config.tuning.rise !== undefined && !(Number.isFinite(config.tuning.rise) && config.tuning.rise > 0)
      ? ["balance's rise is the most upward acceleration a swing asks its sole, m/s², above 0"] : [],
  make: (config) => (built, tuning, assist) => balanceControl(
    built,
    { ...balanceCalibration(built.spec.model), ...variationItHas(built.spec, "balance", config, VARIATIONS), ...config.tuning, ...tuning },
    assist,
  ),
  envelope: (spec, config, experiment) =>
    !experiment.measuring && !tuned(config) && Object.keys(experiment.balance ?? {}).length === 0 ? walkEnvelope(spec) : null,
  asSkill: { group: "Balance", ends: ["standing"] },
  variations: Object.keys(VARIATIONS),
});

declare module "../../../control/balance-part.ts" {
  interface BalanceConfigs {
    readonly balance: BalanceConfig;
  }
}
