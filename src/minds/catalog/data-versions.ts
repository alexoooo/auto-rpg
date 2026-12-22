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
  "option-life-correction@21f988b7": () =>
    dataAsset(new URL("../../../assets/minds/versions/21f988b7/option-life-correction.json", import.meta.url)).then(unpackedTrees),
  "fall-rate@830a9acf": () =>
    dataAsset(new URL("../../../assets/minds/versions/830a9acf/fall-rate.json", import.meta.url)).then(unpackedTrees),
  "foe-movement@830a9acf": () =>
    dataAsset(new URL("../../../assets/minds/versions/830a9acf/foe-movement.json", import.meta.url)).then(unpackedTrees),
  "foe-pressure@830a9acf": () =>
    dataAsset(new URL("../../../assets/minds/versions/830a9acf/foe-pressure.json", import.meta.url)).then(unpackedTrees),
  "ground-try-outcome@830a9acf": () =>
    dataAsset(new URL("../../../assets/minds/versions/830a9acf/ground-try-outcome.json", import.meta.url)).then(unpackedTrees),
  "search-order-prior@830a9acf": () =>
    dataAsset(new URL("../../../assets/minds/versions/830a9acf/search-order-prior.json", import.meta.url)).then(unpackedTrees),
  "state-value@830a9acf": () =>
    dataAsset(new URL("../../../assets/minds/versions/830a9acf/state-value.json", import.meta.url)).then(unpackedTrees),
  "walk-arrival-time@830a9acf": () =>
    dataAsset(new URL("../../../assets/minds/versions/830a9acf/walk-arrival-time.json", import.meta.url)).then(unpackedTrees),
  "option-life-correction@3640fcfd": () =>
    dataAsset(new URL("../../../assets/minds/versions/3640fcfd/option-life-correction.json", import.meta.url)).then(unpackedTrees),
  "fall-rate@e25278f3": () =>
    dataAsset(new URL("../../../assets/minds/versions/e25278f3/fall-rate.json", import.meta.url)).then(unpackedTrees),
  "foe-movement@e25278f3": () =>
    dataAsset(new URL("../../../assets/minds/versions/e25278f3/foe-movement.json", import.meta.url)).then(unpackedTrees),
  "foe-pressure@e25278f3": () =>
    dataAsset(new URL("../../../assets/minds/versions/e25278f3/foe-pressure.json", import.meta.url)).then(unpackedTrees),
  "ground-try-outcome@e25278f3": () =>
    dataAsset(new URL("../../../assets/minds/versions/e25278f3/ground-try-outcome.json", import.meta.url)).then(unpackedTrees),
  "option-life-correction@e25278f3": () =>
    dataAsset(new URL("../../../assets/minds/versions/e25278f3/option-life-correction.json", import.meta.url)).then(unpackedTrees),
  "search-order-prior@e25278f3": () =>
    dataAsset(new URL("../../../assets/minds/versions/e25278f3/search-order-prior.json", import.meta.url)).then(unpackedTrees),
  "state-value@e25278f3": () =>
    dataAsset(new URL("../../../assets/minds/versions/e25278f3/state-value.json", import.meta.url)).then(unpackedTrees),
  "walk-arrival-time@e25278f3": () =>
    dataAsset(new URL("../../../assets/minds/versions/e25278f3/walk-arrival-time.json", import.meta.url)).then(unpackedTrees),
  "fall-rate@a8627be5": () =>
    dataAsset(new URL("../../../assets/minds/versions/a8627be5/fall-rate.json", import.meta.url)).then(unpackedTrees),
  "ground-try-outcome@a8627be5": () =>
    dataAsset(new URL("../../../assets/minds/versions/a8627be5/ground-try-outcome.json", import.meta.url)).then(unpackedTrees),
  "option-life-correction@a8627be5": () =>
    dataAsset(new URL("../../../assets/minds/versions/a8627be5/option-life-correction.json", import.meta.url)).then(unpackedTrees),
  "walk-arrival-time@a8627be5": () =>
    dataAsset(new URL("../../../assets/minds/versions/a8627be5/walk-arrival-time.json", import.meta.url)).then(unpackedTrees),
  "foe-movement@7d434cce": () =>
    dataAsset(new URL("../../../assets/minds/versions/7d434cce/foe-movement.json", import.meta.url)).then(unpackedTrees),
  "foe-pressure@7d434cce": () =>
    dataAsset(new URL("../../../assets/minds/versions/7d434cce/foe-pressure.json", import.meta.url)).then(unpackedTrees),
  "option-life-correction@7d434cce": () =>
    dataAsset(new URL("../../../assets/minds/versions/7d434cce/option-life-correction.json", import.meta.url)).then(unpackedTrees),
  "search-order-prior@7d434cce": () =>
    dataAsset(new URL("../../../assets/minds/versions/7d434cce/search-order-prior.json", import.meta.url)).then(unpackedTrees),
  "fall-rate@aa8a7dc7": () =>
    dataAsset(new URL("../../../assets/minds/versions/aa8a7dc7/fall-rate.json", import.meta.url)).then(unpackedTrees),
  "foe-movement@aa8a7dc7": () =>
    dataAsset(new URL("../../../assets/minds/versions/aa8a7dc7/foe-movement.json", import.meta.url)).then(unpackedTrees),
  "foe-pressure@aa8a7dc7": () =>
    dataAsset(new URL("../../../assets/minds/versions/aa8a7dc7/foe-pressure.json", import.meta.url)).then(unpackedTrees),
  "ground-try-outcome@aa8a7dc7": () =>
    dataAsset(new URL("../../../assets/minds/versions/aa8a7dc7/ground-try-outcome.json", import.meta.url)).then(unpackedTrees),
  "option-life-correction@aa8a7dc7": () =>
    dataAsset(new URL("../../../assets/minds/versions/aa8a7dc7/option-life-correction.json", import.meta.url)).then(unpackedTrees),
  "search-order-prior@aa8a7dc7": () =>
    dataAsset(new URL("../../../assets/minds/versions/aa8a7dc7/search-order-prior.json", import.meta.url)).then(unpackedTrees),
  "state-value@aa8a7dc7": () =>
    dataAsset(new URL("../../../assets/minds/versions/aa8a7dc7/state-value.json", import.meta.url)).then(unpackedTrees),
  "walk-arrival-time@aa8a7dc7": () =>
    dataAsset(new URL("../../../assets/minds/versions/aa8a7dc7/walk-arrival-time.json", import.meta.url)).then(unpackedTrees),
} satisfies DataLoaders;
