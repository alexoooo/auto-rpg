/**
 * **Each predictor's error on the hub's rows** (`hub/server.mjs`'s `POST /predictors` runs it):
 * the matchups of the fight record its rated bouts wrote (`hub/play.mjs`'s `trace`), each folder
 * named by an argument, read by every fit of the measuring command (`fitsOf`, each in a worker,
 * `fit-worker.mjs`): what the asset in place reads of their held-out bouts beside what a refit of
 * the rest reaches on the same ones, never written. It writes the reading to `READING` and says it.
 *
 *   node hub/predictors.mjs <matchup folder>...
 */
import { mkdirSync, writeFileSync } from "node:fs";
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

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const named = new Set(process.argv.slice(2)), from = new Date().toISOString();
  const matchups = (await matchupsWhere((_, protocol) => protocol === "hub")).filter((one) => named.has(one.name));
  if (!matchups.length) throw new Error(`none of the ${named.size} matchups named is the hub's in the record`);
  const fits = fitsOf({ carry: CARRY });
  console.log(`reading ${fits.length} predictors on ${matchups.length} pairings of the hub's rated bouts`);
  const read = await workerJobs(fits.map((fit) => ({ matchups, carry: CARRY, key: fit.key, write: false, each: false })),
    { lanes: Math.min(fits.length, defaultLanes()), create: (signal) => simulationWorker(new URL("../research/minds/fit-worker.mjs", import.meta.url), { signal }) });
  for (const { lines } of read) for (const line of lines) console.log(line);
  const reading = { from, at: new Date().toISOString(), commit: commitOf(), pairings: matchups.length, carry: CARRY,
    predictors: fits.map((fit, k) => ({ key: fit.key, asset: fit.asset, inPlace: read[k].read.inPlace, refit: read[k].read.fitted })) };
  mkdirSync(dirname(READING), { recursive: true });
  writeFileSync(READING, JSON.stringify(reading, null, 1) + "\n");
  console.log(`\nwritten to ${READING}`);
  process.exit(0);
}
