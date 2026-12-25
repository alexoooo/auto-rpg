import { commanderEntry } from "./commander.ts";
import { distance } from "./goals.ts";
import { pursuit } from "./mob.ts";
import type { Attacker } from "./spread.ts";
import type { SensedBody } from "./senses.ts";

/** Each member picks its nearest visible foe regardless of the other members' targets. */
function nearest(attackers: readonly Attacker[]): Map<string, SensedBody> {
  const given = new Map<string, SensedBody>();
  for (const { id, at, seen } of attackers) {
    let best = Infinity;
    for (const foe of seen) {
      const gap = distance(at, foe.at);
      if (gap < best) {
        given.set(id, foe);
        best = gap;
      }
    }
  }
  return given;
}

export const INDEPENDENT = commanderEntry<{ readonly kind: "independent" }>({
  label: "Independent", sides: ["enemies"], defaults: { kind: "independent" }, keys: { kind: true }, faults: () => [],
  create: (level) => pursuit(level, nearest),
});
