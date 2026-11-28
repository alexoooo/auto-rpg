import type { SwitchCosts } from "../switch-costs.ts";

declare module "../../../../core/data/store.ts" { interface DataOf { "switch-costs": SwitchCosts } }

import data from "../../../../../assets/minds/switch-costs.json" with { type: "json" };
import { deepFreeze } from "../../../../core/state.ts";

/** What letting a running Option go costs (`dataOf("switch-costs")`), fitted from forks (`research/minds/switch-costs.mjs`): a module of its own, imported only when loaded (`loadData`). */
export const SWITCH_COSTS: unknown = deepFreeze(data);
