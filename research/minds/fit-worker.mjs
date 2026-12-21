/**
 * **The measuring command's fits, each in a worker** (`measure.mjs`, through `workerJobs`): a job is
 * the fit `key` (`fitsOf`), on the states of the record's `matchups` that fit alone reads
 * (`statesOf`), run whole (`fitOne`; each matchup read alone too unless `each` is false). It answers
 * with what the fit said, line by line, for the command to say in its fits' order (each line also
 * told as it is said, `{ progress }`, so a stall shows), and what it read
 * (`read`: the asset in place's score and lines, the fit's, and, asked for `assets`, the fit and its
 * naive form as an asset holds them). A job with `keys` in place of `key` reads the record once for
 * all those fits and runs each in turn on it, answering what each read in their order (`reads`). A
 * job with `curves` reads the fit's learning curves instead
 * (`curvesOf`, its `settings` and `counts`) and what it reads by what an Option is (its `identity`),
 * and where given `rows` writes the rows the fit reads
 * (its `rows`) to that file, one JSON object a line.
 */
import { closeSync, mkdirSync, openSync, writeSync } from "node:fs";
import { dirname } from "node:path";
import { parentPort } from "node:worker_threads";

await import("../../tests/harness/preload-data.mjs");
const { curvesOf, fitOne, fitsOf, statesOf } = await import("./fits.mjs");
parentPort.on("message", async ({ matchups, carry, key, keys, write, each = true, assets = false, curves, rows }) => {
  try {
    if (keys) {
      const lines = [], say = (line) => { lines.push(line); parentPort.postMessage({ progress: line }); }, fits = fitsOf({ carry });
      say(`\nreading ${matchups.length} matchups once for ${keys.join(", ")}`);
      const record = await statesOf(matchups, keys, say), reads = [];
      for (const one of keys) reads.push(await fitOne(fits.find((fit) => fit.key === one), record, { write, each, assets, say }));
      return parentPort.postMessage({ result: { lines, reads } });
    }
    const fit = fitsOf({ carry }).find((one) => one.key === key), lines = [];
    const say = (line) => { lines.push(line); parentPort.postMessage({ progress: line }); };
    say(`\n${key}: reading ${matchups.length} matchups`);
    const record = await statesOf(matchups, [key], say);
    if (!curves) return parentPort.postMessage({ result: { lines, read: await fitOne(fit, record, { write, each, assets, say }) } });
    say(`\n${fit.name}, held-out score by trees:`);
    const read = await curvesOf(fit, record, curves.settings, curves.counts, say, { carry });
    await fit.identity?.(record, say);
    if (rows && fit.rows) {
      const all = fit.rows(record);
      mkdirSync(dirname(rows), { recursive: true });
      const file = openSync(rows, "w");
      for (let at = 0; at < all.length; at += 10_000) writeSync(file, all.slice(at, at + 10_000).map((one) => JSON.stringify(one) + "\n").join(""));
      closeSync(file);
      say(`  ${all.length} rows written to ${rows}`);
    }
    parentPort.postMessage({ result: { lines, read } });
  } catch (error) { parentPort.postMessage({ error: error?.stack ?? String(error) }); }
});
