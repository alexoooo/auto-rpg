import { SUPPORT_REFERENCE } from "../../../control/support-reference.ts";
import frontMeta from "../../../../assets/skills/strikes/low-kick/front.meta.json" with { type: "json" };
import swingMeta from "../../../../assets/skills/strikes/low-kick/swing.meta.json" with { type: "json" };
import { dataOf } from "../../../core/data/store.ts";
import { aimedPoint, type ExecutorMaking, type ExecutorPart } from "../../framework/executor-part.ts";
import type { ActionConfig } from "../../config.ts";
import type { BodySpec } from "../../../core/bodies/spec/body.ts";
import {
  chosenVariation, executorOf, makersOf, varied, variationReads, variationRecordFault, type RecordedVariation, type Varied, type Variations,
} from "../../framework/variations.ts";
import { tunedSettings, type SkillRecords } from "../../framework/records.ts";
import { deepFreeze } from "../../../core/state.ts";
import type { Executor, TargetResolver } from "../../framework/action.ts";
import type { Body } from "../../../control/body.ts";
import {
  FRONT_KICK_PATH, frontKickExecutor, kickRefusal, validFrontKickPart, validFrontKickTuning, wholeFrontKick, type FrontKickTuning,
} from "../shared/kick.ts";

/** **The low kick's records**, each its variation's own (`low-kick/<variation>`). */
type LowKickRecordKey = "low-kick/front" | "low-kick/swing";

declare module "../../../core/data/store.ts" {
  interface DataOf {
    /** Every body's low front kick record (`assets/skills/strikes/low-kick/front.json`): the front kick's settings (`FrontKickTuning`). */
    "low-kick/front": SkillRecords<FrontKickTuning>;
    "low-kick/swing": SkillRecords<FrontKickTuning>;
  }
}

/**
 * A low kick's config: its kind, and an experiment's research `tuning`, which a link does not carry:
 * the front kick's settings, for the low front kick (`VARIATIONS`).
 */
interface Config extends Varied {
  readonly kind: "low-kick";
  readonly tuning?: Partial<FrontKickTuning>;
}

/**
 * A variation of the low kick: its executor (`executor`) made with the settings of the record of `key`
 * (`S`) on each of `bodies`, a research tuning over them; whether a research tuning names only its
 * settings (`part`), is whole (`whole`), and its settings are valid (`valid`).
 */
interface LowKickVariation
  extends RecordedVariation<(making: ExecutorMaking, config: Config, actions: readonly ActionConfig[]) => Executor> {
  readonly part: (tuning: Config["tuning"]) => boolean;
  readonly whole: (tuning: Config["tuning"]) => boolean;
  readonly valid: (spec: BodySpec, config: Config) => boolean;
}

/** The variation of `executor` by the record of `key` on `bodies` (`LowKickVariation`). */
function variation<S>(
  key: LowKickRecordKey,
  bodies: readonly string[],
  executor: (body: Body, actions: readonly string[], settings: S, resolve: TargetResolver) => Executor,
  part: (tuning: Partial<S>) => boolean,
  whole: (tuning: Partial<S>) => boolean,
  valid: (settings: S) => boolean,
): LowKickVariation {
  const settings = (spec: BodySpec, config: Config): S =>
    tunedSettings(dataOf(key) as SkillRecords<S>, spec, config as { readonly tuning?: Partial<S> });
  return {
    reads: [key],
    bodies,
    part: (tuning) => part(tuning as Partial<S>),
    whole: (tuning) => whole(tuning as Partial<S>),
    valid: (spec, config) => valid(settings(spec, config)),
    make: ({ body, aim }, config, actions) =>
      executor(body, actions.map((a) => a.name), settings(body.built.spec, config), aimedPoint(aim)),
  };
}

/**
 * The downward drive follows a low target. The swing follows its own arc from the bearing foot.
 */
const VARIATIONS: Variations<LowKickVariation> = {
  front: variation(
    "low-kick/front",
    deepFreeze(frontMeta.bodies),
    (body: Body, actions: readonly string[], settings: FrontKickTuning, resolve: TargetResolver) =>
      frontKickExecutor(body, actions, settings, resolve, "down"),
    validFrontKickPart,
    wholeFrontKick,
    validFrontKickTuning,
  ),
  swing: variation(
    "low-kick/swing",
    deepFreeze(swingMeta.bodies),
    (body: Body, actions: readonly string[], settings: FrontKickTuning, resolve: TargetResolver) =>
      frontKickExecutor(body, actions, settings, resolve, "swing"),
    validFrontKickPart,
    wholeFrontKick,
    validFrontKickTuning,
  ),
};

/** The variation of the low kick a body of `spec` runs as `config` names it (`chosenVariation`), or null where it runs no one. */
const variationOf = (spec: BodySpec, config: Config): LowKickVariation | null => {
  const chosen = chosenVariation(spec, "low-kick", config);
  return chosen !== undefined && Object.hasOwn(VARIATIONS, chosen) ? VARIATIONS[chosen]! : null;
};

/**
 * **The low kick**: a strike of either foot at a body lying ahead, by its variation (`VARIATIONS`),
 * the low front kick (`frontKickExecutor`), its settings its body's record of it
 * (`dataOf("low-kick/<variation>")`): a body with none does not throw it. A research `tuning` sets
 * settings over the record's, all of them where the body has none.
 */
export const LOW_KICK_PART: ExecutorPart<Config> = {
  role: "executor", requires: [SUPPORT_REFERENCE], label: "Low kick", defaults: { kind: "low-kick" },
  // A boot from the side, over its sole.
  icon: "M8 2.5h6.5v9.8l4.6 2.5a3 3 0 0 1 1.6 2.6V19H8ZM6.5 20h15v1.8h-15Z",
  keys: { kind: true, variation: true, tuning: true }, fields: [], slots: [], tuning: Object.keys(FRONT_KICK_PATH),
  ...varied({ skill: "low-kick", label: "low kick", variations: makersOf(VARIATIONS), of: executorOf, fits: [kickRefusal,
    variationRecordFault("low-kick", "low kick", VARIATIONS, (tuning: Config["tuning"], name) => VARIATIONS[name]!.whole(tuning)),
    (spec, config) => {
      const variation = variationOf(spec, config);
      return variation === null || variation.valid(spec, config) ? null : "invalid low kick executor settings";
    }] }),
  faults: (config) => config.tuning === undefined
    || (config.variation === undefined ? Object.values(VARIATIONS)
      : Object.hasOwn(VARIATIONS, config.variation) ? [VARIATIONS[config.variation]!] : [])
      .some((variation) => variation.part(config.tuning)) ? [] : ["invalid low kick tuning"],
  fitReads: ["low-kick/front", "low-kick/swing"], reads: variationReads(VARIATIONS), effectors: ["foot.left", "foot.right"], aims: true,
  asSkill: { group: "Strikes", ends: ["standing"] },
};

declare module "../../config.ts" {
  interface ExecutorConfigs {
    readonly "low-kick": Config;
  }
}
