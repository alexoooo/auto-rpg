import type { Situation } from "../contract/situation.ts";
import type { Tally } from "../contract/objective.ts";
import { exp, log } from "../../../core/math/real.ts";
import { ARRIVED } from "../../../skills/framework/movement.ts";
import type { Leaves, Terms } from "../contract/terms.ts";
import type { Pair, Reach } from "./space.ts";

/**
 * **What an Option run again from a leaf reads of a search** (`SearchSpace`): its horizon, how it
 * weighs life by when it comes, its models, the states it makes, its price and its leaves.
 */
export interface Rerun {
  readonly horizon: number;
  /** Whether a way a try leaves the body is priced where it lands (`Searched.lands`), not held there to the horizon. */
  readonly lands: boolean;
  /** Whether a try can be run again wherever its end leaves it on offer (`Searched.whileOffered`), not only where it began. */
  readonly whileOffered: boolean;
  weight(side: "dealt" | "taken", from: number, span: number): number;
  modelAt(pair: Pair, at: Situation): Terms | null;
  child(at: Situation, leaves: Leaves, seconds: number): Situation;
  price(tally: Tally, end: Situation): number;
  leaf(at: Situation, reach: Reach, from: Tally): number;
}

/**
 * **`pair` run again and again from `at` to the horizon**, where a try of it leaves
 * the body where it began, or, where the search says so (`Rerun.whileOffered`), where its own model
 * still offers it (its staying outcome, by the chance it stays): the life each try
 * deals and takes, the tries as many as fit in the time left, and the orders it carries out once
 * (`Terms.orders`: an order carried out is carried out, and a try that leaves the state as it found
 * it carries out nothing more of it); each the chance of leaving compounding, the body leaving after
 * as many tries as it is expected to, then held where it went (`leaf`, an open Option), or, where
 * the search says so (`Rerun.lands`), priced there as it lands (`price`). -Infinity
 * where no outcome stays, or a try takes no time.
 */
export function again(search: Rerun, pair: Pair, at: Situation, from: Tally): number {
  const { dealt, taken, orders, seconds } = from;
  const horizon = search.horizon;
  const terms = search.modelAt(pair, at)!;
  const duration = terms.duration;
  if (!(duration > 0) || seconds >= horizon) return -Infinity;
  const stays = (end: Situation): boolean => end.posture === at.posture
    && (search.whileOffered ? search.modelAt(pair, end) !== null : Math.abs(end.range - at.range) <= ARRIVED);
  let stay = 0;
  let there: Situation | null = null;
  for (let i = 0; i < terms.outcomes.length; i++) {
    const end = search.child(at, terms.outcomes[i]!.leaves, duration);
    if (stays(end)) {
      stay += terms.outcomes[i]!.chance;
      there = end;
    }
  }
  if (!there) return -Infinity;
  // Of `full` whole tries, the chance all stay (`through`), and the tries the body is expected to run where one leaves (`run`).
  const tries = (horizon - seconds) / duration;
  const full = Math.floor(tries);
  const through = full === 0 ? 1 : stay === 0 ? 0 : exp(full * log(stay));
  const left = 1 - through;
  const o = orders + Math.min(1, tries) * terms.orders;
  const whole = search.weight("taken", seconds, horizon - seconds);
  const wholeDealt = search.weight("dealt", seconds, horizon - seconds);
  const stayed: Tally = {
    dealt: dealt + wholeDealt * tries * terms.dealt, taken: taken + whole * tries * terms.taken, orders: o, seconds: horizon,
  };
  let worth = through * search.price(stayed, there);
  if (left > 0) {
    const run = (1 - (full + 1) * through + full * through * stay) / ((1 - stay) * left);
    const part = search.weight("taken", seconds, run * duration);
    const ran: Tally = {
      dealt: dealt + search.weight("dealt", seconds, run * duration) * run * terms.dealt, taken: taken + part * run * terms.taken,
      orders: o, seconds: seconds + run * duration,
    };
    for (let i = 0; i < terms.outcomes.length; i++) {
      const outcome = terms.outcomes[i]!;
      const end = search.child(at, outcome.leaves, duration);
      if (stays(end)) continue;
      worth += left * outcome.chance / (1 - stay) * (search.lands ? search.price(ran, end) : search.leaf(end, "held", ran));
    }
  }
  return worth;
}
