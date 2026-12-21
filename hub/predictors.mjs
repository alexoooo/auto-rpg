/**
 * **Each predictor's error on the hub's rows** (`hub/server.mjs`'s `POST /predictors` runs it):
 * the matchups of the fight record its rated bouts wrote (`hub/play.mjs`'s `trace`), each folder
 * named by an argument, read by every fit of the measuring command (`fitsOf`, each in a worker,
 * `fit-worker.mjs`): what the asset in place reads of their held-out bouts beside what a refit of
 * the rest reaches on the same ones. It writes the reading to `READING` and says it. With `--write`
 * it makes a data version of each fit's compact refit, or its naive form (`chosen`), its
 * assets under `assets/minds/versions/<version>/` and a line each in the game's list of them
 * (`VERSIONS`, `writeVersion`); the assets in place are never written.
 *
 * With `--curves <keys>` it reads those fits' learning curves instead (`CURVES`), their rows
 * written under `ROWS` with `--rows`. With `--features <man|body>` its fits read that state
 * feature set, on the rows recorded with a body's readings only (`AUTO_RPG_STATE_SET`, `fits.mjs`);
 * with `--prior lines` the prior reads each Option beside the others on offer (`AUTO_RPG_PRIOR_SET`).
 * With `--before <time>` (ISO) it reads only the rows recorded by then, so a refit is read again
 * on the rows another read, a refit begun then and a code's against another's. A refit with
 * `--fits <keys>` refits those alone (its data version holds those alone); with `--grow <json>`
 * each grows its trees so over its own (`TREES`; `{"lambdaPerRow":true}`, say, `boost`).
 *
 *   node hub/predictors.mjs [--features <man|body>] [--prior lines] [--before <time>] [--fits <key,...>] [--grow <json>] [--write] <matchup folder>...
 *   node hub/predictors.mjs [--features <man|body>] [--prior lines] [--before <time>] --curves <key,...> [--rows] <matchup folder>...
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import "../tests/harness/preload-data.mjs";
import { OPTION_PRESETS } from "../src/entrants/option/mind.ts";
import { fitsOf } from "../research/minds/fits.mjs";
import { matchupsWhere } from "../research/minds/record.mjs";
import { workerJobs } from "../research/worker-jobs.mjs";
import { Worker } from "node:worker_threads";
import { commitOf } from "../scripts/build-identity.mjs";

const ROOT = fileURLToPath(new URL("..", import.meta.url));

/** **A fit's line said as it is said** (`fit-worker.mjs`'s `progress`), its time before it, Eastern: so a stall shows in the log. */
const told = (line) => {
  const at = new Date().toLocaleTimeString("en-CA", { timeZone: "America/Toronto", hour12: false });
  console.log(line.startsWith("\n") ? `\n${at} ${line.slice(1)}` : `${at} ${line}`);
};

/** Where the last reading is kept, for `GET /predictors`. */
export const READING = join(ROOT, ".cache/hub/predictors.json");

/** How long the Warrior's default Mind carries the foe on where his going is not measured, s: what a measured going is read against. */
const CARRY = OPTION_PRESETS["option-tuned"].config.chooser?.carry ?? 0;

/**
 * **The learning curves' trees** (`--curves`): each depth and rate grown to the most of `counts`,
 * and each fit's trees as grown before the budget (6574cfa0d), unbounded, beside them; each read
 * at `counts`. Their rows are written under `ROWS`, a fit a file, where asked (`--rows`).
 */
export const CURVES = Object.freeze({
  settings: [2, 3, 4].flatMap((depth) => [.1, .2, .3].map((rate) => ({ depth, rate, rounds: 160 }))),
  unbounded: { "option-life-correction": { depth: 5, rate: .05, rounds: 300 }, "search-order-prior": { depth: 5, rate: .1, rounds: 200 },
    "fall-rate": { depth: 4, rate: .05, rounds: 200 }, "foe-movement": { depth: 5, rate: .075, rounds: 200 },
    "state-value": { depth: 4, rate: .03, rounds: 300 }, "walk-arrival-time": { depth: 4, rate: .05, rounds: 200 },
    "foe-pressure": { depth: 4, rate: .03, rounds: 300 } },
  counts: [5, 10, 20, 40, 80, 160],
});

/** The heap a curves worker or a refit holds, MB: a fit's rows, a dozen fits of them and the rows written. */
const CURVES_HEAP = 24_576;

/**
 * **A worker of the fits** (`fit-worker.mjs`, `options` its own): a thread, not a simulation's
 * lane (`simulationWorker`). A fit plays no bout, and the frontier search's bouts hold every lane
 * while it plays; so the fits run at once, beside them, before them in the machine's turn (the
 * lanes play below normal priority).
 */
