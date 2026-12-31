import { deepFreeze } from "../state.ts";

/** **A key of the data store**: its data is loaded before what reads it is built, and read synchronously after. */
export type DataKey = keyof DataOf;

/**
 * **A key as the store holds it**: `key`, the asset in place, or `key@version`, a data version's
 * refit of it (`versioned`, `src/minds/catalog/versioned.ts`), read as the key's data is.
 */
export type StoredKey<K extends DataKey = DataKey> = K | `${K}@${string}`;

/**
 * **What each key's data is, as its reader declares it**: the module that reads a key adds it here
 * (`declare module` of this module, `interface DataOf`), so the store names no reader's types:
 * every body's straight punch record (`PunchRecords`, `skills/strikes/straight-punch/records.ts`), every
 * body's record of each other skill tuned per body (`SkillRecords`, `skills/framework/records.ts`,
 * declared by the skill's part or module), and each skill's predictor of what it brings
 * (`Predictor`, `skills/framework/predictor/predictor.ts`). A key is read (`dataOf`) only as declared.
 */
export interface DataOf {}

/**
 * Each key's loader: its data asset read (`dataAsset`, `asset.ts`), so each is a file of its own,
 * one in the built game, loaded only when asked. A loader yields the data as its file holds it, or
 * a field of it; its reader's declaration says what that is (`DataOf`).
 */
export type DataLoader = (() => Promise<unknown>) & { readonly identity?: (data: unknown, subject: string) => unknown };
export type DataLoaders = Readonly<Partial<Record<StoredKey, DataLoader>>>;

/**
 * **Families of keys**: a key's loader for every `key@member` of it, given the member. What it yields is an AI's program and not
 * data, so it is not frozen.
 */
export type DataFamilies = Readonly<Partial<Record<DataKey, (member: string) => Promise<unknown>>>>;

/** `key` as a member of a family of `families`: how it is loaded; null where it is in none. */
function memberLoader(key: StoredKey, families: DataFamilies): (() => Promise<unknown>) | null {
  const at = key.indexOf("@");
  if (at < 0) return null;
  const family = families[key.slice(0, at) as DataKey];
  return family ? () => family(key.slice(at + 1)) : null;
}

/** What has loaded, and what is loading, by key: a cache of frozen data, not a bout's state. */
const loaded = new Map<StoredKey, unknown>();
const loading = new Map<StoredKey, Promise<void>>();
const identities = new Map<StoredKey, NonNullable<DataLoader["identity"]>>();

/** Load `keys`; a key loads once a realm, and a failed load can be asked again. */
export function loadData(keys: Iterable<StoredKey>, loaders: DataLoaders, families: DataFamilies = {}): Promise<void> {
  return Promise.all([...new Set(keys)].map((key) => {
    if (loaded.has(key)) return undefined;
    let pending = loading.get(key);
    if (!pending) {
      const member = memberLoader(key, families);
      const load: DataLoader | undefined = member ?? loaders[key];
      if (!load) throw new Error(`mind data ${JSON.stringify(key)} has no registered loader`);
      pending = load()
        .then((data) => {
          loaded.set(key, member ? data : deepFreeze(data));
          if (load.identity) identities.set(key, load.identity);
        })
        .finally(() => { loading.delete(key); });
      loading.set(key, pending);
    }
    return pending;
  })).then(() => undefined);
}

/** `key`'s data where it is loaded; null where it is not. */
export const loadedData = <K extends DataKey & keyof DataOf>(key: StoredKey<K>): DataOf[K] | null =>
  loaded.has(key) ? loaded.get(key) as DataOf[K] : null;

/** `key`'s data; throws, naming `loadData` and `tests/harness/preload-data.mjs`, when it is not loaded. */
export function dataOf<K extends DataKey & keyof DataOf>(key: StoredKey<K>): DataOf[K] {
  if (!loaded.has(key)) {
    const screen = "a screen loads it with loadData(treeData(config)) before building the mind";
    const node = "Node with tests/harness/preload-data.mjs";
    throw new Error(`mind data ${JSON.stringify(key)} is not loaded: ${screen}, and ${node}`);
  }
  return loaded.get(key) as DataOf[K];
}

/** The loaded data that affects a named subject, according to its registered owner. */
export function dataIdentity(key: StoredKey, subject: string): unknown {
  const data = dataOf(key);
  const select = identities.get(key);
  return select ? select(data, subject) : data;
}
