/**
 * **One setting of a fit's learning curves, in a worker** (`curvesOf`, `fits.mjs`, through
 * `workerJobs`): a job is the fit `key` (`fitsOf`), its rows as it
 * lays them out (`laid`, shared, not copied) and what the record says of itself (`about`), its
 * trees grown as `grow` asks on `threads` threads; it answers with what they read held out and the
 * asset's bytes at each of `counts` (`curveOf`).
 */
import { parentPort } from "node:worker_threads";

await import("../../tests/harness/preload-data.mjs");
const { curveOf, fitsOf } = await import("./fits.mjs");
parentPort.on("message", async ({ key, laid, about, grow, counts, threads }) => {
  try { parentPort.postMessage({ result: await curveOf(fitsOf().find((one) => one.key === key), null, grow, counts, { laid, about, threads }) }); }
  catch (error) { parentPort.postMessage({ error: error?.stack ?? String(error) }); }
});
