/**
 * **One of several boosted trees' fits at once** (`weightedSquaredEach`, `boosted-trees.mjs`): a
 * job is one `weightedSquared` fit, the rows shared with the others; it answers with the fit.
 */
import { parentPort } from "node:worker_threads";
import { weightedSquared } from "./boosted-trees.mjs";

parentPort.on("message", ({ B, F, edges, n, train, weight, y, options, threads }) => {
  try { parentPort.postMessage({ result: weightedSquared(B, F, edges, n, train, weight, y, options, threads) }); }
  catch (error) { parentPort.postMessage({ error: error?.stack ?? String(error) }); }
});
