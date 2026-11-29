import type { Brings } from "../brings.ts";

declare module "../../../../core/data/store.ts" { interface DataOf { "brings": Brings } }

import data from "../../../../../assets/minds/brings.json" with { type: "json" };
import { deepFreeze } from "../../../../core/state.ts";

/** What a body's Options dealt and took while they ran (`dataOf("brings")`), fitted from the fight record (`research/minds/measure.mjs`): a module of its own, imported only when loaded (`loadData`). */
export const BRINGS: unknown = deepFreeze(data);
