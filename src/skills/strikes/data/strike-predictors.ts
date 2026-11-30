import type { Predictor } from "../../framework/predictor/predictor.ts";

declare module "../../../core/data/store.ts" { interface DataOf { "strike-predictors": readonly Predictor[] } }

import data from "../../../../assets/skills/strikes/strike-predictors.json" with { type: "json" };
import { deepFreeze } from "../../../core/state.ts";

/** The strikes' predictors (`dataOf("strike-predictors")`), fitted to the strikes' profiles (`research/skills/predictors.mjs`): a module of its own, imported only when loaded (`loadData`). */
export const STRIKE_PREDICTORS: unknown = deepFreeze(data.predictors);
