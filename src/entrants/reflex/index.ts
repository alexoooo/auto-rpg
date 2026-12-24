import type { Entrant } from "../../minds/index.ts";
import { REFLEX_CONTROLLER } from "../../minds/option/index.ts";
import { deepFreeze } from "../../core/state.ts";

/** An active opponent choosing directly from its skills, and a target that stands and gets up and never attacks. */
export const REFLEX: Entrant = deepFreeze({
  name: "reflex", minds: [REFLEX_CONTROLLER],
  presets: {
    reflex: { label: "Reflex", config: { kind: "reflex:mind", style: "press" } },
    still: { label: "Still (stands and gets up)", config: { kind: "reflex:mind", style: "still" } },
  },
});
