/**
 * **The measured pressure** (`PressureModel`, `src/minds/option/predictions/exchange/pressure-model.ts`;
 * `assets/minds/foe-pressure.json`): what a foe's fighting took from a body in bouts, as one model of
 * every pair of bodies the bouts hold, so a pair never fought together is read from the bouts each
 * body fought.
 *
 *   node research/minds/pressure-fit.mjs <bouts>... [--write]
 *
 * Each of `<bouts>` is a bout record `strike-bouts.mjs --save` wrote, or a directory of them. Each
 * decision of a side is a moment (`momentsOf`): the two `range` m apart centre to centre; what the
 * foe was doing as the side's mind read it then (`phase`, its decision row's last field,
 * `Engagement.foe`: the reading the mind prices by, `FoePhase`; a row with none is no moment); both
 * bodies as numbers; and the life the side lost (its pool's bar, a share of its full life: the drain
 * on a stalled bout is not in it) by each of `PRESSURE_HORIZONS` s after. Past the end of a bout a
 * body's life ended, its last bars hold; a moment whose last horizon is past the end of a bout that
 * ended otherwise is none, as is one within `UNSETTLED` s of either side's fall. Bouts are
 * empty-handed (a record's `held` `empty`); others are refused.
 *
 * The model is boosted trees a phase and a horizon (`fitPressure`): a phase's of its moments, and
 * `any` of all of them (the foe doing anything), so the Mind reads either; a phase of fewer than
 * `FEWEST` moments is not fitted, and the Mind prices it by its strikes' rate. One bout in five is
 * held out by a hash of its key, and each phase's error a horizon on them is said. `--write` puts the
 * model in the game's asset.
 */
