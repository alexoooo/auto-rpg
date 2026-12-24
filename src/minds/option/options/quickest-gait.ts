import type { GaitLimits } from "../../../skills/framework/locomotion-part.ts";
import type { GaitName } from "../../../skills/framework/skill.ts";
import type { SkillsLegs } from "../../../skills/framework/skills.ts";
import type { WalkEnvelope } from "../../../control/balance/walk-envelope.ts";
import { ARRIVED } from "../../../skills/framework/movement.ts";
import { handSet } from "../../../core/hand-set.ts";
import { legSeconds } from "../../../skills/locomotion/shared/travel.ts";

/** The lengths of way the gaits are timed over (`quickestGait`). */
const LENGTHS = handSet({
  name: "LENGTHS", sort: "own",
  says: "The lengths of way a walk's gaits are timed over: `count` of them, `step` m apart, as a way is timed; a longer way goes by"
    + " the last.",
  value: { step: .25, count: 40 },
});

/** How long a straight way of `length` m takes from a stand by a gait of `limits`, s, by the speed rule (`legSeconds`). */
const straight = (limits: GaitLimits, length: number): number => legSeconds(limits, {
  from: { x: 0, z: 0 }, way: [{ x: 0, z: length }], frame: () => [1, 0], on: 0, ceiling: Infinity, near: ARRIVED,
})[0]!;

/**
 * **The quickest of `gaits` for a way `length` m long** by the legs asked of: what a walk is priced
 * by and goes by, so a way goes by one gait and a gait added adds no walk to weigh. Each length's
 * quickest is found once, for a straight way ahead from a stand, the first of `gaits` where two are
 * level, and found again where the legs' envelope of a gait has changed. One gait is itself, untimed.
 */
export function quickestGait<G extends { readonly name: GaitName }>(gaits: readonly [G, ...G[]]): (legs: SkillsLegs, length: number) => G {
  const [first] = gaits;
  if (gaits.length === 1) return () => first;
  let table: readonly G[] = [];
  let envelopes: readonly (WalkEnvelope | null | undefined)[] = [];
  return (legs, length) => {
    if (!table.length || gaits.some((gait, i) => legs.limitsOf(gait.name)?.envelope !== envelopes[i])) {
      const limits = gaits.map((gait) => legs.limitsOf(gait.name));
      envelopes = limits.map((one) => one?.envelope);
      table = Array.from({ length: LENGTHS.count }, (_, k) => {
        let best = first;
        let least = Infinity;
        gaits.forEach((gait, i) => {
          const one = limits[i];
          const seconds = one ? straight(one, (k + 1) * LENGTHS.step) : Infinity;
          if (seconds < least) {
            best = gait;
            least = seconds;
          }
        });
        return best;
      });
    }
    return table[Math.min(LENGTHS.count, Math.max(1, Math.ceil(length / LENGTHS.step))) - 1]!;
  };
}
