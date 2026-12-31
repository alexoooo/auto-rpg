import { dataOf, type DataKey, type DataOf, type StoredKey } from "../../core/data/store.ts";
import { VERSION_DATA } from "./data-versions.ts";

/** **Each data version, with the keys it refits** (`VERSION_DATA`), in the order it was written. */
export const DATA_VERSIONS: Readonly<Record<string, readonly DataKey[]>> = Object.freeze(Object.keys(VERSION_DATA).reduce(
  (versions: Record<string, DataKey[]>, stored) => {
    const [key, version] = stored.split("@") as [DataKey, string];
    (versions[version] ??= []).push(key);
    return versions;
  }, {}));

/** **`key` as the data version `version` holds it**: its refit where the version refits it, else the asset in place (none: the asset). */
export const versioned = <K extends DataKey>(key: StoredKey<K>, version: string | null): StoredKey<K> =>
  version !== null && DATA_VERSIONS[version]?.includes(key as K) ? `${key}@${version}` : key;

/** **`key`'s data at the data version `version`** (`versioned`, `dataOf`). */
export const dataAt = <K extends DataKey & keyof DataOf>(key: K, version: string | null): DataOf[K] => dataOf<K>(versioned(key, version));
