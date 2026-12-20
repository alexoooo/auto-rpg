/**
 * **The measuring command's fits, each in a worker** (`measure.mjs`, through `workerJobs`): a job is
 * the fit `key` (`fitsOf`), on the states of the record's `matchups` that fit alone reads
 * (`statesOf`), run whole (`fitOne`; each matchup read alone too unless `each` is false). It answers
 * with what the fit said, line by line, for the command to say in its fits' order, and what it read
 * (`read`: the asset in place's score and lines, the fit's, and, asked for `assets`, the fit and its
 * naive form as an asset holds them).
 */
import { parentPort } from "node:worker_threads";

await import("../../tests/harness/preload-data.mjs");
const { fitOne, fitsOf, statesOf } = await import("./fits.mjs");
parentPort.on("message", async ({ matchups, carry, key, write, each = true, assets = false }) => {
  try {
    const fit = fitsOf({ carry }).find((one) => one.key === key), lines = [];
    const read = await fitOne(fit, await statesOf(matchups, [key]), { write, each, assets, say: (line) => lines.push(line) });
    parentPort.postMessage({ result: { lines, read } });
  } catch (error) { parentPort.postMessage({ error: error?.stack ?? String(error) }); }
});
