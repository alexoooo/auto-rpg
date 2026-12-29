import characters from "../../../assets/characters/characters.json" with { type: "json" };
import type { BodyModel } from "../../core/bodies/models.ts";
import { deepFreeze } from "../../core/state.ts";

/** The art a body can be drawn in, by the name its entry gives: each has its dresser (`src/app/browser/render/dress.ts`). */
const ART_NAMES = ["man", "woman", "skeleton", "reptile", "rat"] as const;
export type ArtName = (typeof ART_NAMES)[number];

/**
 * How a body is shown: its art; the colour its shapes are drawn in where no skin covers them; and which of the human clothing
 * it wears unless an address says otherwise, absent for a body with none. What a page calls it is its character's (`modelLabel`).
 */
interface BodyLook {
  readonly art: ArtName;
  readonly tint: string;
  readonly wears?: { readonly boots: boolean; readonly armour: boolean };
}

/** What a body with no clothing of its own wears (`BodyLook.wears`). */
const BARE = Object.freeze({ boots: false, armour: false });

/** The looks as the entries give them, before `admitted` finds their art among those there are. */
const FILE: Readonly<Record<string, Omit<BodyLook, "art"> & { readonly art: string }>> = characters.bodies;

function admitted(model: string, look: (typeof FILE)[string]): BodyLook {
  const art = ART_NAMES.find((name) => name === look.art);
  if (!art) throw new Error(`assets/characters/characters.json: body ${model}: no art called ${look.art}`);
  return { art, tint: look.tint, ...look.wears ? { wears: look.wears } : {} };
}

/** **How each body is shown** (`BodyLook`), from its entry (`BODY_MODELS`). */
export const LOOKS = deepFreeze(Object.fromEntries(Object.entries(FILE).map(([model, look]) =>
  [model, admitted(model, look)]))) as Readonly<Record<BodyModel, BodyLook>>;

/** The clothing `model` is drawn in where a page's own choice of clothing says nothing else. */
export const wornBy = (model: BodyModel): NonNullable<BodyLook["wears"]> => LOOKS[model].wears ?? BARE;
