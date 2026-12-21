/**
 * **What the fits read of one matchup, in a worker** (`statesOf`, `fits.mjs`, through
 * `workerJobs`; `rows.mjs`): a job is the matchup (`newestOf`'s) and the fits `asked`; it answers with its rows'
 * items and its bank's forks (`matchupRows`).
 */
import { parentPort } from "node:worker_threads";

await import("../../tests/harness/preload-data.mjs");
const { matchupRows } = await import("./rows.mjs");
parentPort.on("message", async ({ matchup, asked, before, skip, forks }) => {
  try { parentPort.postMessage({ result: await matchupRows(matchup, asked, before, { skip, forks }) }); }
  catch (error) { parentPort.postMessage({ error: error?.stack ?? String(error) }); }
});
