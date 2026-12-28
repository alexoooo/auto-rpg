import { STRIKE_PARTS } from "../../skills/strikes/index.ts";
import { BACK_STEP_PART } from "../../skills/locomotion/back-step/index.ts";

/**
 * **Every executor, by its kind** (`ExecutorPart`), in the order a picker offers them: what a
 * fighter's executors list holds, the strikes (`STRIKES`) and a line here for each other kind.
 */
export const EXECUTORS = { ...STRIKE_PARTS, "back-step": BACK_STEP_PART };
