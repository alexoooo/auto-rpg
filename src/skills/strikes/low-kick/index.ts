import { SUPPORT_REFERENCE } from "../../../control/support-reference.ts";
import swingMeta from "../../../../assets/skills/strikes/low-kick/swing.meta.json" with { type: "json" };
import { dataOf } from "../../../core/data/store.ts";
import { aimedPoint, type ExecutorPart } from "../../framework/executor-part.ts";
import type { BodySpec } from "../../../core/bodies/spec/body.ts";
import { executorOf, varied, type ExecutorVariations, type Varied } from "../../framework/variations.ts";
import { recordFault, tunedSettings, type SkillRecords } from "../../framework/records.ts";
import { deepFreeze } from "../../../core/state.ts";
import {
  LOW_KICK_PATH, lowKickExecutor, kickRefusal, validLowKickPart, validLowKickTuning, wholeLowKick, type LowKickTuning,
} from "./kick.ts";

declare module "../../../core/data/store.ts" {
  interface DataOf {
    "low-kick/swing": SkillRecords<LowKickTuning>;
  }
}

interface Config extends Varied {
  readonly kind: "low-kick";
  readonly tuning?: Partial<LowKickTuning>;
}

/** The body's low swing with any research tuning applied. */
const settings = (spec: BodySpec, config: Config): LowKickTuning => tunedSettings(dataOf("low-kick/swing"), spec, config);

const VARIATIONS: ExecutorVariations<Config> = {
  swing: ({ body, aim }, config, actions) =>
    lowKickExecutor(body, actions.map((a) => a.name), settings(body.built.spec, config), aimedPoint(aim)),
};

/** Either foot swings through an exposed surface on a standing or fallen opponent. */
export const LOW_KICK_PART: ExecutorPart<Config> = {
  role: "executor", requires: [SUPPORT_REFERENCE], label: "Low kick", defaults: { kind: "low-kick" },
  // A boot from the side, over its sole.
  icon: "M8 2.5h6.5v9.8l4.6 2.5a3 3 0 0 1 1.6 2.6V19H8ZM6.5 20h15v1.8h-15Z",
  keys: { kind: true, variation: true, tuning: true }, fields: [], slots: [], tuning: Object.keys(LOW_KICK_PATH),
  ...varied({ skill: "low-kick", label: "low kick", variations: VARIATIONS, of: executorOf, fits: [
    kickRefusal,
    recordFault("low kick", deepFreeze(swingMeta.bodies), wholeLowKick),
    (spec, config) => validLowKickTuning(settings(spec, config)) ? null : "invalid low kick executor settings",
  ] }),
  faults: (config) => config.tuning === undefined || validLowKickPart(config.tuning) ? [] : ["invalid low kick tuning"],
  fitReads: ["low-kick/swing"], reads: () => ["low-kick/swing"], effectors: ["foot.left", "foot.right"], aims: true,
  asSkill: { group: "Strikes", ends: ["standing"] },
};

declare module "../../config.ts" {
  interface ExecutorConfigs {
    readonly "low-kick": Config;
  }
}
