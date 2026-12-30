import { SUPPORT_REFERENCE } from "../../../control/support-reference.ts";
import swingMeta from "../../../../assets/skills/strikes/low-kick/swing.meta.json" with { type: "json" };
import { dataAsset } from "../../../core/data/asset.ts";
import { dataOf } from "../../../core/data/store.ts";
import { aimedPoint, type ExecutorPart } from "../../framework/executor-part.ts";
import type { BodySpec } from "../../../core/bodies/spec/body.ts";
import { executorOf, varied, type ExecutorVariations, type Varied } from "../../framework/variations.ts";
import { strike } from "../shared/strike.ts";
import { bodyRecords, recordFault, tunedOn, tunedSettings, type SkillRecords } from "../../framework/records.ts";
import { number } from "../../../parts/fields.ts";
import {
  LOW_KICK_PATH, lowKickExecutor, kickRefusal, validLowKickPart, validLowKickTuning, wholeLowKick, type LowKickTuning,
} from "./kick.ts";

declare module "../../../core/data/store.ts" {
  interface DataOf {
    "low-kick/swing": SkillRecords<LowKickTuning>;
  }
}

/**
 * The kick's settings a fighter may hold otherwise than its body's record: each as the record's own (`LowKickTuning`), its field's
 * preset the man's.
 */
const HELD = [
  "landed", "trunk", "middle", "lean", "ahead", "follows", "lands", "nears", "reaims", "settled", "through",
  "extendSeconds", "chamberSeconds", "inside", "across", "facing", "admitSpeed", "homes", "rests",
] as const;

interface Config extends Varied, Partial<Pick<LowKickTuning, typeof HELD[number]>> {
  readonly kind: "low-kick";
  readonly tuning?: Partial<LowKickTuning>;
}

/** The body's low swing with any research tuning applied, and over both what the fighter's config sets (`HELD`). */
const settings = (spec: BodySpec, config: Config): LowKickTuning => ({
  ...tunedSettings(dataOf("low-kick/swing")[spec.model], config),
  ...Object.fromEntries(HELD.flatMap((key) => config[key] === undefined ? [] : [[key, config[key]]])),
});

const VARIATIONS: ExecutorVariations<Config> = {
  swing: ({ body, aim }, config, actions) =>
    lowKickExecutor(body, actions.map((a) => a.name), settings(body.built.spec, config), aimedPoint(aim)),
};