import { readdirSync, statSync, writeFileSync } from "node:fs";
import { execSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import { savedBouts } from "../skills/strikes/bout-save.mjs";
import { playedOnce } from "../skills/profile-origin.mjs";
import { binned, binsOf, weightedSquaredEach } from "./boosted-trees.mjs";
import { scoreOf } from "./score.mjs";

await import("../../tests/harness/preload-data.mjs");
const { resolveCharacter } = await import("../../src/core/bodies/models.ts");
const { measuredBody } = await import("../../src/skills/framework/profile/measured-body.ts");
const { PRESSURE_FEATURES, pressureFeatures } = await import("../../src/minds/option/predictions/exchange/pressure-model.ts");

const OUT = "assets/minds/foe-pressure.json", SCRIPT = "research/minds/pressure-fit.mjs";
/** The seconds after a moment the life a struck body lost is read by, rising; the asset keeps them for the game to read. */
export const PRESSURE_HORIZONS = Object.freeze([.2, .5, .9, 1.65, 3, 6, 10, 20]);
/** How long a fall unsettles a fight, s: a moment this soon after either side's is none. */
const UNSETTLED = 3;
/** The fewest moments a phase is fitted from. */
const FEWEST = 200;
/** The trees: as many, as deep, at least so many moments a leaf, so shrunk, each on a share of the moments, each feature cut in up to so many bins. */
const TREES = Object.freeze({ rounds: 300, rate: .03, depth: 4, minLeaf: 100, lambda: 50, subsample: .5, colsample: 1, bins: 255 });

/** Whether a bout is held out of the fit: one in five, by a hash of its key. */
export function heldOut(key) { let h = 0; for (const c of key) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h % 5 === 0; }

/** The files `paths` name: each a file, or a directory's JSON files in order. */
export const filesOf = (paths) => paths.flatMap((path) => statSync(path).isDirectory() ? readdirSync(path).filter((name) => name.endsWith(".json")).sort().map((name) => `${path}/${name}`) : [path]);

/**
 * **The moments of the bouts in `files`**: each `{ striker, struck, range, phase, lost, held, bout }`,
 * the two bodies as numbers (`measuredBody`), the life lost by each horizon, and whether its bout is
 * held out; with the Minds that played them and how many bouts of each pair of bodies.
 */
export function momentsOf(files) {
  const moments = [], minds = [];
  const bouts = new Map();
  for (const file of files) for (const [key, record] of savedBouts(file)) {
    if (record.held !== "empty") throw new Error(`${file}: a bout with a body holding something (${key}); the model is of empty hands`);
    const pair = key.split(" ").slice(0, 2).sort().join(" v ");
    bouts.set(pair, (bouts.get(pair) ?? 0) + 1);
    minds.push(...record.played);
    const held = heldOut(key), falls = [...record.downs[0], ...record.downs[1]], ended = record.bars.some((bar) => bar <= 0);
    for (const i of [0, 1]) {
      const rows = record.decisions[i];
      const striker = measuredBody(resolveCharacter({ model: record.sides[1 - i].model }).spec), struck = measuredBody(resolveCharacter({ model: record.sides[i].model }).spec);
      /** The side's bar at `t`: its last decision's at or before it; past the bout's end, its last. */
      const barAt = (t) => { if (t >= record.seconds) return record.bars[i]; let bar = rows[0].life; for (const row of rows) { if (row.t > t) break; bar = row.life; } return bar; };
      for (const { t, apart: range, life: bar, foe: phase } of rows) {
        if (!ended && t + PRESSURE_HORIZONS.at(-1) > record.seconds || falls.some((at) => t >= at && t - at < UNSETTLED)) continue;
        // The foe's phase as the side sensed it (`Engagement.foe`); a moment that sensed none is not read.
        if (phase === null) continue;
        moments.push({ striker, struck, range, phase, lost: PRESSURE_HORIZONS.map((h) => Math.max(0, bar - barAt(t + h))), held, bout: key });
      }
    }
  }
  return { moments, minds: playedOnce(minds), bouts };
}

/**
 * **The moments of a fight-record row** (`record.mjs`; a hub's rated bout, `hub/play.mjs`), as
 * `momentsOf` reads a saved bout's: each root a moment of its side, the foe's phase as the side
 * read it (`reading.phase`), `range` the two apart centre to centre (`reading.apart`), the two
 * bodies as the row measured them (`sideBody`), and the life the side lost by each horizon after,
 * less what the end rules drained (`followed`, `drained`). As there, a moment past whose last
 * horizon the bout ended otherwise than by a life spent is none, as is one within `UNSETTLED` s of
 * either side's fall: the first root after a standing one that reads its body down.
 */
export function rowMomentsOf(row, sideBody, followed, drained) {
  const ended = row.lives.some(([, left, right]) => left <= 0 || right <= 0), falls = [];
  const was = { left: "standing", right: "standing" };
  for (const root of row.roots) {
    if (was[root.side] === "standing" && root.reading.posture !== "standing") falls.push(root.t);
    was[root.side] = root.reading.posture;
  }
  return row.roots.flatMap(({ side, t, reading }) => {
    if (!ended && t + PRESSURE_HORIZONS.at(-1) > row.end || falls.some((at) => t >= at && t - at < UNSETTLED) || !reading.phase) return [];
    const struck = sideBody(row.sides[side]), striker = sideBody(row.sides[side === "left" ? "right" : "left"]);
    return [{ striker, struck, range: reading.apart, phase: reading.phase, lost: PRESSURE_HORIZONS.map((h) => followed(row.lives, row.end, side, t, h, drained).taken) }];
  });
}

/**
 * **What a measured pressure already made reads of `moments` held out** (`phases`, as the asset
 * keeps them; `at(trees, x)` reads one, `treesAt`): each phase's held-out mean squared error and R²
 * a horizon, said through `say` as `fitPressure` says its own, so the two are read on the same moments.
 * It gives its `score` (`scoreOf`): its squared error over every held-out moment and horizon, each
 * read by its phase's model or else `any`'s, against a constant's, each horizon's held-out mean; and
 * the moments it read (`rows`).
 */
export function readPressure(phases, moments, at, say = console.log) {
  const held = moments.filter((one) => one.held), modelOf = (one) => phases[one.phase] ?? phases.any;
  let model = 0, naive = 0;
  PRESSURE_HORIZONS.forEach((_, k) => {
    const mean = held.reduce((sum, one) => sum + one.lost[k], 0) / held.length;
    for (const one of held) {
      const made = modelOf(one), read = made ? at(made.models[k], pressureFeatures(one.striker, one.struck, one.range)) : mean;
      model += (read - one.lost[k]) ** 2; naive += (mean - one.lost[k]) ** 2;
    }
  });
  for (const [phase, made] of Object.entries(phases)) {
    const rows = (phase === "any" ? moments : moments.filter((one) => one.phase === phase)).filter((one) => one.held);
    if (!rows.length) { say(`${phase}: none held out`); continue; }
    const idx = rows.map((_, i) => i), x = rows.map((one) => pressureFeatures(one.striker, one.struck, one.range));
    say(`${phase}: ${rows.length} held out; a horizon, mean squared error (R²): ${PRESSURE_HORIZONS.map((h, k) => {
      const pred = x.map((one) => at(made.models[k], one)), y = rows.map((one) => one.lost[k]);
      return `${h} s ${mse(idx, pred, y).toExponential(2)} (${r2(idx, pred, y).toFixed(3)})`;
    }).join(", ")}`);
  }
  return { score: scoreOf(model, naive), rows: held.length };
}

/**
 * **Fit each phase** of `moments` (`momentsOf`) of at least `FEWEST`, and `any` of them all: boosted
 * trees a horizon for the life lost by then. Says each one's held-out mean squared error and R²
 * through `say`. Gives each phase's ranges and trees, and how many moments were fitted and held out.
 */
export async function fitPressure(moments, say = console.log, trees = TREES) {
  const phases = {}, kinds = [...new Set(moments.map((one) => one.phase))].sort();
  for (const phase of [...kinds, "any"]) {
    const rows = phase === "any" ? moments : moments.filter((one) => one.phase === phase);
    if (rows.length < FEWEST) { say(`${phase}: ${rows.length} moments, fewer than ${FEWEST}: not fitted`); continue; }
    const F = PRESSURE_FEATURES.length, n = rows.length, X = new Float64Array(n * F), weight = new Float64Array(n).fill(1);
    rows.forEach((one, i) => X.set(pressureFeatures(one.striker, one.struck, one.range), i * F));
    const train = [], test = [];
    rows.forEach((one, i) => (one.held ? test : train).push(i));
    if (train.length === 0 || test.length === 0) { say(`${phase}: ${train.length} moments fitted and ${test.length} held out: not fitted`); continue; }
    const edges = binsOf(X, n, F, trees.bins), B = binned(X, n, F, edges);
    const ys = PRESSURE_HORIZONS.map((_, k) => Float64Array.from(rows, (one) => one.lost[k]));
    const fits = await weightedSquaredEach(B, F, edges, n, train, weight, ys, trees);
    say(`${phase}: ${train.length} moments fitted, ${test.length} held out; held out, a horizon, mean squared error (R²): ${PRESSURE_HORIZONS.map((h, k) => `${h} s ${mse(test, fits[k].pred, ys[k]).toExponential(2)} (${r2(test, fits[k].pred, ys[k]).toFixed(2)})`).join(", ")}`);
    const ranges = rows.reduce(([low, high], one) => [Math.min(low, round(one.range)), Math.max(high, round(one.range))], [Infinity, -Infinity]);
    phases[phase] = { ranges, models: fits.map(({ base, trees }) => ({ base, trees })) };
  }
  return { phases, fitted: moments.filter((one) => !one.held).length, held: moments.filter((one) => one.held).length };
}

const round = (x) => Number(x.toFixed(3));
/** The mean squared error of `pred` against `y` over the rows `idx`. */
function mse(idx, pred, y) { let se = 0; for (const i of idx) se += (pred[i] - y[i]) ** 2; return se / idx.length; }
/** The share of `y`'s spread over the rows `idx` that `pred` reads. */
function r2(idx, pred, y) { let m = 0; for (const i of idx) m += y[i]; m /= idx.length; let se = 0, st = 0; for (const i of idx) { se += (pred[i] - y[i]) ** 2; st += (y[i] - m) ** 2; } return 1 - se / st; }

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const write = process.argv.includes("--write"), paths = process.argv.slice(2).filter((arg) => arg !== "--write");
  if (!paths.length) throw new Error("usage: pressure-fit.mjs <bout record or directory>... [--write]");
  const { moments, minds, bouts } = momentsOf(filesOf(paths));
  const bodies = [...new Map(moments.flatMap((one) => [one.striker, one.struck]).map((body) => [JSON.stringify(body), body])).values()];
  const boutsSaid = [...bouts].map(([pair, n]) => `${n} of ${pair}`).join(", ");
  console.log(`${moments.length} moments from bouts ${boutsSaid}, the bodies ${bodies.map((body) => `${body.stature} m, ${body.mass} kg`).join("; ")}`);
  const { phases, fitted, held } = await fitPressure(moments);
  const commit = execSync("git rev-parse --short HEAD").toString().trim();
  const origin = `${SCRIPT} at ${commit}: ${fitted} moments fitted, ${held} held out, of empty-handed bouts (strike-bouts.mjs --save) ${boutsSaid}`;
  if (write) {
    writeFileSync(OUT, `${JSON.stringify({ origin, from: { minds }, bodies, horizons: PRESSURE_HORIZONS, features: PRESSURE_FEATURES, phases })}\n`);
    console.log(`wrote ${OUT}`);
  } else console.log(`not written (--write writes ${OUT})`);
}
