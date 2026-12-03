import type { Loadout } from "../core/bodies/items/held.ts";

/**
 * **The loadouts minds are rated on**: bare hands, the club, the club and
 * buckler, the sword, the sword and buckler, each item in the hand it is made for. The unseen
 * evaluation measures how a mind plays with a separate panel of equipment.
 */
export const REPRESENTATIVE: readonly Loadout[] = Object.freeze(([["empty", "empty"], ["empty", "club"], ["buckler", "club"], ["empty", "sword"], ["buckler", "sword"]] as const)
  .map(([left, right]) => Object.freeze({ left, right })));

/** The unseen benchmark's fixed panel, in condition order. A pairing promoted to the tournament leaves the report. */
export const UNSEEN_LOADOUTS: readonly Loadout[] = Object.freeze(([
  ["empty", "buckler"],
  ["club", "empty"], ["club", "club"], ["club", "buckler"], ["club", "sword"],
  ["buckler", "empty"], ["buckler", "buckler"],
  ["sword", "empty"], ["sword", "club"], ["sword", "buckler"], ["sword", "sword"],
] as const).map(([left, right]) => Object.freeze({ left, right })));
