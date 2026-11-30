import type { Predictor } from "../../framework/predictor/predictor.ts";

declare module "../../../core/data/store.ts" { interface DataOf { "edge-predictors": readonly Predictor[] } }

import data from "../../../../assets/skills/recovery/edge-predictors.json" with { type: "json" };
import { deepFreeze } from "../../../core/state.ts";

/** The ways up's predictors (`dataOf("edge-predictors")`), fitted to the ways up's profiles (`research/skills/predictors.mjs`): a module of its own, imported only when loaded (`loadData`). */
export const EDGE_PREDICTORS: unknown = deepFreeze(data.predictors);
