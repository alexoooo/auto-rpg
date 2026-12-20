/**
 * **Each predictor's error on the hub's rows** (`hub/server.mjs`'s `POST /predictors` runs it):
 * the matchups of the fight record its rated bouts wrote (`hub/play.mjs`'s `trace`), each folder
 * named by an argument, read by every fit of the measuring command (`fitsOf`, each in a worker,
 * `fit-worker.mjs`): what the asset in place reads of their held-out bouts beside what a refit of
 * the rest reaches on the same ones. It writes the reading to `READING` and says it. With `--write`
 * it makes a data version of what each fit reads better than the asset in place (`chosen`), its
 * assets under `assets/minds/versions/<version>/` and a line each in the game's list of them
 * (`VERSIONS`, `writeVersion`); the assets in place are never written.
 *
 *   node hub/predictors.mjs [--write] <matchup folder>...
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import "../tests/harness/preload-data.mjs";
import { OPTION_PRESETS } from "../src/entrants/option/mind.ts";
import { fitsOf } from "../research/minds/fits.mjs";
import { matchupsWhere } from "../research/minds/record.mjs";
import { workerJobs } from "../research/worker-jobs.mjs";
import { defaultLanes, simulationWorker } from "../scripts/lanes.mjs";
import { commitOf } from "../scripts/build-identity.mjs";

const ROOT = fileURLToPath(new URL("..", import.meta.url));

/** Where the last reading is kept, for `GET /predictors`. */
export const READING = join(ROOT, ".cache/hub/predictors.json");

/** How long the Warrior's default Mind carries the foe on where his going is not measured, s: what a measured going is read against. */
const CARRY = OPTION_PRESETS["option-tuned"].config.chooser?.carry ?? 0;

/** The game's list of data versions (`VERSION_DATA`), written whole each time a version is made. */
export const VERSIONS = join(ROOT, "src/minds/catalog/data-versions.ts");

/**
 * **What a data version takes of a fit** (`fitOne`'s reading): `refit` where the refit's score is
 * above none and above the asset in place's; `naive`, its naive predictor (a fit's `naive`, `fitsOf`),
 * where the refit reads no better than naive and the naive form better than the asset; else null,
 * the asset in place.
 */
export function chosen({ inPlace, refit, naive }) {
  const over = (one) => typeof one?.score === "number" && one.score > (inPlace.score ?? -Infinity);
  if (refit.score > 0 && over(refit)) return "refit";
  return !(refit.score > 0) && over(naive) ? "naive" : null;
}

/** **The text of the game's list of data versions** (`VERSIONS`) holding `stored`, each `key@version`, in order. */
export function versionsText(stored) {
  const lines = stored.flatMap((one) => {
    const [key, version] = one.split("@");
    return [`  "${one}": () =>`, `    dataAsset(new URL("../../../assets/minds/versions/${version}/${key}.json", import.meta.url)).then(unpackedTrees),`];
  });
  return [
    "/**",
    " * **Each data version's refits**, written by `hub/predictors.mjs` (`POST /predictors` with `write`),",
    " * never by hand: an asset a line pair, `key@version` and its file under `assets/minds/versions/`.",
    " * A version is named by its assets' content (`versioned`, `versioned.ts`).",
    " */",
    ...stored.length ? ["import { dataAsset } from \"../../core/data/asset.ts\";", "import { unpackedTrees } from \"../option/predictions/value/boosted-trees.ts\";"] : [],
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
 * hex digits of its assets' content, written under `assets/minds/versions/<version>/` and added to
 * the game's list (`VERSIONS`) after those it holds already. Its name.
 */
export function writeVersion(assets, root = ROOT, list = VERSIONS) {
  const texts = [...assets].sort(([a], [b]) => a.localeCompare(b)).map(([key, asset]) => [key, JSON.stringify(asset) + "\n"]);
  const version = createHash("sha256").update(texts.map(([key, text]) => `${key}\n${text}`).join("")).digest("hex").slice(0, 8);
  const folder = join(root, "assets/minds/versions", version);
  mkdirSync(folder, { recursive: true });
  for (const [key, text] of texts) writeFileSync(join(folder, `${key}.json`), text);
  const held = existsSync(list) ? [...readFileSync(list, "utf8").matchAll(/^ {2}"([a-z-]+@[0-9a-f]+)": \(\) =>$/gm)].map((match) => match[1]) : [];
  writeFileSync(list, versionsText([...held.filter((one) => !one.endsWith(`@${version}`)), ...texts.map(([key]) => `${key}@${version}`)]));
  return version;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const write = process.argv.includes("--write"), from = new Date().toISOString();
  const named = new Set(process.argv.slice(2).filter((one) => one !== "--write"));
  const matchups = (await matchupsWhere((_, protocol) => protocol === "hub")).filter((one) => named.has(one.name));
  if (!matchups.length) throw new Error(`none of the ${named.size} matchups named is the hub's in the record`);
  const fits = fitsOf({ carry: CARRY });
  console.log(`reading ${fits.length} predictors on ${matchups.length} pairings of the hub's rated bouts`);
  const read = await workerJobs(fits.map((fit) => ({ matchups, carry: CARRY, key: fit.key, write: false, each: false, assets: write })),
    { lanes: Math.min(fits.length, defaultLanes()), create: (signal) => simulationWorker(new URL("../research/minds/fit-worker.mjs", import.meta.url), { signal }) });
  for (const { lines } of read) for (const line of lines) console.log(line);
  const taken = fits.map((fit, k) => write ? chosen(read[k].read) : null);
  const assets = fits.flatMap((fit, k) => taken[k] ? [[fit.key, read[k].read.assets[taken[k]]]] : []);
  const version = assets.length ? writeVersion(assets) : null;
  if (write) console.log(version ? `\ndata version ${version}: ${fits.map((fit, k) => `${fit.key} ${taken[k] ?? "in place"}`).join(", ")}`
    : "\nno data version: no fit reads better than the asset in place");
  const reading = { from, at: new Date().toISOString(), commit: commitOf(), pairings: matchups.length, carry: CARRY, version,
    predictors: fits.map((fit, k) => {
      const { assets: _, ...one } = read[k].read;
      return { key: fit.key, asset: fit.asset, ...one, ...write ? { taken: taken[k] } : {} };
    }) };
  mkdirSync(dirname(READING), { recursive: true });
  writeFileSync(READING, JSON.stringify(reading, null, 1) + "\n");
  console.log(`\nwritten to ${READING}`);
  process.exit(0);
}
