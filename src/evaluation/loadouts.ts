import type { Loadout } from "../core/bodies/items/held.ts";

/**
 * **The loadouts minds are rated on**: bare hands, the club, the club and
 * buckler, the sword, the sword and buckler, each item in the hand it is made for. The unseen
 * evaluation measures how a mind plays with the remaining combinations.
 */
export const REPRESENTATIVE: readonly Loadout[] = Object.freeze(([["empty", "empty"], ["empty", "club"], ["buckler", "club"], ["empty", "sword"], ["buckler", "sword"]] as const)
  .map(([left, right]) => Object.freeze({ left, right })));
