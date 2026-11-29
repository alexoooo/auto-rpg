import type { Falls } from "../falls.ts";

declare module "../../../../core/data/store.ts" { interface DataOf { "falls": Falls } }

import data from "../../../../../assets/minds/falls.json" with { type: "json" };
import { deepFreeze } from "../../../../core/state.ts";

/** How often a body fell while it held or walked (`dataOf("falls")`), fitted from the fight record (`research/minds/measure.mjs`): a module of its own, imported only when loaded (`loadData`). */
export const FALLS: unknown = deepFreeze(data);
