import type { Refused } from "../../refusal.ts";
import { deepFreeze } from "../../state.ts";
import { armed, canHold } from "../human/grip.ts";
import { heldBy, type BodySpec, type ItemSpec } from "../spec/body.ts";
import { woodenClub } from "./club.ts";
import { buckler } from "./buckler.ts";
import { shortSword } from "./sword.ts";
import { pairedSegment, type Side, SIDES } from "../bilateral.ts";

/** Every one-handed item the shared loadout catalog offers, and an empty hand. */
export const HELD = ["empty", "club", "buckler", "sword"] as const;
export type Held = (typeof HELD)[number];

/** What each hand carries; hand names are independent of a fighter's side in a bout. */
export type Loadout = Readonly<Record<Side, Held>>;
export const EMPTY_LOADOUT: Loadout = Object.freeze({ left: "empty", right: "empty" });

/** Enumerate hand assignments on demand for tools that need to try combinations. */
export function* allLoadouts(): Generator<Loadout> {
  for (const left of HELD) for (const right of HELD) yield Object.freeze({ left, right });
}

/** Stable identity for both hands in match conditions, notes and links: `left,right` by `HELD`'s names. */
export const loadoutKey = (loadout: Loadout): string => `${loadout.left},${loadout.right}`;

/** The loadout `text` names as `loadoutKey` writes it; undefined where it does not name an item for each hand. */
export function readLoadout(text: string): Loadout | undefined {
  const parts = text.split(",").map((part) => part.trim());
  if (parts.length !== 2 || parts.some((part) => !HELD.includes(part as Held))) return undefined;
  return { left: parts[0] as Held, right: parts[1] as Held };
}

/** Refuse unknown hands, missing hands and items the current catalog does not name. */
export function loadoutFaults(loadout: Loadout): readonly string[] {
  if (typeof loadout !== "object" || loadout === null) return ["a loadout names both hands"];
  return [
    ...Object.keys(loadout).filter((key) => key !== "left" && key !== "right").map((key) => `no hand called ${key}`),
    ...SIDES.filter((hand) => !HELD.includes(loadout[hand])).map((hand) => `${hand} hand holds no item called ${String(loadout[hand])}`),
  ];
}

/** What `held` is called where a person reads it: its item's name, or Empty. */
export const heldName = (held: Held): string => heldItem(held)?.name ?? "Empty";

/** The item `held` names; null for an empty hand. */
export function heldItem(held: Held): ItemSpec | null {
  switch (held) {
    case "empty": return null;
    case "club": return woodenClub();
    case "buckler": return buckler();
    case "sword": return shortSword();
    default: {
      const never: never = held;
      throw new Error(`a hand holds nothing called ${String(never)}`);
    }
  }
}

/** The segments of `spec` holding an item with a covering face (`ItemSpec.coverNormal`), which a guard wards with. */
export const facedHands = (spec: BodySpec): readonly string[] =>
  (spec.held ?? []).filter(({ item }) => item.coverNormal !== undefined).map(({ segment }) => segment);

/** What `hand` of `spec` holds, by `HELD`'s name; null for an item none of them names. */
export function heldIn(spec: BodySpec, hand: Side): Held | null {
  const item = heldBy(spec, pairedSegment("hand", hand))[0]?.item;
  return item ? HELD.find((held) => heldItem(held)?.name === item.name) ?? null : "empty";
}

/** Whether the `hand` of `spec` can hold `held`: anything can hold nothing, and only a hand that closes on a haft (`canHold`) a club. */
const canHoldIn = (spec: BodySpec, hand: Side, held: Held): boolean => held === "empty" || canHold(spec, hand);

/**
 * Each spec armed (`armedWith`), by hand and what it holds: specs are data, so every body armed
 * alike has one spec, and what is derived from a spec is derived once.
 */
const ARMED = new WeakMap<BodySpec, Map<string, BodySpec>>();

/** `spec` with `held` in its `hand`; a body whose hand cannot hold it is refused (`canHoldIn`). */
export function armedWith(spec: BodySpec, hand: Side, held: Held): BodySpec {
  if (!canHoldIn(spec, hand, held)) throw new Error(`${spec.model}'s ${hand} hand cannot hold ${held}`);
  let by = ARMED.get(spec);
  if (!by) ARMED.set(spec, by = new Map());
  const key = `${hand} ${held}`;
  let made = by.get(key);
  if (!made) by.set(key, made = deepFreeze(armedAnew(spec, hand, held)));
  return made;
}

function armedAnew(spec: BodySpec, hand: Side, held: Held): BodySpec {
  const item = heldItem(held);
  const kept = (spec.held ?? []).filter(({ segment }) => segment !== `hand.${hand}`);
  const bare = kept.length === (spec.held ?? []).length ? spec : { ...spec, held: kept };
  return item ? armed(bare, hand, item) : bare;
}

/** Build both rigid holdings from the same named loadout used by recipes and selectors. */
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
