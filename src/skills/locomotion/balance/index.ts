import {
  chosenVariation, unchosenFault, variationFault, variationItHas, type Varied, type Variations,
} from "../../framework/variations.ts";
import { fitsAll } from "../../../parts/parts.ts";
import type { BodySpec } from "../../../core/bodies/spec/body.ts";
import { deepFreeze } from "../../../core/state.ts";
import type { BalancePart } from "../../../control/balance-part.ts";
import { balanceControl } from "../../../control/balance/balance.ts";
import { BALANCE_RECOVERY, validStepTuning, type BalanceTuning } from "../../../control/balance/tuning.ts";
import { soleRefusal, standingHeight } from "../../../control/support.ts";
import { balanceCalibration } from "../shared/balance/calibration.ts";
import { DEFAULT_BALANCE, walkEnvelope } from "../shared/measured.ts";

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
 * Every biped uses the same push-off over its body's calibration. A gait supplies its own steps.
 * A swing takes at least 0.225 s. Pace follows the request at 0.75 m/s² except when accelerating
 * forward, where the stride sets the rate. A foot about to pass its reach lands sooner. At the
 * edge of reach the beat shortens instead of calling for a catch. The last three landings guide
 * the next placement. The launch peaks 40% through double support and swing, with up to one
 * radian of heel rise (see docs/approaches.md, Where the feet go). `thrown` is the same but for a
 * walk's body out past what its feet hold, any way, by more than its walk, caught (`BalanceTuning.thrown`).
 * `stepwise` is `thrown` with a walk turned by its steps, each as far as the hips let it (`BalanceTuning.stepwise`).
 * `stepsround` is `stepwise` with a swing going round the bearing foot by its time (`BalanceTuning.roundly`).
 * `halting` is `stepsround` with a walk asked to stand stopped at once (`BalanceTuning.halts`).
 * `starting` is `halting` with a walk starting the way it is asked, whichever way it faces (`BalanceTuning.starts`).
 * `swerving` is `starting` with a pace it is told to go back against stopped at once, a step under
 * way landing for that (`BalanceTuning.swerves`).
 * `wheeling` is `swerving` with a turn going on through its steps (`BalanceTuning.wheels`).
 * `catching` is `wheeling` with a catch swung with the hip's whole strength (`RecoveryTuning.effort`): the sooner it lands, the less
 * far the body has fallen on.
 * `righting` is `catching` with a step it is asked, a stance's, a catch once the body is pushed past it (`RecoveryTuning.asked`).
 * `easing` is `righting` with a walk asked to stand slowed at its pace's own rate, not stopped at once: `halts` alone taken out.
 * `slowing` and `braking` are `easing` slowed to a stand at 3 and 7.5 m/s² (`BalanceTuning.slows`).
 * `resuming` is `righting` with a walk asked of a body still going gone on with from its speed (`BalanceTuning.resumes`).
 */
const PUSH: BalanceTuning = {
  least: 0.225, follow: 0.75, ahead: true, sooner: true, quicker: true, landings: 3, launch: { peak: 0.4, rise: 1 },
};
export const BALANCE_VARIATIONS: Variations<BalanceTuning> = deepFreeze({
  [DEFAULT_BALANCE]: PUSH,
  thrown: { ...PUSH, thrown: 0.1 },
  stepwise: { ...PUSH, thrown: 0.1, stepwise: true },
  stepsround: { ...PUSH, thrown: 0.1, stepwise: true, roundly: true },
  halting: { ...PUSH, thrown: 0.1, stepwise: true, roundly: true, halts: true },
  starting: { ...PUSH, thrown: 0.1, stepwise: true, roundly: true, halts: true, starts: true },
  swerving: { ...PUSH, thrown: 0.1, stepwise: true, roundly: true, halts: true, starts: true, swerves: true },
  wheeling: { ...PUSH, thrown: 0.1, stepwise: true, roundly: true, halts: true, starts: true, swerves: true, wheels: true },
  catching: {
    ...PUSH, thrown: 0.1, stepwise: true, roundly: true, halts: true, starts: true, swerves: true, wheels: true,
    recovery: { ...BALANCE_RECOVERY, effort: 1 },
  },
  righting: {
    ...PUSH, thrown: 0.1, stepwise: true, roundly: true, halts: true, starts: true, swerves: true, wheels: true,
    recovery: { ...BALANCE_RECOVERY, effort: 1, asked: true },
  },
  easing: {
    ...PUSH, thrown: 0.1, stepwise: true, roundly: true, starts: true, swerves: true, wheels: true,
    recovery: { ...BALANCE_RECOVERY, effort: 1, asked: true },
  },
  resuming: {
    ...PUSH, thrown: 0.1, stepwise: true, roundly: true, halts: true, starts: true, swerves: true, wheels: true, resumes: true,
    recovery: { ...BALANCE_RECOVERY, effort: 1, asked: true },
  },
  slowing: {
    ...PUSH, thrown: 0.1, stepwise: true, roundly: true, starts: true, swerves: true, wheels: true, slows: 3,
    recovery: { ...BALANCE_RECOVERY, effort: 1, asked: true },
  },
  braking: {
    ...PUSH, thrown: 0.1, stepwise: true, roundly: true, starts: true, swerves: true, wheels: true, slows: 7.5,
    recovery: { ...BALANCE_RECOVERY, effort: 1, asked: true },
  },
});

