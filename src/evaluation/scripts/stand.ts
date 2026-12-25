import { scriptEntry, type OrderScript } from "../../game/arena/order-script.ts";
import { direction } from "../../minds/command/goals.ts";
import { nearestFoe } from "./nearest.ts";

/**
 * **Standing**: where it is, facing the nearest foe fighting, firmly (`Orders.firm`), naming none,
 * so its hands are held from blows (`orderAllows`); how it guards is its mind's. With no foe it
 * stands as it faces.
 */
const standing = (): OrderScript => ({
  state: {},
  orders(view) {
    const { foe } = nearestFoe(view);
    return { move: null, face: foe ? direction(view.body.at, foe.at) : null, firm: true };
  },
  status: { phase: "standing", reason: "" },
});

/** **Stand** (`standing`): what the Cover drill orders its subject. */
export const STAND = scriptEntry<{ readonly kind: "stand" }>({
  defaults: { kind: "stand" }, keys: { kind: true }, faults: () => [], create: standing,
});
