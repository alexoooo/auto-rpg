import type { ConfigFor } from "../../../parts/lookup.ts";
import { deepFreeze } from "../../../core/state.ts";
import { GUARD_OPTION, HOLD_OPTION } from "./kinds.ts";
import {
  BRACE_OPTION, BRACE_TUMBLING_OPTION, FLATTEN_OPTION, LAND_OPTION, REGAIN_OPTION, REPOSITION_OPTION, WAY_UP_OPTION,
} from "./rise.ts";

/**
 * **The Options of the rise and of rest**, each as its defaults, in rank order: bracing as it
 * tumbles, regaining, every way up and reposition, flattening, landing, then holding, the hands at
 * guard and bracing down. A Mind of these alone stands, gets up where it is put down, and neither
 * walks, strikes nor answers a foe.
 */
export const RISE_AND_REST: readonly ConfigFor<"option">[] = deepFreeze([
  BRACE_TUMBLING_OPTION, REGAIN_OPTION, WAY_UP_OPTION, REPOSITION_OPTION, FLATTEN_OPTION,
  LAND_OPTION, HOLD_OPTION, GUARD_OPTION, BRACE_OPTION,
].map((part) => part.defaults));
