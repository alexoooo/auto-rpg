import { technique } from "../shared/bilateral.ts";
import { ROLL_ICON } from "../shared/technique.ts";
import { rollBack } from "./roll-back/roll-back.ts";

/** **Roll onto back** (`rollBack`). */
export const ROLL_BACK = technique("roll-back", {
  asSkill: { group: "Stand-up", ends: ["back"] },
  label: "Roll onto back",
  icon: ROLL_ICON,
  purpose: "fallback",
  sides: Object.freeze(["right"] as const),
  edges: Object.freeze([Object.freeze({ from: "front" as const, to: "back" as const })]),
  make: rollBack,
});

declare module "../shared/technique.ts" {
  interface TechniqueConfigs { readonly "roll-back": { readonly kind: "roll-back" } }
}
