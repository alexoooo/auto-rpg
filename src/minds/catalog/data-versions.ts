/**
 * **Each data version's refits**, written by `hub/predictors.mjs` (`POST /predictors` with `write`),
 * never by hand: an asset a line pair, `key@version` and its file under `assets/minds/versions/`.
 * A version is named by its assets' content (`versioned`, `versioned.ts`).
 */
import type { DataLoaders } from "../../core/data/store.ts";

export const VERSION_DATA = {
} satisfies DataLoaders;
