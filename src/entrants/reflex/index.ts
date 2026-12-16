import type { Entrant } from "../../minds/index.ts";
import { REFLEX_CONTROLLER } from "../../minds/option/index.ts";
import { deepFreeze } from "../../core/state.ts";

/** An active opponent choosing directly from its skills. */
export const REFLEX: Entrant = deepFreeze({
  name: "reflex", minds: [REFLEX_CONTROLLER],
  presets: {
    reflex: { label: "Reflex", config: { kind: "reflex:mind", style: "press" } },
    "reflex-wait": { label: "Reflex, wait", config: { kind: "reflex:mind", style: "wait" } },
    "reflex-switch": { label: "Reflex, hold then press", config: { kind: "reflex:mind", style: "switch" } },
  },
});