/** Either foot swings through an exposed surface on a standing or fallen opponent. */
const LOW_KICK_PART: ExecutorPart<Config> = {
  role: "executor", requires: [SUPPORT_REFERENCE], label: "Low kick", defaults: { kind: "low-kick" },
  // A boot from the side, over its sole.
  icon: "M8 2.5h6.5v9.8l4.6 2.5a3 3 0 0 1 1.6 2.6V19H8ZM6.5 20h15v1.8h-15Z",
  keys: { kind: true, variation: true, tuning: true, landed: true, trunk: true, middle: true, lean: true, ahead: true,
    follows: true, lands: true, nears: true, reaims: true, settled: true, through: true, extendSeconds: true, chamberSeconds: true,
    inside: true, across: true, facing: true, admitSpeed: true, homes: true, rests: true },
  fields: [
    number<Config, "landed">("landed", "Waits for its standing foot to land", { least: 0, most: 1, step: 1, unit: "", preset: 0 }),
    number<Config, "trunk">("trunk", "Holds the trunk to its end", { least: 0, most: 1, step: 1, unit: "", preset: 0 }),
    number<Config, "middle">("middle", "Centres its weight once both feet are down", { least: 0, most: 1, step: 1, unit: "", preset: 0 }),
    number<Config, "lean">("lean", "Leans forward by", { least: 0, most: .5, step: .05, unit: "rad", preset: 0 }),
    number<Config, "ahead">("ahead", "Weight held ahead of the foot by", { least: -.12, most: .12, step: .01, unit: "m", preset: 0 }),
    number<Config, "follows">("follows", "Follows its standing foot with its weight", { least: 0, most: 1, step: 1, unit: "", preset: 0 }),
    number<Config, "lands">("lands", "Follows its standing foot until it bears", { least: 0, most: 1, step: 1, unit: "", preset: 1 }),
    number<Config, "nears">("nears", "Steps in beside its kicking foot", { least: 0, most: 1, step: 1, unit: "", preset: 1 }),
    number<Config, "reaims">("reaims", "Aims again as the leg drives", { least: 0, most: 1, step: 1, unit: "", preset: 0 }),
    number<Config, "settled">("settled", "Ends once he stands quiet, both soles flat", { least: 0, most: 1, step: 1, unit: "", preset: 1 }),
    number<Config, "through">("through", "Drives on past its target by", { least: 0, most: .6, step: .02, unit: "m", preset: .32 }),
    number<Config, "extendSeconds">("extendSeconds", "Drives for", { least: .06, most: .3, step: .01, unit: "s", preset: .14 }),
    number<Config, "chamberSeconds">("chamberSeconds", "Folds its leg for", { least: .06, most: .4, step: .01, unit: "s", preset: .18 }),
    number<Config, "inside">("inside", "Weight held to its kicking foot's side by",
      { least: 0, most: .08, step: .01, unit: "m", preset: .02 }),
    number<Config, "across">("across", "Begins with its target to either side by up to",
      { least: .05, most: .5, step: .01, unit: "of the leg", preset: .17 }),
    number<Config, "facing">("facing", "Begins turned off its target by up to",
      { least: .1, most: 1.5, step: .05, unit: "rad", preset: .45 }),
    number<Config, "admitSpeed">("admitSpeed", "Begins while moving at up to", { least: 0, most: 2, step: .1, unit: "m/s", preset: .6 }),
    number<Config, "homes">("homes", "Steps its foot back where it stood while that holds him to",
      { least: 0, most: .5, step: .01, unit: "m", preset: .2 }),
    number<Config, "rests">("rests", "Begins only where it would come to rest off the line of its feet by up to",
      { least: 0, most: .3, step: .01, unit: "m", preset: .07 }),
  ],
  slots: [], tuning: Object.keys(LOW_KICK_PATH),
  ...varied({ skill: "low-kick", label: "low kick", variations: VARIATIONS, of: executorOf, fits: [
    kickRefusal,
    recordFault("low kick", tunedOn(swingMeta.bodies), wholeLowKick),
    (spec, config) => validLowKickTuning(settings(spec, config)) ? null : "invalid low kick executor settings",
  ] }),
  faults: (config) => config.tuning === undefined || validLowKickPart(config.tuning) ? [] : ["invalid low kick tuning"],
  fitReads: ["low-kick/swing"], reads: () => ["low-kick/swing"], effectors: ["foot.left", "foot.right"], aims: true,
  asSkill: { group: "Strikes", ends: ["standing"] },
};

/** **The low kick**, swung with either foot: it meets any surface along its drive, and is walked to the nearest. */
export const LOW_KICK = strike({
  part: LOW_KICK_PART,
  data: {
    "low-kick/swing": bodyRecords(() => dataAsset(new URL("../../../../assets/skills/strikes/low-kick/swing.json", import.meta.url))),
  },
  whole: wholeLowKick,
  throws: {
    "low-swing": {
      label: "Low swing", runs: { variation: "swing", landed: 1, trunk: 1, middle: 1 },
      limbs: "either-foot", regions: [{ kind: "mark", mark: "any" }], aim: { kind: "nearest" },
      drill: { cell: "low-swing", rungs: ["low", "low-lying"], hit: "foot", emptyHanded: true },
    },
  },
});

declare module "../../config.ts" {
  interface ExecutorConfigs {
    readonly "low-kick": Config;
  }
}
