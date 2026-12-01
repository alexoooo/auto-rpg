import { SUPPORT_REFERENCE } from "../../../control/support-reference.ts";
import frontMeta from "../../../../assets/skills/strikes/stomp/front.meta.json" with { type: "json" };
import { dataOf } from "../../../core/data/store.ts";
import { aimedPoint, type ExecutorMaking, type ExecutorPart } from "../../framework/executor-part.ts";
import type { ActionConfig } from "../../config.ts";
import type { BodySpec } from "../../../core/bodies/spec/body.ts";
import { chosenVariation, executorOf, makersOf, varied, variationReads, variationRecordFault, type RecordedVariation, type Varied, type Variations } from "../../framework/variations.ts";
import { tunedSettings, type SkillRecords } from "../../framework/records.ts";
import { deepFreeze } from "../../../core/state.ts";
import type { Executor, TargetResolver } from "../../framework/action.ts";
import type { Body } from "../../../control/body.ts";
import { FRONT_KICK_PATH, frontKickExecutor, kickRefusal, validFrontKickPart, validFrontKickTuning, wholeFrontKick, type FrontKickTuning } from "../shared/kick.ts";

/** **The stomp's records**, each its variation's own (`stomp/<variation>`). */
type StompRecordKey = "stomp/front";

declare module "../../../core/data/store.ts" {
  interface DataOf {
    /** Every body's low front kick record (`assets/skills/strikes/stomp/front.json`): the front kick's settings (`FrontKickTuning`). */
    "stomp/front": SkillRecords<FrontKickTuning>;
  }
}

/**
 * A stomp's config: its kind, and an experiment's research `tuning`, which a link does not carry:
 * the front kick's settings, for the low front kick (`VARIATIONS`).
 */
interface Config extends Varied {
  readonly kind: "stomp";
  readonly tuning?: Partial<FrontKickTuning>;
}

/**
 * A variation of the stomp: its executor (`executor`) made with the settings of the record of `key`
 * (`S`) on each of `bodies`, a research tuning over them; whether a research tuning names only its
 * settings (`part`), is whole (`whole`), and its settings are valid (`valid`).
 */
interface StompVariation extends RecordedVariation<(making: ExecutorMaking, config: Config, actions: readonly ActionConfig[]) => Executor> {
  readonly part: (tuning: Config["tuning"]) => boolean;
  readonly whole: (tuning: Config["tuning"]) => boolean;
  readonly valid: (spec: BodySpec, config: Config) => boolean;
}

/** The variation of `executor` by the record of `key` on `bodies` (`StompVariation`). */
function variation<S>(key: StompRecordKey, bodies: readonly string[], executor: (body: Body, actions: readonly string[], settings: S, resolve: TargetResolver) => Executor,
  part: (tuning: Partial<S>) => boolean, whole: (tuning: Partial<S>) => boolean, valid: (settings: S) => boolean): StompVariation {
  const settings = (spec: BodySpec, config: Config): S => tunedSettings(dataOf(key) as SkillRecords<S>, spec, config as { readonly tuning?: Partial<S> });
  return { reads: [key], bodies, part: (tuning) => part(tuning as Partial<S>), whole: (tuning) => whole(tuning as Partial<S>), valid: (spec, config) => valid(settings(spec, config)),
    make: ({ body, aim }, config, actions) => executor(body, actions.map((a) => a.name), settings(body.built.spec, config), aimedPoint(aim)) };
}

/**
 * The stomp's variations, each by its own record: the low front kick (`stomp/front`), the front
 * kick (`frontKickExecutor`) with its height band low, its leg chambered and carried straight
 * through a body lying.
 */
const VARIATIONS: Variations<StompVariation> = {
  front: variation("stomp/front", deepFreeze(frontMeta.bodies), frontKickExecutor, validFrontKickPart, wholeFrontKick, validFrontKickTuning),
};

/** The variation of the stomp a body of `spec` runs as `config` names it (`chosenVariation`), or null where it runs no one. */
const variationOf = (spec: BodySpec, config: Config): StompVariation | null => {
  const chosen = chosenVariation(spec, "stomp", config);
  return chosen !== undefined && Object.hasOwn(VARIATIONS, chosen) ? VARIATIONS[chosen]! : null;
};

/**
 * **The stomp**: a strike of either foot at a body lying ahead, by its variation (`VARIATIONS`),
 * the low front kick (`frontKickExecutor`), its settings its body's record of it
 * (`dataOf("stomp/<variation>")`): a body with none does not throw it. A research `tuning` sets
 * settings over the record's, all of them where the body has none.
 */
export const STOMP_PART: ExecutorPart<Config> = {
  role: "executor", requires: [SUPPORT_REFERENCE], label: "Stomp", defaults: { kind: "stomp" },
  // A boot from the side, over its sole.
  icon: "M8 2.5h6.5v9.8l4.6 2.5a3 3 0 0 1 1.6 2.6V19H8ZM6.5 20h15v1.8h-15Z",
  keys: { kind: true, variation: true, tuning: true }, fields: [], slots: [], tuning: Object.keys(FRONT_KICK_PATH),
  ...varied({ skill: "stomp", label: "stomp", variations: makersOf(VARIATIONS), of: executorOf, fits: [kickRefusal,
    variationRecordFault("stomp", "stomp", VARIATIONS, (tuning: Config["tuning"], name) => VARIATIONS[name]!.whole(tuning)),
    (spec, config) => { const variation = variationOf(spec, config); return variation === null || variation.valid(spec, config) ? null : "invalid stomp executor settings"; }] }),
  faults: (config) => config.tuning === undefined || (config.variation === undefined ? Object.values(VARIATIONS) : Object.hasOwn(VARIATIONS, config.variation) ? [VARIATIONS[config.variation]!] : [])
    .some((variation) => variation.part(config.tuning)) ? [] : ["invalid stomp tuning"],
  fitReads: ["stomp/front"], reads: variationReads(VARIATIONS), effectors: ["foot.left", "foot.right"], aims: true,
  asSkill: { group: "Strikes", ends: ["standing"] },
};

declare module "../../config.ts" {
  interface ExecutorConfigs {
    readonly "stomp": Config;
  }
}
