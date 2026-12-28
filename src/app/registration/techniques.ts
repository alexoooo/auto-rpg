import { FLATTEN } from "../../skills/recovery/flatten/index.ts";
import { BRACE_MODE } from "../../skills/recovery/brace/index.ts";
import { KIP_UP } from "../../skills/recovery/kip-up/index.ts";
import { ROCK_UP } from "../../skills/recovery/rock-up/index.ts";

/**
 * **Every technique, by its kind** (`TechniquePart`), in the order a picker offers them: the ways
 * up, then the modes of the ground (`isWayUp`); a line here registering one.
 */
export const TECHNIQUES = { "rock-up": ROCK_UP, "kip-up": KIP_UP, flatten: FLATTEN, brace: BRACE_MODE };
