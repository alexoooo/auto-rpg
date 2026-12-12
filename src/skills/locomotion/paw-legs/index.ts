import { varied, type Varied } from "../../framework/variations.ts";
import type { Gait, GaitPart, Locomotion } from "../../framework/locomotion-part.ts";
import { SUPPORT_REFERENCE } from "../../../control/support-reference.ts";
import type { Body } from "../../../control/body.ts";
import type { ConfigFor, PartLookup } from "../../../parts/lookup.ts";
import { slotOne } from "../../../parts/parts.ts";
import { whenEmpty } from "../../../parts/tree.ts";
import { deepFreeze } from "../../../core/state.ts";
import { fitsPaws } from "../../../control/quadruped/fit.ts";
import { pawGaitBody, type Gait as PawGait } from "../shared/quadruped/parts.ts";
import { GAIT_NAMES, pawLegs, type PawGaitName } from "../shared/quadruped/paw-legs.ts";

/** **The paw legs**' config: the gait it travels by and the one it crawls by (`PawGaitPart`), the stock ones where it names none. */
export interface PawLegsConfig extends Varied {
  readonly kind: "paw-legs";
  readonly trot?: ConfigFor<"paw-gait">;
  readonly crawl?: ConfigFor<"paw-gait">
}

/** The stock gaits: the trot to travel, the crawl close in and while the paws are placed again. */
const STOCK: Readonly<Record<PawGaitName, ConfigFor<"paw-gait">>> =
  deepFreeze({ trot: { kind: "paw-trot" }, crawl: { kind: "paw-crawl" } });

/** What each gait is called. */
const LABELS: Readonly<Record<PawGaitName, string>> = Object.freeze({ trot: "Trot", crawl: "Crawl" });

/**
 * The paw legs' slots: a gait part for each of its gaits (`GAIT_NAMES`), called as `LABELS` calls
 * it, each the stock one (`STOCK`) where empty.
 */
const PAW_SLOTS = Object.freeze(GAIT_NAMES.map(name => ({ ...slotOne(name, LABELS[name], "paw-gait", true), skills: true })));

/** The gait part `config` names for its gait `name`, the stock one where it names none. */
const gaitOf = (config: PawLegsConfig, name: PawGaitName): ConfigFor<"paw-gait"> => config[name] ?? STOCK[name];

/** The paw legs' variations: the paw legs. */
const VARIATIONS = {
  "paw-legs"(body: Body, config: PawLegsConfig, parts: PartLookup): Locomotion {
    const over = pawGaitBody(body);
    const gaits: Partial<Record<PawGaitName, PawGait>> = {};
    for (const name of GAIT_NAMES) {
      const given = gaitOf(config, name);
      const part = parts.of("paw-gait", given);
      if (part.fits(body.built.spec, given, parts) === null) gaits[name] = part.make(over, given);
    }
    return pawLegs(body, gaits);
  },
};

/** The stock paw legs, as each of their gaits walks by them. */
const LEGS: PawLegsConfig = deepFreeze({ kind: "paw-legs" });

/**
 * **The paw legs** (`pawLegs`) as a gait part: a body on three paws or more (`fitsPaws`), its gaits
 * the parts its config names (`PawGaitPart`). Move holds its trot and its crawl as two gaits over
 * the one legs (`Gait.legs`, the same config, so Move makes them once): the legs change between
 * them by their own rule, as they may, and say which they go by (`Locomotion.gait`).
 */
export const PAW_LEGS_PART = deepFreeze<GaitPart<PawLegsConfig>>({
  role: "gait",
  requires: [SUPPORT_REFERENCE],
  label: "Paw legs",
  fields: [],
  defaults: LEGS,
  keys: { kind: true, variation: true, trot: true, crawl: true },
  slots: PAW_SLOTS,
  supplies: (config) => whenEmpty(PAW_SLOTS, config, STOCK),
  ...varied({
    skill: "paw-legs",
    label: "paw legs",
    variations: VARIATIONS,
    of: (body, config) => [body.built.spec, config],
    fits: [
      fitsPaws,
      (spec, config, parts) => GAIT_NAMES.some(name => {
        const gait = gaitOf(config, name);
        return parts.of("paw-gait", gait).fits(spec, gait, parts) === null;
      }) ? null : "has no enabled paw gait",
    ],
  }),
  faults: () => [],
  gaits: GAIT_NAMES.map((name): Gait => ({ name, label: LABELS[name], legs: LEGS })),
  asSkill: { group: "Travel", ends: ["standing"] },
});

declare module "../../config.ts" {
  interface GaitConfigs {
    readonly "paw-legs": PawLegsConfig;
  }
}
