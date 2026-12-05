/**
 * **The measuring command's fits, each in a worker** (`measure.mjs`, through `workerJobs`): a job is
 * the fit `key` (`fitsOf`), on the states of the record's `matchups` that fit alone reads
 * (`statesOf`), run whole (`fitOne`). It answers with what the fit said, line by line, for the
 * command to say in its fits' order.
 */
import { parentPort } from "node:worker_threads";

await import("../../tests/harness/preload-data.mjs");
const { fitOne, fitsOf, statesOf } = await import("./fits.mjs");
parentPort.on("message", async ({ matchups, carry, key, write }) => {
  try {
    const fit = fitsOf({ carry }).find((one) => one.key === key), lines = [];
    await fitOne(fit, await statesOf(matchups, [key]), { write, say: (line) => lines.push(line) });
    parentPort.postMessage({ result: { lines } });
  } catch (error) { parentPort.postMessage({ error: error?.stack ?? String(error) }); }
});
