import characters from "../../../assets/characters/characters.json" with { type: "json" };
import { deepFreeze } from "../../core/state.ts";

/** Where a garment is worn, from the head down, and what a page calls each place. A body has at most one garment in each. */
export const SLOTS = Object.freeze({
  head: "Head", face: "Face", shirt: "Shirt", coat: "Coat", chest: "Chest", wrists: "Wrists", belt: "Belt", legs: "Legs", feet: "Feet",
});
export type Slot = keyof typeof SLOTS;
/** What a dressed body always has on: the art holds no skin under them. */
const ALWAYS = ["shirt", "legs"] as const satisfies readonly Slot[];

/** The parts of a body's own art that a garment can hide, so that nothing shows through it. */
const REGIONS = ["hair", "forearm", "feet"] as const;
type Region = (typeof REGIONS)[number];

/** What a garment is heard as: a boot on the ground, or armour that rattles as the body in it touches anything. */
const SOUNDS = ["boot", "armour"] as const;
type GarmentSound = (typeof SOUNDS)[number];

/**
 * **A garment**: a group of meshes on a body's own skeleton, in the art of every body it `fits`, each mesh named
 * `<garment>__<part>`. It is seen and heard, and weighs nothing.
 */
interface Garment {
  readonly label: string;
  readonly fits: readonly string[];
  readonly slot: Slot;
  /** The regions hidden under it. */
  readonly covers: readonly Region[];
  readonly sounds: GarmentSound | null;
}

/** A garment as its entry gives it. */
interface GarmentEntry {
  readonly label: string;
  readonly fits: readonly string[];
  readonly slot: string;
  readonly covers?: readonly string[];
  readonly sounds?: string;
}

/** The one of `known` that `name` is; `what` says where it was read. */
function oneOf<T extends string>(known: readonly T[], name: string, what: string): T {
  const found = known.find((one) => one === name);
  if (!found) throw new Error(`assets/characters/characters.json: ${what} ${name} is none of ${known.join(", ")}`);
  return found;
}

const FILE: Readonly<Record<string, GarmentEntry>> = characters.garments;

/** **Every garment**, by its name in `assets/characters/characters.json` (`garments`). To add one: its entry there, and its meshes. */
const GARMENTS: Readonly<Record<string, Garment>> = deepFreeze(Object.fromEntries(Object.entries(FILE).map(([name, entry]) => [name, {
  label: entry.label,
  fits: entry.fits,
  slot: oneOf(Object.keys(SLOTS) as Slot[], entry.slot, `garment ${name}'s slot`),
  covers: (entry.covers ?? []).map((region) => oneOf(REGIONS, region, `garment ${name}'s cover`)),
  sounds: entry.sounds === undefined ? null : oneOf(SOUNDS, entry.sounds, `garment ${name}'s sound`),
}])));

/** What a body has on: its garments' names. */
export type Clothing = readonly string[];

/** What a body that wears no clothes has on. */
export const BARE: Clothing = Object.freeze([]);

/** Why a body drawn in `art` cannot wear `names`, or null if it can. */
export function clothingFault(art: string, names: Clothing): string | null {
  const strange = names.find((name) => !GARMENTS[name]?.fits.includes(art));
  if (strange !== undefined) return `no garment ${strange} fits ${art}`;
  const slots = names.map((name) => GARMENTS[name]!.slot);
  const twice = slots.find((slot, i) => slots.indexOf(slot) !== i);
  if (twice) return `two garments on one ${twice}`;
  const missing = ALWAYS.find((slot) => !slots.includes(slot));
  return missing ? `nothing on its ${missing}` : null;
}

/** What a body drawn in `art` can have in `slot`, null for nothing there. */
export function garmentsFor(art: string, slot: Slot): readonly { readonly value: string | null; readonly name: string }[] {
  const fitting = Object.entries(GARMENTS).filter(([, garment]) => garment.slot === slot && garment.fits.includes(art))
    .map(([value, { label }]) => ({ value, name: label }));
  return fitting.length === 0 || (ALWAYS as readonly Slot[]).includes(slot) ? fitting : [{ value: null, name: "None" }, ...fitting];
}

/** What `wears` has in `slot`. */
export const wornIn = (wears: Clothing, slot: Slot): string | null => wears.find((name) => GARMENTS[name]!.slot === slot) ?? null;

/** `wears` with `garment` in `slot`, or nothing there. */
export const wearing = (wears: Clothing, slot: Slot, garment: string | null): Clothing =>
  [...wears.filter((name) => GARMENTS[name]!.slot !== slot), ...garment === null ? [] : [garment]];

/** Whether anything in `wears` is heard as `sound`. */
export const heardAs = (wears: Clothing, sound: GarmentSound): boolean => wears.some((name) => GARMENTS[name]!.sounds === sound);

/**
 * Whether a body in `wears` shows its art's meshes of `group`, the first part of their names: `base`, which is always
 * shown, a region while nothing covers it, or a garment it has on. A group that is none of these is not a body's.
 */
export function showsGroup(wears: Clothing, group: string): boolean {
  if (group === "base" || wears.includes(group)) return true;
  const region = REGIONS.find((one) => one === group);
  return region !== undefined && !wears.some((name) => GARMENTS[name]!.covers.includes(region));
}
