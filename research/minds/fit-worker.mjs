/**
 * **The measuring command's fits, each in a worker** (`measure.mjs`, through `workerJobs`): a job is
 * the fit `key` (`fitsOf`), on the states of the record's `matchups` that fit alone reads
 * (`statesOf`), run whole (`fitOne`; each matchup read alone too unless `each` is false). It answers
 * with what the fit said, line by line, for the command to say in its fits' order (each line also
 * told as it is said, `{ progress }`, so a stall shows), and what it read
 * (`read`: the asset in place's score and lines, the fit's, and, asked for `assets`, the fit and its
 * naive form as an asset holds them). A job with `keys` in place of `key` runs those fits in turn,
 * each reading the record for itself alone (by `before`, where given, `statesOf`; every fit's rows at
 * once held 31 GB by half the hub's matchups), answering what each read in their order (`reads`);
 * given `kept`, a folder, each fit's reading is written there as it ends and one found there is
 * taken, not fitted again, so a refit stopped part way goes on; given `grow`, each grows its trees
 * so over its own (`fitOne`); given `strikers`, the strikes' fits read theirs alone (`fitsOf`). A
 * job with `curves` reads the fit's learning curves instead (`curvesOf`, its `settings` and
 * `counts`). Either, given `rows`, a folder, writes there the rows each fit reads (its `rows`), a
 * fit a file, one JSON object a line.
 */
import { closeSync, existsSync, mkdirSync, openSync, readFileSync, writeFileSync, writeSync } from "node:fs";
import { join } from "node:path";
import { parentPort } from "node:worker_threads";

await import("../../tests/harness/preload-data.mjs");
const { curvesOf, fitOne, fitsOf, statesOf } = await import("./fits.mjs");

/** Write the rows `fit` reads of `record` into the folder `rows`, where it is given and the fit gives them. */
function writeRows(fit, record, rows, say) {
  if (!rows || !fit.rows) return;
  const all = fit.rows(record), path = join(rows, `${fit.key}.jsonl`);
  mkdirSync(rows, { recursive: true });
  const file = openSync(path, "w");
  for (let at = 0; at < all.length; at += 10_000) writeSync(file, all.slice(at, at + 10_000).map((one) => JSON.stringify(one) + "\n").join(""));
  closeSync(file);
  say(`  ${all.length} rows written to ${path}`);
}

parentPort.on("message", async ({ matchups, key, keys, write, each = true, assets = false, curves, rows, before, kept, grow, strikers }) => {
  try {
    if (keys) {
      const lines = [], say = (line) => { lines.push(line); parentPort.postMessage({ progress: line }); }, fits = fitsOf({ strikers });
      const keptOf = (one) => kept && join(kept, `${one}.json`), found = (one) => kept && existsSync(keptOf(one));
      const left = keys.filter((one) => !found(one));
      if (left.length < keys.length) say(`\nkept from this refit before: ${keys.filter(found).join(", ")}`);
      const reads = [];
      for (const one of keys) {
        if (found(one)) { reads.push(JSON.parse(readFileSync(keptOf(one), "utf8"))); continue; }
        say(`\n${one}: reading ${matchups.length} matchups${before ? `, their rows recorded by ${before}` : ""}`);
        const record = await statesOf(matchups, [one], say, before);
        const fit = fits.find((fit) => fit.key === one), read = await fitOne(fit, record, { write, each, assets, say, grow });
        writeRows(fit, record, rows, say);
        if (kept) { mkdirSync(kept, { recursive: true }); writeFileSync(keptOf(one), JSON.stringify(read)); }
        reads.push(read);
      }
      return parentPort.postMessage({ result: { lines, reads } });
    }
    const fit = fitsOf().find((one) => one.key === key), lines = [];
    const say = (line) => { lines.push(line); parentPort.postMessage({ progress: line }); };
    say(`\n${key}: reading ${matchups.length} matchups`);
    const record = await statesOf(matchups, [key], say, before);
    if (!curves) return parentPort.postMessage({ result: { lines, read: await fitOne(fit, record, { write, each, assets, say }) } });
    say(`\n${fit.name}, held-out score by trees:`);
    const read = await curvesOf(fit, record, curves.settings, curves.counts, say);
    writeRows(fit, record, rows, say);
    parentPort.postMessage({ result: { lines, read } });
  } catch (error) { parentPort.postMessage({ error: error?.stack ?? String(error) }); }
});
