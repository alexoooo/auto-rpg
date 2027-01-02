import characters from "../../../assets/characters/characters.json" with { type: "json" };
import { characterNamed, CHARACTERS, modelCharacter, type BodyModel } from "../../core/bodies/models.ts";
import { deepFreeze } from "../../core/state.ts";
import { BARE, clothingFault, covered, garmentsFor, outfits, SLOTS, wearing, type Clothing, type Slot } from "./garments.ts";

/** Every art, by the name a body's or a character's entry gives: each has its dresser (`src/app/browser/render/dress.ts`). */
const ART_NAMES = ["man", "woman", "skeleton", "reptile", "rat", "robot"] as const;
export type ArtName = (typeof ART_NAMES)[number];

/**
 * How a body is shown: its art; the colour its shapes are drawn in where no skin covers them; and the clothes it
 * wears unless an address says otherwise, absent for a body with none. What a page calls it is its character's (`modelLabel`).
 */
interface BodyLook {
  readonly art: ArtName;
  readonly tint: string;
  readonly wears?: Clothing;
}

/** The looks as the entries give them, before `admitted` finds their art among those there are. */
const FILE: Readonly<Record<string, Omit<BodyLook, "art"> & { readonly art: string }>> = characters.bodies;

/** `wears`, which `who`, drawn in `art`, can wear. */
function fitted(who: string, art: ArtName, wears: Clothing): Clothing {
  const fault = clothingFault(art, wears);
  if (fault) throw new Error(`assets/characters/characters.json: ${who}: ${fault}`);
  return wears;
}

/** The art called `asked`, which `who` is drawn in. */
function artCalled(who: string, asked: string): ArtName {
  const art = ART_NAMES.find((name) => name === asked);
  if (!art) throw new Error(`assets/characters/characters.json: ${who}: no art called ${asked}`);
  return art;
}

function admitted(model: string, look: (typeof FILE)[string]): BodyLook {
  const art = artCalled(`body ${model}`, look.art);
  return { art, tint: look.tint, ...look.wears ? { wears: fitted(`body ${model}`, art, look.wears) } : {} };
}

/** **How each body is shown** (`BodyLook`), from its entry (`BODY_MODELS`). */
export const LOOKS = deepFreeze(Object.fromEntries(Object.entries(FILE).map(([model, look]) =>
  [model, admitted(model, look)]))) as Readonly<Record<BodyModel, BodyLook>>;

/** The art of each character that is not drawn in its body's. */
const DRAWN: ReadonlyMap<string, ArtName> = new Map(Object.entries(characters.characters).flatMap(([name, character]) =>
  "art" in character ? [[name, artCalled(`character ${name}`, character.art)]] : []));

/** The art the character `name` is drawn in: its own, else its body's. */
export const artOf = (name: string): ArtName => DRAWN.get(name) ?? LOOKS[characterNamed(name).model].art;

/** The outfits of a character that does not wear what its body does. */
const WORN: ReadonlyMap<string, readonly Clothing[]> = new Map(Object.entries(characters.characters).flatMap(([name, character]) =>
  "wears" in character ? [[name, outfits(character.wears)
    .map((outfit) => fitted(`character ${name}`, artOf(name), outfit))]] : []));

/** What a person can pick of a character's looks: the garment in the first of these places that its art has any for. */
const PICKED = ["hair", "design"] as const satisfies readonly Slot[];
const slotPicked = (name: string): Slot | undefined => PICKED.find((slot) => garmentsFor(artOf(name), slot).length > 0);

/** A garment picked for a character, by its name or `NOTHING`; undefined where none is. */
export type PickedGarment = string | undefined;
const NOTHING = "none";

/**
 * **What a character `name` wears**, seen and heard: its own clothing, else its body's, with the garment picked for it. `number`
 * is the body's among those it is shown with, so that two of a kind can differ, and each looks the same every time.
 */
export function wornBy(name: string, number = 0, picked?: PickedGarment): Clothing {
  const own = WORN.get(name);
  const outfit = own ? own[number % own.length]! : LOOKS[characterNamed(name).model].wears ?? BARE;
  const slot = slotPicked(name);
  return picked === undefined || !slot ? outfit : wearing(outfit, slot, picked === NOTHING ? null : picked);
}

/** The garments a person can pick one of for the character `name`, and where it is worn: null for none, or hair that it covers. */
export function garmentPicks(
  name: string,
): { readonly label: string; readonly choices: readonly { readonly value: string; readonly name: string }[] } | null {
  const slot = slotPicked(name);
  if (!slot || slot === "hair" && covered(wornBy(name), "hair")) return null;
  return { label: SLOTS[slot], choices: garmentsFor(artOf(name), slot).map(({ value, name }) => ({ value: value ?? NOTHING, name })) };
}

/** `value` as a garment picked for the character `name`: undefined for one it cannot pick. */
export const pickedFor = (name: string, value: string | null | undefined): PickedGarment =>
  garmentPicks(name)?.choices.find((choice) => choice.value === value)?.value;

/** The characters on `model`, whose looks a body of it can be shown in. */
export const looksOn = (model: BodyModel): readonly string[] => CHARACTERS.filter((name) => characterNamed(name).model === model);

/** `value` as one of `looksOn`; its own character's where it is none of them. */
export const lookFor = (model: BodyModel, value: string | null | undefined): string =>
  looksOn(model).find((name) => name === value) ?? modelCharacter(model);
