import type { BodyModel } from "../core/bodies/models.ts";
import { EMPTY_LOADOUT, type Carried, type Loadout } from "../core/bodies/items/carried.ts";

/** Default equipment selected by the game's model roster. */
const SWORD: Loadout = Object.freeze({ left: "empty", right: "sword" });
const EQUIPMENT: Readonly<Record<BodyModel, Loadout>> = Object.freeze({
  man: SWORD, woman: SWORD, skeleton: SWORD, reptile: EMPTY_LOADOUT, rat: EMPTY_LOADOUT,
});

/** The game's equipment choice where a setup supplies none. */
export const modelInfo = (model: BodyModel): { readonly carried: Carried } => ({ carried: EQUIPMENT[model].right });

/** Both hands under the game's default equipment choice. */
export const modelLoadout = (model: BodyModel): Loadout => EQUIPMENT[model];
