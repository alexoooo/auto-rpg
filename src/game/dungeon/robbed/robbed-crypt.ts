import { isRefused, type Refused } from "../../../core/refusal.ts";
import { pickOf, type Pick } from "../draws.ts";
import { LEVEL } from "../level.ts";
import type { Areas } from "./areas.ts";
import { blocks } from "./blocks.ts";
import { cut } from "./cut.ts";
import { dug } from "./dug.ts";
import { shellOf, sound, type Shell } from "./shell.ts";

/** One style of layout: the areas of a building from a stream of draws. */
export type Layout = (pick: Pick) => Areas;

export const LAYOUTS = Object.freeze({ cut, dug, blocks }) satisfies Record<string, Layout>;
export type LayoutName = keyof typeof LAYOUTS;

/** A building drawn from `seed` until one is sound, `LEVEL.tries` times at the most. `drawn` is how many it took. */
export function robbedShell(seed: number, layout: LayoutName): { readonly shell: Shell; readonly drawn: number } | Refused {
  const pick = pickOf(seed);
  let why = "";
  for (let drawn = 1; drawn <= LEVEL.tries; drawn++) {
    const shell = shellOf(LAYOUTS[layout](pick), pick);
    const refused = isRefused(shell) ? shell : sound(shell);
    if (!isRefused(shell) && !refused) return { shell, drawn };
    why = refused!.refused;
  }
  return { refused: `Robbed Crypt ${seed}, ${layout}: ${why}` };
}
