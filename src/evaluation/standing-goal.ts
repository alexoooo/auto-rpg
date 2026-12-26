import type { BalanceGoal } from "../control/balance/goal.ts";

/**
 * The balance goal the motor of a body with `memory` (`PhysicalBody.state`) was last given
 * (`MotorState.standing`, kept under its mind's command layers), null where it has none: a Mind with
 * no command layers, or a motor that carries no balance.
 */
export function standingOf(memory: { readonly mind: object }): BalanceGoal | null {
  const layers = (memory.mind as { readonly layers?: { readonly motor?: { readonly standing?: BalanceGoal | null } } }).layers;
  return layers?.motor?.standing ?? null;
}
