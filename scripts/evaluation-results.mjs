/** An evaluation's results as its file keeps them (`assets/evaluations/<id>.bin`, `src/evaluation/results.ts`). */
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { NO_RESULTS, resultsKept } from "../src/evaluation/results.ts";
import { readData, writeData } from "./data-file.mjs";

const pathOf = (id) => fileURLToPath(new URL(`../assets/evaluations/${id}.bin`, import.meta.url));

/** Evaluation `id`'s results; none where it keeps no file. */
export const resultsOf = (id) => existsSync(pathOf(id)) ? readData(pathOf(id)) : NO_RESULTS;

/** Keep `results` as evaluation `id`'s. */
export function writeResults(id, results) {
  writeData(pathOf(id), resultsKept(results));
}
