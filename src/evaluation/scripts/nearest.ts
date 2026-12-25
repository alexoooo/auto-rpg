import type { SensedBody } from "../../minds/command/senses.ts";
import { distance } from "../../minds/command/goals.ts";
import type { ScriptView } from "../../game/arena/order-script.ts";

/** The nearest body still in the fight to the one a script orders, and how far off it is, m: null and Infinity where there is none. */
export function nearestFoe({ body, others }: ScriptView): { readonly foe: SensedBody | null; readonly apart: number } {
  let foe: SensedBody | null = null;
  let apart = Infinity;
  for (const other of others) {
    if (!other.fighting) continue;
    const d = distance(body.at, other.at);
    if (d < apart) {
      foe = other;
      apart = d;
    }
  }
  return { foe, apart };
}
