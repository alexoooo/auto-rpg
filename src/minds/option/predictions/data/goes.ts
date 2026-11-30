import type { Goes } from "../goes.ts";

declare module "../../../../core/data/store.ts" { interface DataOf { "goes": Goes } }

import data from "../../../../../assets/minds/goes.json" with { type: "json" };
import { deepFreeze } from "../../../../core/state.ts";

/** Where foes went (`dataOf("goes")`), fitted from the fight record (`research/minds/measure.mjs`): a module of its own, imported only when loaded (`loadData`). */
export const GOES: unknown = deepFreeze(data);
