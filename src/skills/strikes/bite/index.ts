import { dataAsset } from "../../../core/data/asset.ts";
import { SUPPORT_REFERENCE } from "../../../control/support-reference.ts";
import type { ExecutorMaking, ExecutorPart } from "../../framework/executor-part.ts";
import type { ActionConfig } from "../../config.ts";
import { bodyRecords } from "../../framework/records.ts";
import { executorOf, varied, type Varied } from "../../framework/variations.ts";
import { biteExecutor, biteSettings, BITE_SETTINGS, fitsBite, validBite, wholeBite, type BiteTuning } from "./bite/bite.ts";
import { jawOf } from "../shared/jaw.ts";
import { strike } from "../shared/strike.ts";

/** **The bite**'s config: its kind, and an experiment's research `tuning` over its body's record, which a link does not carry. */
interface Config extends Varied {
  readonly kind: "bite";
  readonly tuning?: Partial<BiteTuning>;
}

/** The bite's variations: the bite (`bite/`). */
const VARIATIONS = {
  bite: ({ body, aim }: ExecutorMaking, config: Config, actions: readonly ActionConfig[]) =>
    biteExecutor(body, actions.map((action) => action.name), biteSettings(body.built.spec, config), aim),
};

/**
 * **The bite as a part** (`biteExecutor`): a stroke of the jaw of a body with one (`fitsJaw`), struck with its
 * head, which carries it, at a point its aim gives; its teeth pierce (`meets` "point").
 */
const BITE_PART: ExecutorPart<Config> = {
  // Two rows of teeth, closing.
  icon: "M3 4.5h18V8l-2.25 3.5L16.5 8l-2.25 3.5L12 8l-2.25 3.5L7.5 8l-2.25 3.5L3 8Z"
    + "M3 19.5h18V16l-2.25-3.5L16.5 16l-2.25-3.5L12 16l-2.25-3.5L7.5 16l-2.25-3.5L3 16Z",
  role: "executor",
  requires: [SUPPORT_REFERENCE],
  label: "Bite",
  defaults: { kind: "bite" },
  keys: { kind: true, variation: true, tuning: true },
  fields: [],
  slots: [],
  tuning: [...BITE_SETTINGS],
  ...varied({ skill: "bite", label: "bite", variations: VARIATIONS, of: executorOf, fits: [fitsBite] }),
  fitReads: ["bite/bite"], reads: () => ["bite/bite"],
  faults: (config) => config.tuning === undefined || validBite(config.tuning) ? [] : ["invalid bite tuning"],
  effectors: ["head"], aims: true, meets: "point",
  strikesWith: (spec, _config, effector) => jawOf(spec).head.name === effector,
  asSkill: { group: "Strikes", ends: ["standing"] },
};

/** **The bite**, at any part of a foe, aimed at the first surface its teeth meet as the jaw closes (`first-exposed`). */
export const BITE = strike({
  part: BITE_PART,
  data: { "bite/bite": bodyRecords(() => dataAsset(new URL("../../../../assets/skills/strikes/bite/bite.json", import.meta.url))) },
  whole: wholeBite,
  throws: {
    bite: {
      label: "Bite", limbs: "jaw", regions: [{ kind: "mark", mark: "any" }], aim: { kind: "first-exposed" },
      drill: { cell: "bite", rungs: ["biting"], hit: "teeth" },
    },
  },
});

declare module "../../config.ts" {
  interface ExecutorConfigs {
    readonly "bite": Config;
  }
}
