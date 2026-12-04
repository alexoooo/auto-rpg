/**
 * **The measuring command's fits, each in a worker** (`measure.mjs`, through `workerJobs`): a job is
 * the fit `key` of the matchup of `ids` (`fitsOf`, each the tournament's subject), on the states of the record in `folder` that fit
 * alone reads (`statesOf`), run whole (`fitOne`). It answers with what the fit said, line by line,
 * and whether it was refused, for the command to say in its fits' order.
 */
import { parentPort } from "node:worker_threads";

await import("../../tests/harness/preload-data.mjs");
const { fitOne, fitsOf, statesOf } = await import("./fits.mjs");
const { EVALUATIONS } = await import("../../src/app/node/evaluation.ts");
parentPort.on("message", async ({ ids, folder, matchup, carry, key, write }) => {
  try {
    const fit = fitsOf(ids.map((id) => EVALUATIONS.tournament.subjects([id])[0]), { folder, matchup, carry }).find((one) => one.key === key);
    const lines = [], refused = await fitOne(fit, await statesOf(folder, [key]), { write, say: (line) => lines.push(line) });
    parentPort.postMessage({ result: { lines, refused } });
  } catch (error) { parentPort.postMessage({ error: error?.stack ?? String(error) }); }
});
