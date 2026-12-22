import { BALANCES } from "./registration/balances.ts";
import { MOTORS } from "./registration/motors.ts";
import { AIMS } from "./registration/aims.ts";
import { EXECUTORS } from "./registration/executors.ts";
import { TECHNIQUES } from "./registration/techniques.ts";
import { GUARDS } from "./registration/guards.ts";
import { MIND_KINDS } from "./mind-kinds.ts";
import { LOCOMOTIONS } from "./registration/locomotions.ts";
import { GAIT_PARTS } from "./registration/gait-parts.ts";
import { NAVIGATIONS } from "./registration/navigations.ts";
import { CHOOSERS } from "./registration/option-choosers.ts";
import { OPTION_KINDS } from "./registration/option-kinds.ts";
import { OBJECTIVES } from "./registration/option-objectives.ts";
import { PREDICTIONS } from "./registration/option-predictions.ts";
import { catalogOf, type Catalog, type CatalogLists } from "../minds/catalog/catalog.ts";
import type { RoleConfigs } from "../parts/lookup.ts";
import type { Part } from "../parts/parts.ts";
import { REPTILE_PARTS } from "./registration/quadruped-parts.ts";
import { STRIKE_DATA } from "./data/registration.ts";
import { RUN_DATA } from "../skills/locomotion/run/data/registration.ts";
import { STAGED_DATA } from "../skills/recovery/shared/staged/data/registration.ts";
import { RECOVERY_DATA } from "../skills/recovery/data/registration.ts";
import { RIGHTING_DATA } from "../skills/recovery/righting-recipe/data/registration.ts";
import { BITE_DATA } from "../skills/strikes/bite/data/registration.ts";
import { STEP_PREDICTORS_DATA } from "../skills/locomotion/back-step/data/registration.ts";
import {
  STATE_VALUE_DATA, GROUND_TRY_OUTCOME_DATA, PRESSURE_DATA, SWITCH_COST_DATA, CHOICE_DATA, FALL_RATE_DATA, OPTION_LIFE_CORRECTION_DATA,
  FOE_MOVEMENT_DATA, STRIKE_OUTCOME_DATA, WALK_ARRIVAL_TIME_DATA,
} from "../minds/option/predictions/data/registration.ts";
import { VERSION_DATA } from "../minds/catalog/data-versions.ts";
import { LEG_ADAPTERS } from "./registration/leg-adapters.ts";

/** The config of every kind a role below a mind registers (`RoleConfigs`). */
type Registered = { [R in keyof RoleConfigs]: RoleConfigs[R][keyof RoleConfigs[R]] }[keyof RoleConfigs];

/** A part for each kind a config below a mind may name: a kind no list holds fails to compile. */
type Covered = { readonly [K in Registered["kind"]]: Part<Extract<Registered, { kind: K }>> };

/** What `lists` hold together, each list's own entries. */
type Merged<L> = L extends readonly [infer H, ...infer R] ? H & Merged<R> : unknown;

/** `lists` as one list by kind; a thrown error for a kind two of them name. */
function merged<L extends readonly Readonly<Record<string, Part>>[]>(...lists: L): Merged<L> {
  const out: Record<string, Part> = {};
  for (const list of lists) for (const [kind, part] of Object.entries(list)) {
    if (Object.hasOwn(out, kind)) throw new Error(`two role lists name ${JSON.stringify(kind)}`);
    out[kind] = part;
  }
  return out as Merged<L>;
}

/**
 * **What the toolkit offers** (`CatalogLists`): its kinds of mind (`MIND_KINDS`) and each role's
 * list of parts below a mind, read when asked so a part's module may be read in any order.
 */
export function toolkitLists(): CatalogLists {
  const below: Covered = merged(
    TECHNIQUES, LEG_ADAPTERS, LOCOMOTIONS, GAIT_PARTS, GUARDS, EXECUTORS, MOTORS, BALANCES, NAVIGATIONS, AIMS,
    REPTILE_PARTS, CHOOSERS, OPTION_KINDS, OBJECTIVES, PREDICTIONS,
  );
  return {
    minds: MIND_KINDS,
    parts: [below],
    entrants: [],
    data: [
      STRIKE_DATA, RUN_DATA, STAGED_DATA, RECOVERY_DATA, RIGHTING_DATA, BITE_DATA, STEP_PREDICTORS_DATA, PRESSURE_DATA,
      STATE_VALUE_DATA, WALK_ARRIVAL_TIME_DATA, GROUND_TRY_OUTCOME_DATA, SWITCH_COST_DATA, CHOICE_DATA, FALL_RATE_DATA,
      OPTION_LIFE_CORRECTION_DATA, FOE_MOVEMENT_DATA, STRIKE_OUTCOME_DATA, VERSION_DATA,
    ],
  };
}

/** **The toolkit's catalog**: what the core's own tasks make a mind from; the game's is composed above the core (`src/app/catalog.ts`). */
export const TOOLKIT_CATALOG: Catalog = catalogOf(toolkitLists);
