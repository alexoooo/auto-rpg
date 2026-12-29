import { sameResource, LEG_RESOURCE, LEGS } from "../../../skills/framework/action.ts";
import { NO_COVER } from "../../../skills/framework/intent.ts";
import { orderedIntent } from "../../ordered.ts";
import { legsReadiness } from "../../../skills/locomotion/shared/locomotion.ts";
import { asking, blocked, HERE, PLAIN_OPTION, READY, standing } from "./readiness.ts";
import type { Option } from "../contract/option.ts";
import type { Situation } from "../contract/situation.ts";
import { threatened } from "../situation/reach-memory.ts";
import { NO_BLOW, PRESSED, UNMOVED } from "./outcomes.ts";
import type { TermSources } from "../contract/terms.ts";
import { given, notPriced } from "../../../skills/framework/profile/source.ts";
import type { Walker } from "../contract/context.ts";
import type { GaitName } from "../../../skills/framework/skill.ts";
import { handSet } from "../../../core/hand-set.ts";

/** How far ahead following orders is priced, s. */
const AHEAD = handSet({
  name: "AHEAD", sort: "own",
  says: "How long following orders is priced for, s: an Option held open is priced over a span, and this is its span.",
  value: 1,
});

/** How a body follows its orders: ordered to stand, a walk `stops` at once, or absent, as its balance slows it. */
export interface OrdersConfig {
  readonly kind: "orders";
  readonly stops?: "once";
}

/** Whether `now`'s orders are to move, stand or face: an explicit movement, stop or facing. */
const ordered = (now: Situation): boolean => now.orders !== null && (now.orders.move !== undefined || (now.orders.face ?? null) !== null);

/**
 * The action `now`'s orders ask of the body on itself: that of the skill they name (`Orders.skill`)
 * where its body has it and it aims at nothing (`KitEntry.regions` none, a back step); null where
 * they name none.
 */
const actOrdered = (now: Situation) => {
  const skill = now.orders?.skill;
  return skill === undefined ? null : now.sight.actions.kit.find((entry) => entry.kind === skill && entry.regions.length === 0) ?? null;
};

/** Whether `now`'s orders are to stand and fight: they name whom and walk nowhere, so the strikes, which stand, carry them out. */
const fights = (now: Situation): boolean => now.orders?.foes !== undefined && (now.orders.move ?? null) === null;

/**
 * Where each answer of its price comes from (`Terms.from`). It is priced over a set time ahead
 * (`AHEAD`) and throws no blow, and what it takes is the focus's pressure. Where its orders take
 * the body is not priced: its model leaves the body where it stands.
 */
const ORDERED: TermSources = Object.freeze({
  duration: given("it is priced over a set time ahead"), dealt: NO_BLOW, taken: PRESSED,
  leaves: notPriced("where its orders take the body"),
});

/**
 * **Follow orders**: walk or stop and face as ordered (`orderedIntent`), and carry out the action
 * they ask of the body on itself (`actOrdered`), on its first limb, for as long as they ask it; it
 * asks no blow, so an ordered foe is struck by the strike options (`strike`, which keep to the orders'
 * region, skill and limb, `orderedTarget`, `orderAllows`). It goes by the gait the orders name,
 * else by the one of `gaits`, the legs' gaits, that carries them out fastest now
 * (`Walker.obeying`, the first of equals), else, with none, by the legs' own. On offer while the
 * legs can carry the body (`legsReadiness`) and it has an explicit movement, stop or facing order.
 * It claims the legs, as every walk does, so a blow that leaves the legs is thrown beside it, and
 * holds the legs and what its walk holds; it yields, but to firm orders to move or stand that name
 * no foe (`Orders.firm`), which it keeps: a foe's are its strikes' to carry out. Its model:
 * carrying out the orders for `AHEAD` s, a walk, a stand or a facing, is worth the metres its gait
 * goes as ordered as long; none where they are to stand and fight a foe (`fights`); through the
 * blow coming and the focus's reach where it stands in it; where the orders take it is theirs, so
 * it is priced as leaving the body where it is. On offer at a state where the body stands
 * (`standing`) with such orders. Where it `stops` at once, orders to stand halt the walk under way (`Intent.halt`).
 */
export function followOrders(gaits: readonly GaitName[], walk: Pick<Walker, "obeying" | "kept">, stops: OrdersConfig["stops"]): Option {
  const UNORDERED = blocked("no orders to move, stand or face");
  /** The instance of the action its orders ask (`actOrdered`), while they ask it. */
  const state = { id: null as number | null };
  /** The gait it goes by at `now`, and how fast that carries out the orders, m/s. */
  const by = (now: Situation): { readonly gait: GaitName | null; readonly speed: number } => {
    const named = now.orders?.gait;
    if (named !== undefined || gaits.length === 0) return { gait: named ?? null, speed: walk.obeying(now, named ?? null) };
    let best: { gait: GaitName | null; speed: number } = { gait: null, speed: -Infinity };
    for (const gait of gaits) {
      const speed = walk.obeying(now, gait);
      if (speed > best.speed) best = { gait, speed };
    }
    return best;
  };
  return {
    ...PLAIN_OPTION, name: () => "follow orders", kind: "orders", state,
    entry: (now) => {
      const legs = legsReadiness(now.sight.view);
      return { readiness: legs.kind !== "ready" ? legs : ordered(now) ? READY : UNORDERED, claims: LEGS };
    },
    // Firm orders to move or stand keep the legs: nothing of its own takes them over.
    status: (now) => now.orders?.firm && now.orders.move !== undefined && now.orders.foes === undefined ? "committed" : "yields",
    begin() { state.id = null; },
    end() { state.id = null; },
    model: (at) => standing(at) && ordered(at) ? {
      duration: AHEAD,
      dealt: 0,
      taken: at.predictions.danger.life + threatened(at, AHEAD),
      orders: fights(at) ? 0 : by(at).speed * AHEAD,
      outcomes: UNMOVED,
      from: ORDERED,
    } : null,
    step(now) {
      const { guard: _, ...ordered } = orderedIntent(now.sight, now.orders!, NO_COVER);
      // The body an ordered way goes round (`MovementRequest`'s `by`) is not kept off as a fallen one.
      const move = now.orders?.move;
      const round = move?.kind === "place" ? move.by ?? null : null;
      const act = actOrdered(now);
      state.id = act ? state.id ?? now.sight.instance() : null;
      const actions = act && state.id !== null ? [{ id: state.id, action: act.action, effector: act.limbs[0]!, target: HERE }] : [];
      const kept = walk.kept(now, { ...ordered, actions }, round);
      const gait = by(now).gait;
      const halts = stops === "once" && move === null && !fights(now);
      const asked = { ...kept, ...(gait === null ? {} : { gait }), ...(halts ? { halt: true as const } : {}) };
      return { asked, holds: [...LEGS, ...asking(now, asked).filter((resource) => !sameResource(resource, LEG_RESOURCE))] };
    },
  };
}
