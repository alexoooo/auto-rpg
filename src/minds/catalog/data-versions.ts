/**
 * **Each data version's refits**, written by `hub/predictors.mjs` (`POST /predictors` with `write`),
 * never by hand: an asset a line pair, `key@version` and its file under `assets/minds/versions/`.
 * A version is named by its assets' content (`versioned`, `versioned.ts`).
 */
import { dataAsset } from "../../core/data/asset.ts";
import { unpackedTrees } from "../../core/data/heap-trees.ts";
import type { DataLoaders } from "../../core/data/store.ts";

export const VERSION_DATA = {
  "fall-rate@9e0f7a42": () =>
    dataAsset(new URL("../../../assets/minds/versions/9e0f7a42/fall-rate.json", import.meta.url)).then(unpackedTrees),
  "foe-movement@9e0f7a42": () =>
    dataAsset(new URL("../../../assets/minds/versions/9e0f7a42/foe-movement.json", import.meta.url)).then(unpackedTrees),
  "foe-pressure@9e0f7a42": () =>
    dataAsset(new URL("../../../assets/minds/versions/9e0f7a42/foe-pressure.json", import.meta.url)).then(unpackedTrees),
  "ground-try-outcome@9e0f7a42": () =>
    dataAsset(new URL("../../../assets/minds/versions/9e0f7a42/ground-try-outcome.json", import.meta.url)).then(unpackedTrees),
  "head-punch-outcome@9e0f7a42": () =>
    dataAsset(new URL("../../../assets/minds/versions/9e0f7a42/head-punch-outcome.json", import.meta.url)).then(unpackedTrees),
  "low-kick-outcome@9e0f7a42": () =>
    dataAsset(new URL("../../../assets/minds/versions/9e0f7a42/low-kick-outcome.json", import.meta.url)).then(unpackedTrees),
  "moving-punch-outcome@9e0f7a42": () =>
    dataAsset(new URL("../../../assets/minds/versions/9e0f7a42/moving-punch-outcome.json", import.meta.url)).then(unpackedTrees),
  "option-life-correction@9e0f7a42": () =>
    dataAsset(new URL("../../../assets/minds/versions/9e0f7a42/option-life-correction.json", import.meta.url)).then(unpackedTrees),
  "search-order-prior@9e0f7a42": () =>
    dataAsset(new URL("../../../assets/minds/versions/9e0f7a42/search-order-prior.json", import.meta.url)).then(unpackedTrees),
  "state-value@9e0f7a42": () =>
    dataAsset(new URL("../../../assets/minds/versions/9e0f7a42/state-value.json", import.meta.url)).then(unpackedTrees),
  "walk-arrival-time@9e0f7a42": () =>
    dataAsset(new URL("../../../assets/minds/versions/9e0f7a42/walk-arrival-time.json", import.meta.url)).then(unpackedTrees),
  "fall-rate@23c86232": () =>
    dataAsset(new URL("../../../assets/minds/versions/23c86232/fall-rate.json", import.meta.url)).then(unpackedTrees),
  "foe-movement@23c86232": () =>
    dataAsset(new URL("../../../assets/minds/versions/23c86232/foe-movement.json", import.meta.url)).then(unpackedTrees),
  "foe-pressure@23c86232": () =>
    dataAsset(new URL("../../../assets/minds/versions/23c86232/foe-pressure.json", import.meta.url)).then(unpackedTrees),
  "ground-try-outcome@23c86232": () =>
    dataAsset(new URL("../../../assets/minds/versions/23c86232/ground-try-outcome.json", import.meta.url)).then(unpackedTrees),
  "head-punch-outcome@23c86232": () =>
    dataAsset(new URL("../../../assets/minds/versions/23c86232/head-punch-outcome.json", import.meta.url)).then(unpackedTrees),
  "low-kick-outcome@23c86232": () =>
    dataAsset(new URL("../../../assets/minds/versions/23c86232/low-kick-outcome.json", import.meta.url)).then(unpackedTrees),
  "moving-punch-outcome@23c86232": () =>
    dataAsset(new URL("../../../assets/minds/versions/23c86232/moving-punch-outcome.json", import.meta.url)).then(unpackedTrees),
  "option-life-correction@23c86232": () =>
    dataAsset(new URL("../../../assets/minds/versions/23c86232/option-life-correction.json", import.meta.url)).then(unpackedTrees),
  "search-order-prior@23c86232": () =>
    dataAsset(new URL("../../../assets/minds/versions/23c86232/search-order-prior.json", import.meta.url)).then(unpackedTrees),
  "state-value@23c86232": () =>
    dataAsset(new URL("../../../assets/minds/versions/23c86232/state-value.json", import.meta.url)).then(unpackedTrees),
  "walk-arrival-time@23c86232": () =>
    dataAsset(new URL("../../../assets/minds/versions/23c86232/walk-arrival-time.json", import.meta.url)).then(unpackedTrees),
} satisfies DataLoaders;