/** The settings of a body of `spec`: its calibration's, its variation's, its config's and an experiment's, each over the last. */
const settled = (spec: BodySpec, config: BalanceConfig, tuning: BalanceTuning | undefined): BalanceTuning => ({
  ...balanceCalibration(spec.model), ...variationItHas(spec, "balance", config, BALANCE_VARIATIONS), ...config.tuning, ...tuning,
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
  tuning: [
    "seconds", "track", "recovery", "step", "least", "follow", "ahead", "starts", "halts", "slows", "resumes", "swerves",
    "sooner", "quicker", "thrown", "landings", "launch", "stepwise", "wheels", "roundly",
  ],
  reference: { fits: soleRefusal, read: standingHeight },
  fits: fitsAll(soleRefusal, variationFault("balance", "balance", BALANCE_VARIATIONS), unchosenFault("balance", "balance")),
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
    : config.tuning.starts !== undefined && typeof config.tuning.starts !== "boolean"
      ? ["balance's starts is whether a walk starts the way it is asked, true or false"]
    : config.tuning.halts !== undefined && typeof config.tuning.halts !== "boolean"
      ? ["balance's halts is whether a walk asked to stand stops at once, true or false"]
    : config.tuning.slows !== undefined && !(Number.isFinite(config.tuning.slows) && config.tuning.slows > 0)
      ? ["balance's slows is how fast a walk asked to stand slows, m/s², above 0"]
    : config.tuning.resumes !== undefined && typeof config.tuning.resumes !== "boolean"
      ? ["balance's resumes is whether a walk goes on from the body's own speed, true or false"]
    : config.tuning.swerves !== undefined && typeof config.tuning.swerves !== "boolean"
      ? ["balance's swerves is whether a walk asked another way stops at once what of its pace does not go that way, true or false"]
    : config.tuning.sooner !== undefined && typeof config.tuning.sooner !== "boolean"
      ? ["balance's sooner is whether a step its leg does not reach lands sooner, true or false"]
    : config.tuning.quicker !== undefined && typeof config.tuning.quicker !== "boolean"
      ? ["balance's quicker is whether a walk's step past reach on its beat is taken on a quicker one, true or false"]
    : config.tuning.thrown !== undefined && !(config.tuning.thrown > 0)
      ? ["balance's thrown is how far past where a catch steps a body going past its walk is caught, in metres above 0"]
    : config.tuning.landings !== undefined && !(Number.isInteger(config.tuning.landings) && config.tuning.landings > 0)
      ? ["balance's landings is how many landings the plan takes the capture point's miss over, a whole number above 0"]
    : config.tuning.launch !== undefined && !(typeof config.tuning.launch === "object" && config.tuning.launch !== null
      && config.tuning.launch.peak > 0 && config.tuning.launch.peak < 1
      && config.tuning.launch.rise > 0 && config.tuning.launch.rise < Math.PI / 2)
      ? [["balance's launch is the share of the double support and the swing its way peaks at, 0 to 1,",
        "and the heel's most rise, rad, 0 to a right angle"].join(" ")]
    : config.tuning.stepwise !== undefined && typeof config.tuning.stepwise !== "boolean"
      ? ["balance's stepwise is whether a walk turns by its steps, true or false"]
    : config.tuning.wheels !== undefined && typeof config.tuning.wheels !== "boolean"
      ? ["balance's wheels is whether a turn by steps goes on through them, true or false"]
    : config.tuning.roundly !== undefined && typeof config.tuning.roundly !== "boolean"
      ? ["balance's roundly is whether a swing goes round the bearing foot by its time, true or false"]
    : config.tuning.quicker && config.tuning.least === undefined
      ? ["balance's quicker takes a step down to its least swing time, so it needs least"] : [],
  make: (config) => (built, tuning, assist) => balanceControl(built, settled(built.spec, config, tuning), assist),
  envelope: (spec, config, experiment) =>
    !experiment.measuring && !tuned(config) && Object.keys(experiment.balance ?? {}).length === 0
      ? walkEnvelope(spec, chosenVariation(spec, "balance", config)) : null,
  stepwise: (spec, config, experiment) => settled(spec, config, experiment.balance).stepwise ?? false,
  asSkill: { group: "Balance", ends: ["standing"] },
  variations: Object.keys(BALANCE_VARIATIONS),
  variationsSet: true,
});

declare module "../../../control/balance-part.ts" {
  interface BalanceConfigs {
    readonly balance: BalanceConfig;
  }
}
