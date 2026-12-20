import { SUPPORT_REFERENCE } from "../../../control/support-reference.ts";
import { MOTOR_BALANCE } from "../../../control/motor-part.ts";
import { deepFreeze } from "../../../core/state.ts";
import { technique } from "../shared/bilateral.ts";
import { ONE_SIDE } from "../shared/modes.ts";
import { RISE_ICON } from "../shared/technique.ts";
import { kipUp } from "./kip-up/kip-up.ts";

declare module "../shared/technique.ts" {
  interface TechniqueConfigs {
    readonly "kip-up": { readonly kind: "kip-up" };
  }
}

/** Free the legs and push through the hands into a spring from the knees. */
export const KIP_UP = technique("kip-up", {
  asSkill: { group: "Stand-up", ends: ["standing"] },
  label: "Knee spring",
  icon: RISE_ICON,
  requires: [SUPPORT_REFERENCE, MOTOR_BALANCE],
  reads: () => ["kip-up", "step-up", "sit-back"],
  purpose: "ascent",
  moving: true,
  sides: ONE_SIDE,
  edges: deepFreeze((["back", "left", "right", "front", "sitting", "fours"] as const)
    .map(from => ({ from, to: "standing" as const }))),
  make: (own, view, _clock, fitted) => kipUp(own, view, fitted),
});
