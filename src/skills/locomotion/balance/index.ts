import { chosenVariation, variationItHas, variationFault, type Varied, type Variations } from "../../framework/variations.ts";
import { fitsAll } from "../../../parts/parts.ts";
import { deepFreeze } from "../../../core/state.ts";
import type { BalancePart } from "../../../control/balance-part.ts";
import { balanceControl } from "../../../control/balance/balance.ts";
import { validStepTuning, type BalanceTuning } from "../../../control/balance/tuning.ts";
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
 * every other body run as they did. It swings a foot of balance's own steps no quicker than 0.225 s
 * (`least`), whatever stride a gait asks, and its walk's pace follows the walk asked at by 0.75 m/s²
 * at most (`follow`), but a jump that speeds it up forward along its facing at its stride's
 * own (`ahead`). A step its leg does not reach by its time lands sooner (`sooner`). `push` is the
 * empty-handed man's, where his bearing leg vaults and pushes off,
 * developed beside `feet` so the two are read on the same drills: `feet`'s settings, and each one
 * it holds that `feet` does not. A walk's step at the edge of its leg's reach on the walk's beat is
 * taken on a quicker one in place of a catch (`quicker`): on the ahead cell he fell in none of 128
 * trials where flat fell in 11, held 1.47 m/s at 1.6 asked where he held 1.04, and stubbed his own
 * foot 2.7 times a trial where he stubbed it 4.4. A step under way lands where the walk's last 3
 * landings say the capture point will be (`landings`): at 1.2 m/s asked he held 1.21 where he ran
 * on to 1.27. A steady step is launched over a double support of 0.1 s, its way peaking at 0.4 of
 * it and the swing, the heel rising no more than 57 degrees (`launch`), the throw of the leg made
 * with both feet down.
 */
const FEET = { least: 0.225, follow: 0.75, ahead: true, sooner: true } as const;
export const BALANCE_VARIATIONS: Variations<BalanceTuning> = deepFreeze({
  balance: {},
  feet: FEET,
  push: { ...FEET, quicker: true, landings: 3, launch: { seconds: 0.1, peak: 0.4, rise: 1 } },
});

/** Whether `config` tunes the balance: a research tuning with a setting in it. */
const tuned = (config: BalanceConfig): boolean => Object.keys(config.tuning ?? {}).length > 0;

/**
 * **Balance**, the game's balance part, in the variation its body's character has
 * (`variationItHas`). Each variation reads the envelope measured on it (`walkEnvelope`), none
 * where it was measured on no body. A tuned balance, by its config or an experiment's, was not
 * measured, so it reads no envelope, as the envelope's own measurement reads none.
 */
export const BALANCE_PART = deepFreeze<BalancePart<BalanceConfig>>({
  role: "balance",
  label: "Balance",
  fields: [],
  slots: [],
  defaults: { kind: "balance" },
  keys: { kind: true, variation: true, tuning: true },
  tuning: ["seconds", "track", "recovery", "step", "least", "follow", "ahead", "sooner", "quicker", "landings", "launch"],
  reference: { fits: soleRefusal, read: standingHeight },
  fits: fitsAll(soleRefusal, variationFault("balance", "balance", BALANCE_VARIATIONS)),
  faults: (config) => config.tuning === undefined ? []
    : typeof config.tuning !== "object" || config.tuning === null || Array.isArray(config.tuning)
      ? ["balance's tuning is a record of its settings (`BalanceTuning`)"]
    : config.tuning.step !== undefined && !validStepTuning(config.tuning.step)
      ? ["balance's tuned steps give every setting of a walk's steps, each valid"]
    : config.tuning.least !== undefined && !(Number.isFinite(config.tuning.least) && config.tuning.least > 0)
      ? ["balance's least swing time is a time, s, above 0"]
    : config.tuning.follow !== undefined && !(Number.isFinite(config.tuning.follow) && config.tuning.follow > 0)
      ? ["balance's follow is the most a walk's pace follows the walk asked at, m/s², above 0"]
    : config.tuning.ahead !== undefined && typeof config.tuning.ahead !== "boolean"
      ? ["balance's ahead is whether a walk's pace speeds up along its facing at its stride's own acceleration, true or false"]
    : config.tuning.sooner !== undefined && typeof config.tuning.sooner !== "boolean"
      ? ["balance's sooner is whether a step its leg does not reach lands sooner, true or false"]
    : config.tuning.quicker !== undefined && typeof config.tuning.quicker !== "boolean"
      ? ["balance's quicker is whether a walk's step past reach on its beat is taken on a quicker one, true or false"]
    : config.tuning.landings !== undefined && !(Number.isInteger(config.tuning.landings) && config.tuning.landings > 0)
      ? ["balance's landings is how many landings the plan takes the capture point's miss over, a whole number above 0"]
    : config.tuning.launch !== undefined && !(typeof config.tuning.launch === "object" && config.tuning.launch !== null
      && Number.isFinite(config.tuning.launch.seconds) && config.tuning.launch.seconds > 0
      && config.tuning.launch.peak > 0 && config.tuning.launch.peak < 1
      && config.tuning.launch.rise > 0 && config.tuning.launch.rise < Math.PI / 2)
      ? [["balance's launch is a double support's least time, s, above 0, the share of it and the swing its way peaks at,",
        "0 to 1, and the heel's most rise, rad, 0 to a right angle"].join(" ")]
    : config.tuning.quicker && config.tuning.least === undefined
      ? ["balance's quicker takes a step down to its least swing time, so it needs least"] : [],
  make: (config) => (built, tuning, assist) => balanceControl(
    built,
    {
      ...balanceCalibration(built.spec.model), ...variationItHas(built.spec, "balance", config, BALANCE_VARIATIONS),
      ...config.tuning, ...tuning,
    },
    assist,
  ),
  envelope: (spec, config, experiment) =>
    !experiment.measuring && !tuned(config) && Object.keys(experiment.balance ?? {}).length === 0
      ? walkEnvelope(spec, chosenVariation(spec, "balance", config)) : null,
  asSkill: { group: "Balance", ends: ["standing"] },
  variations: Object.keys(BALANCE_VARIATIONS),
});

declare module "../../../control/balance-part.ts" {
  interface BalanceConfigs {
    readonly balance: BalanceConfig;
  }
}