const fitWorker = (options = {}) => new Worker(new URL("../research/minds/fit-worker.mjs", import.meta.url), options);

/**
 * **Where a refit keeps each fit's reading as it ends** (`fit-worker.mjs`'s `kept`), with what it
 * began on (`BEGUN`): its commit, its matchups, the time its rows were recorded by and its feature
 * sets. A refit begun again on the same commit and sets reads those matchups' rows by that time and
 * takes each reading kept, so one stopped part way goes on; a refit that ends clears it.
 */
const REFIT = join(dirname(READING), "refit"), BEGUN = join(REFIT, "begun.json");

/** Where the curves write each fit's rows (`--curves`). */
export const ROWS = join(ROOT, ".cache/rows");

/** The game's list of data versions (`VERSION_DATA`), written whole each time a version is made. */
export const VERSIONS = join(ROOT, "src/minds/catalog/data-versions.ts");

/**
 * **What a data version takes of a fit** (`fitOne`'s reading): `refit` where the refit reads better
 * than naive (its score above none); else `naive`, its naive predictor (a fit's `naive`, `fitsOf`),
 * where it makes one; else null, the asset in place. The assets in place are retired (the owner:
 * "at most the models should be a few KB"), so a compact form is taken over one whatever it scores:
 * the fights judge what a small loss held out costs.
 */
export function chosen({ refit, naive }) {
  if (refit.score > 0) return "refit";
  return naive ? "naive" : null;
}

/** **The text of the game's list of data versions** (`VERSIONS`) holding `stored`, each `key@version`, in order. */
/**
 * **A data version of the `assets` named, each `key@version`** (`writeVersion`), one a key: a fit's
 * refit read alone beside the assets in place, a version with one fit's back in place, or fits of
 * versions written apart played together, so a version that plays worse or better is read a fit
 * at a time.
 */
export function versionOf(assets, root = ROOT, list = VERSIONS) {
  const named = assets.map((one) => /^([a-z-]+)@([0-9a-f]{8})$/.exec(one) ?? one);
  const missing = named.filter((one) => typeof one === "string" || !existsSync(join(root, "assets/minds/versions", one[2], `${one[1]}.json`)));
  if (!named.length || missing.length) throw new Error(`no asset ${missing.map((one) => one[0] ?? one).join(", ") || "named"}`);
  const keys = named.map((one) => one[1]), twice = keys.find((key, k) => keys.indexOf(key) !== k);
  if (twice) throw new Error(`${twice} named twice`);
  return writeVersion(named.map(([, key, from]) => [key, JSON.parse(readFileSync(join(root, "assets/minds/versions", from, `${key}.json`), "utf8"))]), root, list);
}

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
    ...stored.length ? ["import { dataAsset } from \"../../core/data/asset.ts\";", "import { unpackedTrees } from \"../../core/data/heap-trees.ts\";"] : [],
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

// The feature sets the fits read (`--features`, `--prior`), each worker made with the env they are set in.
for (const [flag, env, words] of [["--features", "AUTO_RPG_STATE_SET", ["man", "body"]], ["--prior", "AUTO_RPG_PRIOR_SET", ["lines"]]]) {
  const at = process.argv[1] === fileURLToPath(import.meta.url) ? process.argv.indexOf(flag) : -1;
  if (at < 0) continue;
  const set = process.argv[at + 1];
  if (!words.includes(set)) throw new Error(`${flag} ${set}: ${words.join(" or ")}`);
  process.env[env] = set;
  process.argv.splice(at, 2);
}

// The rows read, those recorded by the time `--before` gives, where given.
const BEFORE = flagged("--before", (time) => {
  if (Number.isNaN(Date.parse(time))) throw new Error(`--before ${time}: an ISO time`);
  return new Date(time).toISOString();
});

/** The value `flag` gives (`read` of its word), taken from the arguments; undefined where none. */
function flagged(flag, read) {
  const at = process.argv[1] === fileURLToPath(import.meta.url) ? process.argv.indexOf(flag) : -1;
  return at < 0 ? undefined : read(process.argv.splice(at, 2)[1]);
}

// The fits a refit refits (`--fits`), and how each grows its trees over its own (`--grow`).
const ONLY = flagged("--fits", (words) => words.split(",")), GROW = flagged("--grow", (json) => JSON.parse(json));

