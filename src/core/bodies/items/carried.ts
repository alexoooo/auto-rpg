import type { Refused } from "../../refusal.ts";
import { deepFreeze } from "../../state.ts";
import { armed, canHold } from "../human/grip.ts";
import { carriedBy, type BodySpec, type ItemSpec } from "../spec/body.ts";
import { woodenClub } from "./club.ts";
import { buckler } from "./buckler.ts";
import { shortSword } from "./sword.ts";
import { pairedSegment, type Side, SIDES } from "../bilateral.ts";

/** **Every item a hand can hold**, by the name a loadout gives it: a new one is its definition (`ItemSpec`) and a row here. */
const ITEMS = deepFreeze({ club: woodenClub(), buckler: buckler(), sword: shortSword() });

/** An item, by its name among `ITEMS`. */
export type Item = keyof typeof ITEMS;

/** What a hand holds: an item, or nothing. */
export type Carried = "empty" | Item;

/** Everything a hand can hold, nothing first: what the loadouts, the pickers and the labs offer. */
export const CARRIED: readonly Carried[] = Object.freeze(["empty", ...Object.keys(ITEMS) as (keyof typeof ITEMS)[]]);

/** What each hand carries; hand names are independent of a fighter's side in a bout. */
export type Loadout = Readonly<Record<Side, Carried>>;
export const EMPTY_LOADOUT: Loadout = Object.freeze({ left: "empty", right: "empty" });

/** Enumerate hand assignments on demand for tools that need to try combinations. */
export function* allLoadouts(): Generator<Loadout> {
  for (const left of CARRIED) for (const right of CARRIED) yield Object.freeze({ left, right });
}

/** Stable identity for both hands in match conditions, notes and links: `left,right` by `CARRIED`'s names. */
export const loadoutKey = (loadout: Loadout): string => `${loadout.left},${loadout.right}`;

/** The loadout `text` names as `loadoutKey` writes it; undefined where it does not name an item for each hand. */
export function readLoadout(text: string): Loadout | undefined {
  const parts = text.split(",").map((part) => part.trim());
  if (parts.length !== 2 || parts.some((part) => !CARRIED.includes(part as Carried))) return undefined;
  return { left: parts[0] as Carried, right: parts[1] as Carried };
}

/** Refuse unknown hands, missing hands and items the current catalog does not name. */
export function loadoutFaults(loadout: Loadout): readonly string[] {
  if (typeof loadout !== "object" || loadout === null) return ["a loadout names both hands"];
  return [
    ...Object.keys(loadout).filter((key) => key !== "left" && key !== "right").map((key) => `no hand called ${key}`),
    ...SIDES.filter((hand) => !CARRIED.includes(loadout[hand])).map((hand) => `${hand} hand holds no item called ${String(loadout[hand])}`),
  ];
}

/** What `carried` is called where a person reads it: its item's name, or Empty. */
export const carriedName = (carried: Carried): string => carriedItem(carried)?.name ?? "Empty";

/** The item `carried` names; null for an empty hand. */
export const carriedItem = (carried: Carried): ItemSpec | null => carried === "empty" ? null : ITEMS[carried];

/** The segments of `spec` holding an item with a covering face (`ItemSpec.coverNormal`), which a guard wards with. */
export const facedHands = (spec: BodySpec): readonly string[] =>
  (spec.held ?? []).filter(({ item }) => item.coverNormal !== undefined).map(({ segment }) => segment);

/** What `hand` of `spec` holds, by `CARRIED`'s name; null for an item none of them names. */
export function carriedIn(spec: BodySpec, hand: Side): Carried | null {
  const item = carriedBy(spec, pairedSegment("hand", hand))[0]?.item;
  return item ? CARRIED.find((carried) => carriedItem(carried)?.name === item.name) ?? null : "empty";
}

/** Whether the `hand` of `spec` can hold `carried`: any can hold nothing, and only one that closes on a grip (`canHold`) an item. */
const canHoldIn = (spec: BodySpec, hand: Side, carried: Carried): boolean => carried === "empty" || canHold(spec, hand);

/**
 * Each spec armed (`armedWith`), by hand and what it holds: specs are data, so every body armed
 * alike has one spec, and what is derived from a spec is derived once.
 */
const ARMED = new WeakMap<BodySpec, Map<string, BodySpec>>();

/** `spec` with `carried` in its `hand`; a body whose hand cannot hold it is refused (`canHoldIn`). */
export function armedWith(spec: BodySpec, hand: Side, carried: Carried): BodySpec {
  if (!canHoldIn(spec, hand, carried)) throw new Error(`${spec.model}'s ${hand} hand cannot hold ${carried}`);
  let by = ARMED.get(spec);
  if (!by) ARMED.set(spec, by = new Map());
  const key = `${hand} ${carried}`;
  let made = by.get(key);
  if (!made) by.set(key, made = deepFreeze(armedAnew(spec, hand, carried)));
  return made;
}

function armedAnew(spec: BodySpec, hand: Side, carried: Carried): BodySpec {
  const item = carriedItem(carried);
  const kept = (spec.held ?? []).filter(({ segment }) => segment !== `hand.${hand}`);
  const bare = kept.length === (spec.held ?? []).length ? spec : { ...spec, held: kept };
  return item ? armed(bare, hand, item) : bare;
}

/** **`spec` holding `loadout`**: both rigid holdings built from the one named loadout. */
export function withLoadout(spec: BodySpec, loadout: Loadout): BodySpec {
  const faults = loadoutFaults(loadout);
  if (faults.length) throw new Error(faults.join("; "));
  return armedWith(armedWith(spec, "left", loadout.left), "right", loadout.right);
}

/** Fit supplied equipment, returning malformed catalog assignments or unsupported hands before construction. */
export function withLoadoutChecked(spec: BodySpec, loadout: Loadout): BodySpec | Refused {
  const faults = loadoutFaults(loadout);
  if (faults.length) return { refused: faults.join("; ") };
  for (const hand of SIDES) {
    if (!canHoldIn(spec, hand, loadout[hand])) return { refused: `${spec.model}'s ${hand} hand cannot hold ${loadout[hand]}` };
  }
  return withLoadout(spec, loadout);
}
