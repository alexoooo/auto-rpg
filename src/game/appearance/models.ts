import characters from "../../../assets/characters/characters.json" with { type: "json" };
import { characterNamed, type BodyModel } from "../../core/bodies/models.ts";
import { deepFreeze } from "../../core/state.ts";
import { BARE, clothingFault, outfits, type Clothing } from "./garments.ts";

/** The art a body can be drawn in, by the name its entry gives: each has its dresser (`src/app/browser/render/dress.ts`). */
const ART_NAMES = ["man", "woman", "skeleton", "reptile", "rat"] as const;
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

function admitted(model: string, look: (typeof FILE)[string]): BodyLook {
  const art = ART_NAMES.find((name) => name === look.art);
  if (!art) throw new Error(`assets/characters/characters.json: body ${model}: no art called ${look.art}`);
  return { art, tint: look.tint, ...look.wears ? { wears: fitted(`body ${model}`, art, look.wears) } : {} };
}

/** **How each body is shown** (`BodyLook`), from its entry (`BODY_MODELS`). */
export const LOOKS = deepFreeze(Object.fromEntries(Object.entries(FILE).map(([model, look]) =>
  [model, admitted(model, look)]))) as Readonly<Record<BodyModel, BodyLook>>;

/** The outfits of a character that does not wear what its body does. */
const WORN: ReadonlyMap<string, readonly Clothing[]> = new Map(Object.entries(characters.characters).flatMap(([name, character]) =>
  "wears" in character ? [[name, outfits(character.wears)
    .map((outfit) => fitted(`character ${name}`, LOOKS[characterNamed(name).model].art, outfit))]] : []));

/**
 * **What a character `name` wears**, seen and heard: its own clothing, else its body's. `number` is the body's among those it is
 * shown with, so that two of a kind can differ, and each looks the same every time.
 */
export function wornBy(name: string, number = 0): Clothing {
  const own = WORN.get(name);
  return own ? own[number % own.length]! : LOOKS[characterNamed(name).model].wears ?? BARE;
}