if (process.argv[1] === fileURLToPath(import.meta.url) && process.argv.includes("--curves")) {
  const at = process.argv.indexOf("--curves"), keys = process.argv[at + 1].split(","), named = new Set(process.argv.slice(at + 2));
  const matchups = (await matchupsWhere((_, protocol) => protocol === "hub")).filter((one) => named.has(one.name));
  console.log(`learning curves of ${keys.join(", ")} on ${matchups.length} pairings of the hub's rated bouts${BEFORE ? `, their rows recorded by ${BEFORE}` : ""}; no budget`);
  const rows = named.delete("--rows");
  const jobs = keys.map((key) => ({ matchups, carry: CARRY, key, before: BEFORE, ...rows ? { rows: join(ROWS, `${key}.jsonl`) } : {}, curves: { counts: CURVES.counts,
    settings: [...CURVES.settings, ...CURVES.unbounded[key] ? [CURVES.unbounded[key]] : []] } }));
  // One fit at a time, each with the heap its rows take (a million roots and more); its settings fitted at once (`curvesOf`).
  const read = await workerJobs(jobs, { lanes: 1, create: () => fitWorker({ resourceLimits: { maxOldGenerationSizeMb: CURVES_HEAP } }), progress: told });
  const path = join(dirname(READING), "curves.json");
  writeFileSync(path, JSON.stringify({ at: new Date().toISOString(), commit: commitOf(), pairings: matchups.length,
    curves: keys.map((key, k) => ({ key, read: read[k].read })) }, null, 1) + "\n");
  console.log(`\nwritten to ${path}`);
  process.exit(0);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const write = process.argv.includes("--write"), from = BEFORE ?? new Date().toISOString();
  const named = new Set(process.argv.slice(2).filter((one) => one !== "--write")), hub = await matchupsWhere((_, protocol) => protocol === "hub");
  const sets = { write, state: process.env.AUTO_RPG_STATE_SET ?? null, prior: process.env.AUTO_RPG_PRIOR_SET ?? null, fits: ONLY ?? null, grow: GROW ?? null };
  const was = existsSync(BEGUN) ? JSON.parse(readFileSync(BEGUN, "utf8")) : null;
  const goesOn = was && was.commit === commitOf() && JSON.stringify(was.sets) === JSON.stringify(sets) && was.names.every((name) => hub.some((one) => one.name === name));
  const begun = goesOn ? was : { commit: commitOf(), names: hub.filter((one) => named.has(one.name)).map((one) => one.name), before: from, sets };
  if (!goesOn) {
    rmSync(REFIT, { recursive: true, force: true });
    mkdirSync(REFIT, { recursive: true });
    writeFileSync(BEGUN, JSON.stringify(begun, null, 1) + "\n");
  }
  const matchups = hub.filter((one) => begun.names.includes(one.name));
  if (!matchups.length) throw new Error(`none of the ${named.size} matchups named is the hub's in the record`);
  const fits = fitsOf({ carry: CARRY }).filter((fit) => !ONLY || ONLY.includes(fit.key));
  if (ONLY && fits.length !== ONLY.length) throw new Error(`--fits ${ONLY.join(",")}: ${fitsOf({ carry: CARRY }).map((fit) => fit.key).join(", ")}`);
  console.log(`reading ${fits.length} predictors on ${matchups.length} pairings of the hub's rated bouts recorded by ${begun.before}`
    + (goesOn ? `, going on with the refit begun then (${REFIT})` : ""));
  // Each fit in turn, reading the record on the machine's lanes (`statesOf`) and growing its trees on its threads (`boost`).
  const [{ reads }] = await workerJobs([{ matchups, carry: CARRY, keys: fits.map((fit) => fit.key), write: false, each: false, assets: write,
    before: begun.before, kept: REFIT, grow: GROW }],
    { lanes: 1, create: () => fitWorker({ resourceLimits: { maxOldGenerationSizeMb: CURVES_HEAP } }), progress: told });
  const read = reads.map((one) => ({ read: one }));
  const taken = fits.map((fit, k) => write ? chosen(read[k].read) : null);
  const assets = fits.flatMap((fit, k) => taken[k] ? [[fit.key, read[k].read.assets[taken[k]]]] : []);
  const version = assets.length ? writeVersion(assets) : null;
  if (write) console.log(version ? `\ndata version ${version}: ${fits.map((fit, k) => `${fit.key} ${taken[k] ?? "in place"}`).join(", ")}`
    : "\nno data version: no fit makes a refit or a naive form");
  const reading = { from, at: new Date().toISOString(), commit: commitOf(), pairings: matchups.length, carry: CARRY, version,
    predictors: fits.map((fit, k) => {
      const { assets: _, ...one } = read[k].read;
      return { key: fit.key, asset: fit.asset, ...one, ...write ? { taken: taken[k] } : {} };
    }) };
  mkdirSync(dirname(READING), { recursive: true });
  writeFileSync(READING, JSON.stringify(reading, null, 1) + "\n");
  rmSync(REFIT, { recursive: true, force: true });
  console.log(`\nwritten to ${READING}`);
  process.exit(0);
}
