import { SUPPORT_REFERENCE } from "../../../control/support-reference.ts";
import { MOTOR_BALANCE } from "../../../control/motor-part.ts";
import { deepFreeze } from "../../../core/state.ts";
import type { Varied } from "../../framework/variations.ts";
import { optionalChoice } from "../../../parts/fields.ts";
import { techniquePart } from "../shared/bilateral.ts";
import { ONE_SIDE } from "../shared/modes.ts";
import { RISE_ICON } from "../shared/technique.ts";
import { kipUp } from "./kip-up/kip-up.ts";

interface KipUpConfig extends Varied {
  readonly kind: "kip-up";
  /** How his arms are raised: apart, each hand before its own shoulder; absent, straight up, where they come across each other. */
  readonly hands?: "apart";
}

declare module "../shared/technique.ts" {
  interface TechniqueConfigs {
    readonly "kip-up": KipUpConfig;
  }
}

/** Free the legs and push through the hands into a spring from the knees. */
export const KIP_UP = techniquePart<KipUpConfig>({
  defaults: { kind: "kip-up" },
  keys: { kind: true, variation: true, hands: true },
  fields: [optionalChoice<KipUpConfig, "hands">("hands", "Hands as the arms are raised", "Across each other", () => [
    ["apart", "Apart"],
  ])],
  asSkill: { group: "Stand-up", ends: ["standing"] },
  label: "Knee spring",
  icon: RISE_ICON,
  requires: [SUPPORT_REFERENCE, MOTOR_BALANCE],
  reads: () => ["kip-up", "step-up", "sit-back"],
  moving: true,
  sides: ONE_SIDE,
  edges: deepFreeze((["back", "left", "right", "front", "sitting", "fours"] as const)
    .map(from => ({ from, to: "standing" as const }))),
  make: (own, view, _clock, fitted, config) => kipUp(own, view, fitted, config.hands ?? "across"),
});
