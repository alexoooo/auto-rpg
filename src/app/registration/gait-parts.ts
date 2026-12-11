import { WALK_PART } from "../../skills/locomotion/walk/index.ts";
import { RUN_PART } from "../../skills/locomotion/run/index.ts";
import { BACK_STEP_PART } from "../../skills/locomotion/back-step/index.ts";

/**
 * **Every gait's legs, by its kind** (`GaitPart`), in the order a picker offers them: what a gait
 * walks by (`Gait.legs`), a line here registering one.
 */
export const GAIT_PARTS = { "walk": WALK_PART, "run": RUN_PART, "back-step": BACK_STEP_PART };
