import characters from "../../assets/characters/characters.json" with { type: "json" };
import { characterNamed, modelCharacter, type BodyModel } from "../core/bodies/models.ts";
import { readLoadout, type Loadout } from "../core/bodies/items/carried.ts";

/** What each body holds, as its entry says (`BODY_MODELS`): `loadoutKey`'s text, checked as the entries are read. */
const HELD: Readonly<Record<BodyModel, { readonly items: string }>> = characters.bodies;

/** **What a character holds where a setup says nothing**: its own items, else its body's. */
export function characterLoadout(name: string): Loadout {
  const { model, items } = characterNamed(name);
  return readLoadout(items ?? HELD[model].items)!;
}

/** What `model`'s own character holds (`characterLoadout`). */
export const modelLoadout = (model: BodyModel): Loadout => characterLoadout(modelCharacter(model));
