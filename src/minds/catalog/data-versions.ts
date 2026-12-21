/**
 * **Each data version's refits**, written by `hub/predictors.mjs` (`POST /predictors` with `write`),
 * never by hand: an asset a line pair, `key@version` and its file under `assets/minds/versions/`.
 * A version is named by its assets' content (`versioned`, `versioned.ts`).
 */
import { dataAsset } from "../../core/data/asset.ts";
import { unpackedTrees } from "../../core/data/heap-trees.ts";
import type { DataLoaders } from "../../core/data/store.ts";

export const VERSION_DATA = {
  "foe-pressure@484f0651": () =>
    dataAsset(new URL("../../../assets/minds/versions/484f0651/foe-pressure.json", import.meta.url)).then(unpackedTrees),
  "ground-try-outcome@484f0651": () =>
    dataAsset(new URL("../../../assets/minds/versions/484f0651/ground-try-outcome.json", import.meta.url)).then(unpackedTrees),
  "option-life-correction@484f0651": () =>
    dataAsset(new URL("../../../assets/minds/versions/484f0651/option-life-correction.json", import.meta.url)).then(unpackedTrees),
  "search-order-prior@484f0651": () =>
    dataAsset(new URL("../../../assets/minds/versions/484f0651/search-order-prior.json", import.meta.url)).then(unpackedTrees),
  "state-value@484f0651": () =>
    dataAsset(new URL("../../../assets/minds/versions/484f0651/state-value.json", import.meta.url)).then(unpackedTrees),
  "walk-arrival-time@484f0651": () =>
    dataAsset(new URL("../../../assets/minds/versions/484f0651/walk-arrival-time.json", import.meta.url)).then(unpackedTrees),
  "fall-rate@45b32095": () =>
    dataAsset(new URL("../../../assets/minds/versions/45b32095/fall-rate.json", import.meta.url)).then(unpackedTrees),
  "foe-movement@45b32095": () =>
    dataAsset(new URL("../../../assets/minds/versions/45b32095/foe-movement.json", import.meta.url)).then(unpackedTrees),
  "foe-pressure@45b32095": () =>
    dataAsset(new URL("../../../assets/minds/versions/45b32095/foe-pressure.json", import.meta.url)).then(unpackedTrees),
  "ground-try-outcome@45b32095": () =>
    dataAsset(new URL("../../../assets/minds/versions/45b32095/ground-try-outcome.json", import.meta.url)).then(unpackedTrees),
  "option-life-correction@45b32095": () =>
    dataAsset(new URL("../../../assets/minds/versions/45b32095/option-life-correction.json", import.meta.url)).then(unpackedTrees),
  "search-order-prior@45b32095": () =>
    dataAsset(new URL("../../../assets/minds/versions/45b32095/search-order-prior.json", import.meta.url)).then(unpackedTrees),
  "state-value@45b32095": () =>
    dataAsset(new URL("../../../assets/minds/versions/45b32095/state-value.json", import.meta.url)).then(unpackedTrees),
  "walk-arrival-time@45b32095": () =>
    dataAsset(new URL("../../../assets/minds/versions/45b32095/walk-arrival-time.json", import.meta.url)).then(unpackedTrees),
} satisfies DataLoaders;
