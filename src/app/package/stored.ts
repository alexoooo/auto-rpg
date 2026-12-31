import type { PackageAbout } from "../../minds/package/format.ts";
import type { ListedAI } from "./kept.ts";

/**
 * **The AIs a player has added**, kept by the browser, which the page and its workers all read. What each says it is is kept apart
 * from its text, so that a list reads no text.
 */

/** The database, and its two stores, each by the file's name. */
const DATABASE = "auto-rpg-ais";
const ABOUT = "about";
const TEXT = "text";

/** What `request` comes to. */
const answered = <T>(request: IDBRequest<T>): Promise<T> => new Promise((resolve, reject) => {
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});

/** Do `work` with the database open. */
async function withStore<T>(work: (database: IDBDatabase) => Promise<T>): Promise<T> {
  const request = indexedDB.open(DATABASE, 1);
  request.onupgradeneeded = () => {
    for (const store of [ABOUT, TEXT]) request.result.createObjectStore(store);
  };
  const database = await answered(request);
  try { return await work(database); } finally { database.close(); }
}

/** The text of the added AI called `file`; null where there is none. */
export const storedText = (file: string): Promise<string | null> => withStore(async (database) =>
  await answered(database.transaction(TEXT).objectStore(TEXT).get(file) as IDBRequest<string | undefined>) ?? null);

/** Every added AI. */
export const storedAIs = (): Promise<readonly ListedAI[]> => withStore(async (database) => {
  const store = database.transaction(ABOUT).objectStore(ABOUT);
  const [files, abouts] = await Promise.all([answered(store.getAllKeys()), answered(store.getAll() as IDBRequest<PackageAbout[]>)]);
  return abouts.map((about, i) => ({ ...about, file: String(files[i]) }));
});

/** Keeps the AI `file` with its text and what it says it is. */
export const storeAI = (file: string, about: PackageAbout, text: string): Promise<void> => withStore((database) =>
  new Promise((resolve, reject) => {
    const writing = database.transaction([ABOUT, TEXT], "readwrite");
    writing.oncomplete = () => resolve();
    writing.onabort = () => reject(writing.error);
    writing.objectStore(ABOUT).put(about, file);
    writing.objectStore(TEXT).put(text, file);
  }));
