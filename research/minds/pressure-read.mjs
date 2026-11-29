/**
 * **What the foe deals, as the Mind prices it, against what he dealt** (the measured-mind plan's
 * step 9, read first on what exists): over a matchup's fight record (`record.mjs`), for each root
 * of a bout held out of the fits (`HELD`, the measuring command's) where the body stands, the life
 * the Option it ran priced it as taking (`taken`, its model's: the blow coming and the foe's
 * pressure over its seconds) spread evenly over those seconds, against the life it took by blows
 * over the next `h` s (`followed`, the drain aside), for each of `HORIZONS`, its own seconds among them. Beside it, the fitted
 * value's own reading of what is taken over 3 s (`assets/minds/fitted-value.json`), which reads
 * the state and not the Option. It plays nothing.
 *
 *   node research/minds/pressure-read.mjs <entrant> [<entrant>]
 *
 * It says, by the kind of Option run, the roots read, the mean priced and taken (bias), the mean
 * absolute error and the correlation of priced with taken.
 */
import { readFileSync } from "node:fs";
import { folderOf, readingOf, rowsIn } from "./record.mjs";
import { followed } from "./value-fit.mjs";

/** The seconds each is read over: a fixed few, and the Option's own (`OWN`, at most 3 s). */
const OWN = 0, HORIZONS = Object.freeze([OWN, 1, 3]);
/** Where a recorded root's line holds each thing (`LINE`, `record.mjs`). */
const AT = Object.freeze({ option: 0, target: 1, kind: 2, seconds: 4, taken: 6 });

const positionals = process.argv.slice(2);
if (positionals.length < 1 || positionals.length > 2) throw new Error("usage: node research/minds/pressure-read.mjs <entrant> [<entrant>]");
await import("../../tests/harness/preload-data.mjs");
const { featuresOf } = await import("../../src/minds/option/predictions/value/fitted-value.ts");
const { treesAt } = await import("../../src/minds/option/predictions/value/boosted-trees.ts");
const { drainOf, GAME_ENDS } = await import("../../src/game/arena/end-rule.ts");
const value = JSON.parse(readFileSync(new URL("../../assets/minds/fitted-value.json", import.meta.url), "utf8"));
const at3 = value.horizons.indexOf(3), drained = drainOf(GAME_ENDS);

/** The bouts held out of a fit: one condition in five, by a hash of its protocol and place (`measure.mjs`'s). */
const HELD = (bout) => { let h = 0; for (const c of bout) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h % 5 === 0; };
const cells = new Map();
const add = (key, h, priced, taken) => {
  const one = (cells.get(key) ?? cells.set(key, HORIZONS.map(() => ({ n: 0, p: 0, t: 0, pp: 0, tt: 0, pt: 0, abs: 0 }))).get(key))[h]; one.n++; one.p += priced; one.t += taken; one.pp += priced * priced; one.tt += taken * taken; one.pt += priced * taken; one.abs += Math.abs(priced - taken);
};
const [a, b = a] = positionals;
for await (const row of rowsIn(folderOf([a, b]))) {
  if (!HELD(`${row.protocol}/${row.index}`)) continue;
  for (const root of row.roots) {
    if (!root.ran || root.reading.down) continue;
    const line = root.lines.find((l) => l[AT.option] === root.ran[0] && l[AT.target] === root.ran[1]);
    if (!line || !(line[AT.seconds] > 0)) continue;
    const fitted = at3 >= 0 ? treesAt(value.models[at3].taken, featuresOf(readingOf(root))) : NaN;
    HORIZONS.forEach((h, k) => {
      const over = h === OWN ? Math.min(3, line[AT.seconds]) : h, taken = followed(row.lives, row.end, root.side, root.t, over, drained).taken, priced = line[AT.taken] * Math.min(1, over / line[AT.seconds]);
      for (const key of [line[AT.kind], "every kind"]) add(key, k, priced, taken);
      if (h === 3 && Number.isFinite(fitted)) add("the fitted value (every kind)", k, fitted, taken);
    });
  }
}
console.log(`what a standing body took against what its Option priced it as taking, over the held-out bouts of ${a === b ? `${a}'s mirror` : `${a} against ${b}`}:`);
for (const [key, byH] of [...cells].sort()) byH.forEach((c, k) => {
  if (c.n < 50) return;
  const mp = c.p / c.n, mt = c.t / c.n, cov = c.pt / c.n - mp * mt, r = cov / Math.sqrt((c.pp / c.n - mp * mp) * (c.tt / c.n - mt * mt));
  console.log(`  ${key.padEnd(30)} ${HORIZONS[k] === OWN ? "its own" : `${HORIZONS[k]} s`}: ${String(c.n).padStart(7)} roots, priced ${mp.toFixed(4)} taken ${mt.toFixed(4)}, mean error ${(c.abs / c.n).toFixed(4)}, correlation ${r.toFixed(3)}`);
});
