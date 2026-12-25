import { BEATS } from "../../evaluation/scripts/beats.ts";
import { DRILL } from "../../evaluation/scripts/drill.ts";
import { STAND } from "../../evaluation/scripts/stand.ts";
import { SWAY } from "../../evaluation/scripts/sway.ts";

/** **Every script a bout's side may be ordered by** (`DuelRecipe.scripts`), by its kind: a line here registers one. */
export const SCRIPTS = {
  drill: DRILL,
  stand: STAND,
  sway: SWAY,
  beats: BEATS,
};
