import characters from "../../../assets/characters/characters.json" with { type: "json" };
import { deepFreeze } from "../../core/state.ts";

/** Where a garment is worn, from the head down, and what a page calls each place. A body has at most one garment in each. */
export const SLOTS = Object.freeze({
  hair: "Hair", head: "Head", face: "Face", shirt: "Shirt", coat: "Coat", chest: "Chest", shoulder: "Shoulder",
  wrists: "Wrists", belt: "Belt", legs: "Legs", feet: "Feet", design: "Design",
});
export type Slot = keyof typeof SLOTS;
/** What a body always has on where its art has any: the art holds no skin under them. */
const ALWAYS = ["shirt", "legs", "design"] as const satisfies readonly Slot[];

/** What a garment can hide, so that nothing shows through it: a part of the body's own art, or the hair it has on. */
const REGIONS = ["hair", "forearm", "feet"] as const;
type Region = (typeof REGIONS)[number];

/** What a garment is heard as: a boot on the ground, or armour that rattles as the body in it touches anything. */
const SOUNDS = ["boot", "armour"] as const;
type GarmentSound = (typeof SOUNDS)[number];

/**
 * **A garment**: a group of meshes on a body's own skeleton, in every art it `fits`, each mesh named
 * `<garment>__<part>`; a robot's is the design it is built to (`DESIGNS`, `src/app/browser/render/robot-skin.ts`).
 * It is seen and heard, and weighs nothing.
 */
interface Garment {
  readonly label: string;
  readonly fits: readonly string[];
  readonly slot: Slot;
  /** The regions hidden under it. */
  readonly covers: readonly Region[];
  readonly sounds: GarmentSound | null;
  /** The garment whose meshes it is drawn with: its own, or another's that it is a dyed copy of. */
  readonly cut: string;
  /** What its colours are multiplied by, as a page writes a colour; null for its own. */
  readonly tint: string | null;
}

/** A garment as its entry gives it. */
interface CutEntry {
  readonly label: string;
  readonly fits: readonly string[];
  readonly slot: string;
  readonly covers?: readonly string[];
  readonly sounds?: string;
  readonly tint?: string;
}
/** A garment that is another, `cut`, in another colour. */
interface DyedEntry {
  readonly label: string;
  readonly cut: string;
  readonly tint: string;
}

/** The one of `known` that `name` is; `what` says where it was read. */
function oneOf<T extends string>(known: readonly T[], name: string, what: string): T {
  const found = known.find((one) => one === name);
  if (!found) throw new Error(`assets/characters/characters.json: ${what} ${name} is none of ${known.join(", ")}`);
  return found;
}

const FILE: Readonly<Record<string, CutEntry | DyedEntry>> = characters.garments;

/** The garment `name`, whose entry is `entry`. */
function garmentOf(name: string, entry: CutEntry | DyedEntry): Garment {
  const cut = "cut" in entry ? entry.cut : name;
  const made = FILE[cut];
  if (!made || "cut" in made) throw new Error(`assets/characters/characters.json: garment ${name}: ${cut} has no meshes of its own`);
  return {
    label: entry.label,
    fits: made.fits,
    slot: oneOf(Object.keys(SLOTS) as Slot[], made.slot, `garment ${cut}'s slot`),
    covers: (made.covers ?? []).map((region) => oneOf(REGIONS, region, `garment ${cut}'s cover`)),
    sounds: made.sounds === undefined ? null : oneOf(SOUNDS, made.sounds, `garment ${cut}'s sound`),
    cut,
    tint: entry.tint ?? null,
  };
}

/** **Every garment**, by its name in `assets/characters/characters.json` (`garments`). To add one: its entry there, and its meshes. */
const GARMENTS: Readonly<Record<string, Garment>> = deepFreeze(Object.fromEntries(
  Object.entries(FILE).map(([name, entry]) => [name, garmentOf(name, entry)])));

/** What a body has on: its garments' names. */
export type Clothing = readonly string[];

/** What a body that wears no clothes has on. */
export const BARE: Clothing = Object.freeze([]);

