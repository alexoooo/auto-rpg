import { aimOn } from "../framework/aim-on.ts";
import type { Vec3 } from "../../core/quantity.ts";
import { deepFreeze } from "../../core/state.ts";
import type { AimPart } from "../framework/aim-part.ts";
import { NOT_NEGATIVE, number } from "../../parts/fields.ts";
import { anyBody } from "../../parts/parts.ts";
/**
 * **The centre aim**'s config: the centre of the region's nearest segment, led by `lead` s of its
 * motion, `below` m beneath it (none where unset).
 */
interface CentreConfig {
  readonly kind: "centre";
  readonly lead: number;
  readonly below?: number
}
export const CENTRE_AIM = deepFreeze<AimPart<CentreConfig>>({
  role: "aim",
  label: "Centre",
  unit: null,
  slots: [],
  defaults: { kind: "centre", lead: 0 },
  keys: { kind: true, lead: true, below: true },
  fields: [
    number<CentreConfig, "lead">("lead", "Prediction", { least: 0, most: 1, step: .005, unit: "s", holds: NOT_NEGATIVE }),
    number<CentreConfig, "below">("below", "Below", { least: 0, most: .3, step: .005, unit: "m", preset: 0, holds: NOT_NEGATIVE }),
  ],
  fits: anyBody,
  faults: () => [],
  make(_spec, config: CentreConfig) {
    if (!NOT_NEGATIVE.test(config.lead)) throw new Error("invalid aim prediction");
    if (config.below !== undefined && !NOT_NEGATIVE.test(config.below)) throw new Error("invalid aim depth");
    const below = config.below ?? 0;
    return aimOn((view, foe, names) => {
      let chosen: Vec3 | null = null;
      let best = Infinity;
      for (const name of names) {
        const segment = foe.segments.get(name);
        if (!segment) continue;
        const seconds = config.lead + Math.max(0, view.time - (foe.time ?? view.time));
        const at: Vec3 = [
          segment.centre.x + segment.velocity.x * seconds,
          segment.centre.y + segment.velocity.y * seconds - below,
          segment.centre.z + segment.velocity.z * seconds,
        ];
        const dx = at[0] - view.balance.centre.x;
        const dy = at[1] - view.balance.centre.y;
        const dz = at[2] - view.balance.centre.z;
        const squared = dx * dx + dy * dy + dz * dz;
        if (squared < best) {
          chosen = at;
          best = squared;
        }
      }
      return chosen ? { at: chosen } : null;
    });
  },
});
declare module "../config.ts" {
  interface AimConfigs { readonly "centre": CentreConfig }
}
