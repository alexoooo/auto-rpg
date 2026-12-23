/**
 * **The data versions' files**: the assets of each (`assets/minds/versions/<version>/<key>.json`)
 * and the game's list of them (`VERSIONS`), written by the predictors run (`hub/predictors.mjs`)
 * and `POST /predictors/version`.
 *
 * A **local** version is kept on this machine alone (`.cache/versions/<version>/`), never committed
 * or in the game's list: data too large to ship, played to read what it is worth. The hub's bouts
 * read them beside the listed ones (`listLocal`, `hub/play.mjs`), so a fighter on one is rated and
 * drawn into panels; the game, its build and the search's moves of `data` know only the list. This
 * module loads none of the game, so the hook is registered before the game's code loads.
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));

/** The game's list of data versions (`VERSION_DATA`), written whole each time a version is made. */
export const VERSIONS = join(ROOT, "src/minds/catalog/data-versions.ts");

/** Where the listed versions' assets are, and the local ones', from the root. */
const LISTED = "assets/minds/versions", LOCAL = ".cache/versions";

/**
 * Whether `path`, from the root, is a listed version's asset or the game's list of them. A version
 * is named by its content and read only by a fighter whose config names it, so one added changes
 * nothing already there plays.
 */
export const ofVersions = (path) => path.startsWith(`${LISTED}/`) || join(ROOT, path) === VERSIONS;

/** The assets the list `text` names, each `key@version`, in order. */
const listedIn = (text) => [...text.matchAll(/^ {2}"([a-z-]+@[0-9a-f]+)": \(\) =>$/gm)].map((match) => match[1]);

/**
 * **The assets the game's list (`list`) holds now and `held`, the list as a hub loaded it, does not**, each `key@version`:
 * a version made since it started, whose fighters it refuses until it is started again.
 */
export const unread = (held, list = VERSIONS) => listedIn(readFileSync(list, "utf8")).filter((one) => !Object.hasOwn(held, one));

/** The local versions' assets under `root`, each `key@version`. */
export function localAssets(root = ROOT) {
  const folder = join(root, LOCAL);
  const versions = existsSync(folder) ? readdirSync(folder).filter((name) => /^[0-9a-f]{8}$/.test(name)).sort() : [];
  return versions.flatMap((version) => readdirSync(join(folder, version)).sort()
    .flatMap((file) => /^[a-z-]+\.json$/.test(file) ? [`${file.slice(0, -".json".length)}@${version}`] : []));
}

/**
 * **Whether data version `version` is refused by a hub that loaded the list `held` and played by its bouts**, which load
 * the game as it stands: a local one under `root`, or one listed since the hub started (`unread`).
 */
export const refusedHereAlone = (version, held, root = ROOT, list = VERSIONS) =>
  [...localAssets(root), ...unread(held, list)].some((one) => one.endsWith(`@${version}`));

/**
 * **The text of the game's list of data versions** (`VERSIONS`) holding `stored`, each
 * `key@version`, in order; then `local`, the local versions' under `root` (`listLocal`).
 */
export function versionsText(stored, local = [], root = ROOT) {
  const loader = (one, url) => [`  "${one}": () =>`, `    dataAsset(new URL(${url})).then(unpackedTrees),`];
  const lines = [
    ...stored.flatMap((one) => {
      const [key, version] = one.split("@");
      return loader(one, `"../../../${LISTED}/${version}/${key}.json", import.meta.url`);
    }),
    ...local.flatMap((one) => {
      const [key, version] = one.split("@");
      return loader(one, JSON.stringify(pathToFileURL(join(root, LOCAL, version, `${key}.json`)).href));
    }),
  ];
  return [
    "/**",
    " * **Each data version's refits**, written by `hub/predictors.mjs` (`POST /predictors` with `write`),",
    " * never by hand: an asset a line pair, `key@version` and its file under `assets/minds/versions/`.",
    " * A version is named by its assets' content (`versioned`, `versioned.ts`).",
    " */",
    ...lines.length ? ["import { dataAsset } from \"../../core/data/asset.ts\";", "import { unpackedTrees } from \"../../core/data/heap-trees.ts\";"] : [],
    "import type { DataLoaders } from \"../../core/data/store.ts\";",
    "",
    "export const VERSION_DATA = {",
    ...lines,
    "} satisfies DataLoaders;",
    "",
  ].join("\n");
}

/**
 * **A data version of `assets`** (`[key, asset]`, each as a fit made it): named by the first eight
 * hex digits in a row of its assets' content with a letter among them (an object lists a key of
 * digits alone before every other, and `DATA_VERSIONS` is read in the order written), written under
 * `assets/minds/versions/<version>/` and added to
 * the game's list (`VERSIONS`) after those it holds already; a local one where `list` is null.
 * Its name.
 */
export function writeVersion(assets, root = ROOT, list = VERSIONS) {
  const texts = [...assets].sort(([a], [b]) => a.localeCompare(b)).map(([key, asset]) => [key, JSON.stringify(asset) + "\n"]);
  const [version] = /(?!\d{8})[0-9a-f]{8}/.exec(createHash("sha256").update(texts.map(([key, text]) => `${key}\n${text}`).join("")).digest("hex"));
  const folder = join(root, list ? LISTED : LOCAL, version);
  mkdirSync(folder, { recursive: true });
  for (const [key, text] of texts) writeFileSync(join(folder, `${key}.json`), text);
  if (!list) return version;
  const held = existsSync(list) ? listedIn(readFileSync(list, "utf8")) : [];
  writeFileSync(list, versionsText([...held.filter((one) => !one.endsWith(`@${version}`)), ...texts.map(([key]) => `${key}@${version}`)]));
  return version;
}

/**
 * **A data version of the `assets` named, each `key@version`** (`writeVersion`), one a key: a fit's
 * refit read alone beside the assets in place, a version with one fit's back in place, or fits of
 * versions written apart played together, so a version that plays worse or better is read a fit
 * at a time. A local version (`list` null) takes a local version's assets too; a listed one never
 * does, so none of them ships.
 */
export function versionOf(assets, root = ROOT, list = VERSIONS) {
  const homes = list ? [LISTED] : [LISTED, LOCAL];
  const named = assets.map((one) => {
    const [, key, from] = /^([a-z-]+)@([0-9a-f]{8})$/.exec(one) ?? [];
    return { one, key, path: key && homes.map((home) => join(root, home, from, `${key}.json`)).find((path) => existsSync(path)) };
  });
  const missing = named.filter(({ path }) => !path);
  if (!named.length || missing.length) throw new Error(`no asset ${missing.map(({ one }) => one).join(", ") || "named"}`);
  const keys = named.map(({ key }) => key), twice = keys.find((key, k) => keys.indexOf(key) !== k);
  if (twice) throw new Error(`${twice} named twice`);
  return writeVersion(named.map(({ key, path }) => [key, JSON.parse(readFileSync(path, "utf8"))]), root, list);
}

/**
 * **The game's list read with the local versions under `root` after it**, in this thread, from now
 * on: called before the game's code loads. The hook, to end it (`deregister`).
 */
export function listLocal(root = ROOT) {
  const list = pathToFileURL(VERSIONS).href;
  return registerHooks({ load(url, context, next) {
    const loaded = next(url, context);
    if (url.split("?")[0] !== list) return loaded;
    // Read from its file: another hook may hand the module on as bytes.
    const held = listedIn(readFileSync(VERSIONS, "utf8")), local = localAssets(root).filter((one) => !held.includes(one));
    return local.length ? { ...loaded, source: versionsText(held, local, root) } : loaded;
  } });
}
