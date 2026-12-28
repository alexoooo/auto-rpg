import {
  BACK_STEP_OPTION, COVER_OPTION, GUARD_OPTION, HOLD_AT_OPTION, HOLD_OPTION, ORDERS_OPTION, WALK_OPTION,
} from "../../minds/option/options/kinds.ts";
import { STRIKE_OPTIONS } from "../../minds/option/options/strike-kinds.ts";
import {
  BRACE_OPTION, BRACE_TUMBLING_OPTION, FLATTEN_OPTION, WAY_UP_OPTION,
} from "../../minds/option/options/rise.ts";

/**
 * **Every kind of option, by its kind** (`OptionPart`), in the order a picker offers them: a line here
 * registers one, but the strikes', which are read from their own list (`STRIKES`).
 */
export const OPTION_KINDS = {
  orders: ORDERS_OPTION,
  ...STRIKE_OPTIONS,
  "walk-to": WALK_OPTION,
  "steps-back": BACK_STEP_OPTION,
  "brace-tumbling": BRACE_TUMBLING_OPTION,
  "way-up": WAY_UP_OPTION,
  flattening: FLATTEN_OPTION,
  covers: COVER_OPTION,
  "hold-position": HOLD_OPTION,
  "hold-at-place": HOLD_AT_OPTION,
  "hands-at-guard": GUARD_OPTION,
  "brace-down": BRACE_OPTION,
};
