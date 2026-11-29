import type { ActionPrior } from "../action-prior.ts";

declare module "../../../../core/data/store.ts" { interface DataOf { "action-prior": ActionPrior } }

import data from "../../../../../assets/minds/action-prior.json" with { type: "json" };
import { deepFreeze } from "../../../../core/state.ts";

/** What a body does at a state, learned (`dataOf("action-prior")`), fitted from the fight record (`research/minds/measure.mjs`): a module of its own, imported only when loaded (`loadData`). */
export const ACTION_PRIOR: unknown = deepFreeze(data);
