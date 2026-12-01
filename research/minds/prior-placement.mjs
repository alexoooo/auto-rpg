/**
 * **Where a body goes, as the action prior says, against where it went**: over a matchup's fight record (`record.mjs`), for each root of
 * a bout held out of the prior's fit (`HELD`, the measuring command's), where the body is `h` s on
 * (its own next root then, within `NEAR` s) against where each model puts it: standing; its velocity
 * kept for at most `carry` s (the tree's `carry`, as the foe is moved now); each Option it weighed
 * moved along linearly over its first step's seconds to where its likeliest end leaves it, then
 * standing, weighted by the prior's chances (`actionPrior`'s, of `--target`), by the prior's
 * likeliest alone, and by the Option the selection took (where it took one it weighed: what no
 * model of the foe can know; the Mind's own pick where an exploring play drew another). It plays nothing.
 *
 *   node research/minds/prior-placement.mjs <entrant> [<entrant>] [--target took] [--carry 0.5]
 *
 * It says each model's median, mean and 90th percentile error, m, at each of `HORIZONS` s.
 */
import { parseArgs } from "node:util";
import { readFileSync } from "node:fs";
import { folderOf, readingOf, rowsIn } from "./record.mjs";

/** The seconds on a place is read at; and how near a root must be to that time to stand for it, s. */
const HORIZONS = Object.freeze([0.5, 1]), NEAR = 0.06;
/** Where a recorded root's line holds each thing (`LINE`, `record.mjs`). */
const AT = Object.freeze({ option: 0, target: 1, open: 3, seconds: 4, dealt: 5, taken: 6, price: 7, x: 10, z: 11 });

const { values: flags, positionals } = parseArgs({ allowPositionals: true, options: { target: { type: "string", default: "took" }, carry: { type: "string", default: "0.5" } } });
if (positionals.length < 1 || positionals.length > 2) throw new Error("usage: node research/minds/prior-placement.mjs <entrant> [<entrant>] [--target took] [--carry 0.5]");
await import("../../tests/harness/preload-data.mjs");
const { priorChances, priorFeatures, validActionPrior } = await import("../../src/minds/option/predictions/action-prior.ts");
const prior = JSON.parse(readFileSync(new URL("../../assets/minds/action-prior.json", import.meta.url), "utf8"));
if (!validActionPrior(prior)) throw new Error("the action prior in place is no prior over today's features");
const model = prior.targets[flags.target], carry = Number(flags.carry);
if (!model) throw new Error(`the prior has no target ${flags.target}`);

/** The bouts held out of a fit: one condition in five, by a hash of its protocol and place (`measure.mjs`'s). */
const HELD = (bout) => { let h = 0; for (const c of bout) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h % 5 === 0; };
/** The root of `mine` (by time) nearest `t`, within `NEAR` s; none where none is. */
const rootAt = (mine, t) => {
  let lo = 0, hi = mine.length - 1;
  while (lo < hi) { const m = (lo + hi) >> 1; if (mine[m].t < t) lo = m + 1; else hi = m; }
  const best = [mine[lo - 1], mine[lo]].filter(Boolean).reduce((x, y) => Math.abs(y.t - t) < Math.abs(x.t - t) ? y : x);
  return Math.abs(best.t - t) <= NEAR ? best : null;
};
/** Where a line's Option has the body `h` s on from `at`: along to its end over its seconds, standing after; standing where it names no end. */
const along = (at, line, h) => {
  if (line[AT.x] == null || line[AT.z] == null) return at;
  const share = line[AT.seconds] > 0 ? Math.min(1, h / line[AT.seconds]) : 1;
  return [at[0] + share * (line[AT.x] - at[0]), at[1] + share * (line[AT.z] - at[1])];
};
const MODELS = ["standing", `velocity for ${carry} s`, "the prior's mean", "the prior's likeliest", "the Option taken"];
const errors = HORIZONS.map(() => MODELS.map(() => []));
let roots = 0;
const [a, b = a] = positionals;
for await (const row of rowsIn(folderOf([a, b]))) {
  if (!HELD(`${row.protocol}/${row.index}`)) continue;
  for (const side of ["left", "right"]) {
    const mine = row.roots.filter((root) => root.side === side);
    for (const root of mine) {
      if (root.lines.length < 2) continue;
      const reading = readingOf(root), at = reading.at, v = reading.velocity;
      const lines = root.lines.map((line) => ({ open: line[AT.open] === 1, seconds: line[AT.seconds], dealt: line[AT.dealt], taken: line[AT.taken], price: line[AT.price],
        where: line[AT.x] == null || line[AT.z] == null ? null : { x: line[AT.x], z: line[AT.z] } }));
      const chances = priorChances(model, priorFeatures(reading, lines)), likeliest = chances.indexOf(Math.max(...chances));
      const took = (root.chose ?? root.ran) ? root.lines.findIndex((line) => line[AT.option] === (root.chose ?? root.ran)[0] && line[AT.target] === (root.chose ?? root.ran)[1]) : -1;
      roots++;
      HORIZONS.forEach((h, k) => {
        const then = rootAt(mine, root.t + h);
        if (!then) return;
        const there = then.reading.at, err = (p) => Math.hypot(p[0] - there[0], p[1] - there[1]), kept = Math.min(h, carry);
        let mx = 0, mz = 0;
        root.lines.forEach((line, i) => { const p = along(at, line, h); mx += chances[i] * p[0]; mz += chances[i] * p[1]; });
        errors[k][0].push(err(at));
        errors[k][1].push(err([at[0] + v[0] * kept, at[1] + v[1] * kept]));
        errors[k][2].push(err([mx, mz]));
        errors[k][3].push(err(along(at, root.lines[likeliest], h)));
        if (took >= 0) errors[k][4].push(err(along(at, root.lines[took], h)));
      });
    }
  }
}
console.log(`where a body goes, over ${roots} roots of the held-out bouts of ${a === b ? `${a}'s mirror` : `${a} against ${b}`}, the prior's ${flags.target}:`);
const q = (sorted, p) => sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))];
HORIZONS.forEach((h, k) => {
  console.log(`  ${h} s on:`);
  MODELS.forEach((name, m) => {
    const e = errors[k][m].slice().sort((x, y) => x - y), mean = e.reduce((s, x) => s + x, 0) / e.length;
    console.log(`    ${name.padEnd(24)} ${String(e.length).padStart(7)} roots: median ${q(e, .5).toFixed(3)} m, mean ${mean.toFixed(3)}, 90th ${q(e, .9).toFixed(3)}`);
  });
});
