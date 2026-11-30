import type { Predictor } from "../../../framework/predictor/predictor.ts";

declare module "../../../../core/data/store.ts" { interface DataOf { "step-predictors": readonly Predictor[] } }

import data from "../../../../../assets/skills/locomotion/step-predictors.json" with { type: "json" };
import { deepFreeze } from "../../../../core/state.ts";

/** The steps' predictors (`dataOf("step-predictors")`), fitted to the steps' profiles (`research/skills/predictors.mjs`): a module of its own, imported only when loaded (`loadData`). */
export const STEP_PREDICTORS: unknown = deepFreeze(data.predictors);
