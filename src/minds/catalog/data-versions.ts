/**
 * **Each data version's refits**, written by `hub/predictors.mjs` (`POST /predictors` with `write`),
 * never by hand: an asset a line pair, `key@version` and its file under `assets/minds/versions/`.
 * A version is named by its assets' content (`versioned`, `versioned.ts`).
 */
import { dataAsset } from "../../core/data/asset.ts";
import { unpackedTrees } from "../../core/data/heap-trees.ts";
import type { DataLoaders } from "../../core/data/store.ts";

export const VERSION_DATA = {
  "foe-pressure@23c86232": () =>
    dataAsset(new URL("../../../assets/minds/versions/23c86232/foe-pressure.json", import.meta.url)).then(unpackedTrees),
  "head-punch-outcome@23c86232": () =>
    dataAsset(new URL("../../../assets/minds/versions/23c86232/head-punch-outcome.json", import.meta.url)).then(unpackedTrees),
  "low-kick-outcome@23c86232": () =>
    dataAsset(new URL("../../../assets/minds/versions/23c86232/low-kick-outcome.json", import.meta.url)).then(unpackedTrees),
  "moving-punch-outcome@23c86232": () =>
    dataAsset(new URL("../../../assets/minds/versions/23c86232/moving-punch-outcome.json", import.meta.url)).then(unpackedTrees),
  "search-order-prior@23c86232": () =>
    dataAsset(new URL("../../../assets/minds/versions/23c86232/search-order-prior.json", import.meta.url)).then(unpackedTrees),
  "state-value@23c86232": () =>
    dataAsset(new URL("../../../assets/minds/versions/23c86232/state-value.json", import.meta.url)).then(unpackedTrees),
  "walk-arrival-time@23c86232": () =>
    dataAsset(new URL("../../../assets/minds/versions/23c86232/walk-arrival-time.json", import.meta.url)).then(unpackedTrees),
  "foe-pressure@c5af072f": () =>
    dataAsset(new URL("../../../assets/minds/versions/c5af072f/foe-pressure.json", import.meta.url)).then(unpackedTrees),
  "head-punch-outcome@c5af072f": () =>
    dataAsset(new URL("../../../assets/minds/versions/c5af072f/head-punch-outcome.json", import.meta.url)).then(unpackedTrees),
  "low-kick-outcome@c5af072f": () =>
    dataAsset(new URL("../../../assets/minds/versions/c5af072f/low-kick-outcome.json", import.meta.url)).then(unpackedTrees),
  "moving-punch-outcome@c5af072f": () =>
    dataAsset(new URL("../../../assets/minds/versions/c5af072f/moving-punch-outcome.json", import.meta.url)).then(unpackedTrees),
  "search-order-prior@c5af072f": () =>
    dataAsset(new URL("../../../assets/minds/versions/c5af072f/search-order-prior.json", import.meta.url)).then(unpackedTrees),
  "state-value@c5af072f": () =>
    dataAsset(new URL("../../../assets/minds/versions/c5af072f/state-value.json", import.meta.url)).then(unpackedTrees),
  "walk-arrival-time@c5af072f": () =>
    dataAsset(new URL("../../../assets/minds/versions/c5af072f/walk-arrival-time.json", import.meta.url)).then(unpackedTrees),
} satisfies DataLoaders;
