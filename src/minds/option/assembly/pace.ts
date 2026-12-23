import type { BodyView } from "../../../control/body.ts";
import type { Senses } from "../../../core/bodies/senses.ts";
import type { SkillReport } from "../../../skills/framework/skills.ts";
import { sameOrders, type Orders } from "../../orders.ts";

/**
 * **How many control steps apart a mind looking `rate` times a second looks** at `hz`: the nearest
 * whole number, at least 1; every step where it names no rate.
 */
export const everyOf = (rate: number | undefined, hz: number): number =>
  rate === undefined ? 1 : Math.max(1, Math.round(hz / rate));

/**
 * When an Option Mind decides again: every `every`th control step on its phase, and at once on
 * the step its body is back from another holder, its orders change, an action of its skills
 * has ended (with `returns`, once its stroke is over and only its return is left), or its chooser's
 * time to decide afresh unasked has come.
 */
export class Pace {
  /**
   * The step it last decided on, the orders it decided on then, the last action ended and the actions in their return
   * then, and whether it has decided at all.
   */
  readonly state = { decided: 0, orders: null as Orders | null, ended: 0, returning: 0, begun: false };
  private readonly every: number;
  private readonly offset: number;
  private readonly orders: (senses: Senses) => Orders | null;
  private readonly returns: boolean;

  /**
   * A pace of every `every`th step, on the steps `phase` of the way through each run of them
   * (`BodyHost.phase`), reading its orders through `orders`.
   */
  constructor(every: number, phase: number, orders: (senses: Senses) => Orders | null, returns = false) {
    if (!Number.isInteger(every) || every < 1 || !(phase >= 0 && phase < 1)) {
      throw new Error(`a mind decides every whole number of steps on a phase in [0, 1), not every ${every} on ${phase}`);
    }
    this.every = every;
    this.offset = Math.floor(phase * every);
    this.orders = orders;
    this.returns = returns;
  }

  /**
   * The seconds since its last decision where one is due this step, else null. The first is `dt`.
   * `report` is its skills'; `next`, when its chooser next decides afresh unasked, s (`Chooser.next`).
   * A mind that decides every step asks for no orders here.
   */
  since(view: BodyView, dt: number, { actions, ledger }: Pick<SkillReport, "actions" | "ledger">, next: number): number | null {
    if (this.every === 1) return dt;
    const state = this.state;
    const step = Math.round(view.time / dt);
    const every = this.every;
    const orders = this.orders(view.senses);
    const ended = ledger.length ? ledger[ledger.length - 1]!.sequence : 0;
    const returning = this.returns ? actions.reduce((n, one) => n + (one.phase === "release" ? 1 : 0), 0) : 0;
    if (state.begun && !view.resumed && ((step - this.offset) % every + every) % every !== 0
      && view.time < next && ended === state.ended && returning <= state.returning && sameOrders(orders, state.orders)) return null;
    const since = state.begun ? (step - state.decided) * dt : dt;
    state.decided = step;
    // The orders are copied: their provider may hand the same object again with other words in it.
    state.orders = orders === null ? null : structuredClone(orders);
    state.ended = ended;
    state.returning = returning;
    state.begun = true;
    return since;
  }
}