/** What a kind of character wears: a garment every one of them has on, or a list that each takes one of, null for none of them. */
export type Wardrobe = readonly (string | readonly (string | null)[])[];

/**
 * Every outfit of `wardrobe`, as many as there are before they repeat: a body's number, counted round them, is its place in
 * each of the lists.
 */
export function outfits(wardrobe: Wardrobe): readonly Clothing[] {
  const lists = wardrobe.filter((entry) => typeof entry !== "string");
  let count = 1;
  while (lists.some(({ length }) => count % length !== 0)) count += 1;
  return Array.from({ length: count }, (_, number) =>
    wardrobe.flatMap((entry) => typeof entry === "string" ? entry : entry[number % entry.length] ?? []));
}

/** Why a body drawn in `art` cannot wear `names`, or null if it can. */
export function clothingFault(art: string, names: Clothing): string | null {
  const strange = names.find((name) => !GARMENTS[name]?.fits.includes(art));
  if (strange !== undefined) return `no garment ${strange} fits ${art}`;
  const slots = names.map((name) => GARMENTS[name]!.slot);
  const twice = slots.find((slot, i) => slots.indexOf(slot) !== i);
  if (twice) return `two garments on one ${twice}`;
  const missing = ALWAYS.find((slot) => !slots.includes(slot) && garmentsFor(art, slot).length > 0);
  return missing ? `nothing on its ${missing}` : null;
}

/** What a body drawn in `art` can have in `slot`, null for nothing there, which on a head is the stubble of its skin. */
export function garmentsFor(art: string, slot: Slot): readonly { readonly value: string | null; readonly name: string }[] {
  const fitting = Object.entries(GARMENTS).filter(([, garment]) => garment.slot === slot && garment.fits.includes(art))
    .map(([value, { label }]) => ({ value, name: label }));
  if (fitting.length === 0 || (ALWAYS as readonly Slot[]).includes(slot)) return fitting;
  return [{ value: null, name: slot === "hair" ? "Shaved" : "None" }, ...fitting];
}

/** The places a body drawn in `art` has garments for. */
export const slotsFor = (art: string): readonly Slot[] =>
  (Object.keys(SLOTS) as Slot[]).filter((slot) => garmentsFor(art, slot).length > 0);

/** What `wears` has in `slot`. */
export const wornIn = (wears: Clothing, slot: Slot): string | null => wears.find((name) => GARMENTS[name]!.slot === slot) ?? null;

/** `wears` with `garment` in `slot`, or nothing there. */
export const wearing = (wears: Clothing, slot: Slot, garment: string | null): Clothing =>
  [...wears.filter((name) => GARMENTS[name]!.slot !== slot), ...garment === null ? [] : [garment]];

/** Whether anything in `wears` is heard as `sound`. */
export const heardAs = (wears: Clothing, sound: GarmentSound): boolean => wears.some((name) => GARMENTS[name]!.sounds === sound);

/** Whether anything in `wears` hides `region`. */
export const covered = (wears: Clothing, region: Region): boolean => wears.some((name) => GARMENTS[name]!.covers.includes(region));

/**
 * Whether a body in `wears` shows its art's meshes of `group`, the first part of their names: `base`, which is always
 * shown, a region while nothing covers it, or a garment it has on, hair only while nothing covers it. A group that is none of
 * these is not a body's.
 */
export function showsGroup(wears: Clothing, group: string): boolean {
  if (group === "base") return true;
  const worn = wears.find((name) => GARMENTS[name]!.cut === group);
  if (worn !== undefined) return GARMENTS[worn]!.slot !== "hair" || !covered(wears, "hair");
  const region = REGIONS.find((one) => one === group);
  return region !== undefined && !covered(wears, region);
}

/** What the colours of the meshes of `group` are multiplied by on a body in `wears`; null for as they are. */
export const tintOf = (wears: Clothing, group: string): string | null =>
  wears.map((name) => GARMENTS[name]!).find(({ cut }) => cut === group)?.tint ?? null;
