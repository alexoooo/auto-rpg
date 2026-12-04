/**
 * What steadiness does to how the arena's bouts end: the core's bodies paired as the match pairs them
 * (`pairingsOf`: each against its mirror and the man, both ways round) at each starting gap, each
 * bout to its verdict or the cap in a world of its own on a worker (`bout-pool.mjs`), in three
 * tables.
 *
 *   node research/assist-sweep.mjs [--even 0,10,25,50,100,200] [--shapes "0.01,0.0052;0,0.0026;0.01,0"]
 *     [--uneven "25:0,25:10,50:25"] [--gaps 3,3.2,3.4,3.6,3.8,4,4.2,4.4,4.6,4.8,5] [--workers 14]
 *
 * - **Even**: both sides at the same steadiness, each per cent the rulebook's. A row is a cell:
 *   its bouts by ending, the bout time, the falls and the wounding blows for each minute of it, the
 *   share at the cap, and the mean assist given a side; then the falls a minute and the mean given
 *   of each model in each cell.
 * - **Shapes**: both sides at `SHAPE_STEADINESS` per cent, each per cent another force and moment
 *   (`DuelRecipe.steadinessPercent`: force in weights, moment in weight-metres), the same columns.
 * - **Uneven** (`more:less`): one side at the greater steadiness and the other at the lesser, each
 *   pairing both ways round: the share of decided bouts the side with more wins, and each side's
 *   falls a minute.
 *
 * A steadiness is a per cent of the body's weight (`AttributeSpec.steadiness`); a cell of the even and shapes tables is every
 * pairing at every gap, and of the uneven table twice that.
 */
import { parseArgs } from "node:util";
import { HUMANOID_MODELS } from "../src/core/bodies/models.ts";
import { pairingsOf } from "../src/evaluation/match/cases.ts";
import { SIDES } from "../src/game/arena/duel.ts";
import { BOUT_HARNESS } from "./bout.mjs";
import { playBouts } from "./bout-pool.mjs";
import { defaultLanes } from "../scripts/lanes.mjs";

/** The steadiness both sides have in the shapes table, %. */
const SHAPE_STEADINESS = 100;

const { values } = parseArgs({ options: {
  even: { type: "string", default: "0,10,25,50,100,200" },
  shapes: { type: "string", default: "0.01,0.0052;0,0.0026;0.01,0" },
  uneven: { type: "string", default: "25:0,25:10,50:25" },
  gaps: { type: "string", default: "3,3.2,3.4,3.6,3.8,4,4.2,4.4,4.6,4.8,5" },
  workers: { type: "string" },
} });
const list = (text, separator) => text.split(separator).map((part) => part.trim()).filter((part) => part !== "");
const gaps = list(values.gaps, ",").map(Number);
const even = list(values.even, ",").map(Number);
const shapes = list(values.shapes, ";").map((shape) => { const [force, moment] = shape.split(",").map(Number); return { force, moment }; });
const uneven = list(values.uneven, ",").map((pair) => { const [more, less] = pair.split(":").map(Number); return { more, less }; });

/** Every pairing at every gap with `extra` in its recipe, each job tagged with its `cell`. */
const jobs = [];
function cellOf(cell, extra) {
  for (const gap of gaps) for (const [left, right] of pairingsOf(HUMANOID_MODELS)) jobs.push({ cell, recipe: { left, right, gap, ...extra } });
}
even.forEach((steadiness, k) => cellOf(`even ${k}`, { steadiness: { left: steadiness, right: steadiness } }));
shapes.forEach((steadinessPercent, k) => cellOf(`shape ${k}`, { steadiness: { left: SHAPE_STEADINESS, right: SHAPE_STEADINESS }, steadinessPercent }));
uneven.forEach(({ more, less }, k) => {
  cellOf(`uneven ${k} left`, { steadiness: { left: more, right: less } });
  cellOf(`uneven ${k} right`, { steadiness: { left: less, right: more } });
});

const started = Date.now();
const played = await playBouts(jobs.map(({ recipe }) => ({ recipe })), Number(values.workers ?? defaultLanes()));
const rows = played.map((row, k) => ({ ...row, cell: jobs[k].cell }));
const rowsOf = (cell) => rows.filter((row) => row.cell === cell);
console.log(`${BOUT_HARNESS}; ${rows.length} bouts in ${((Date.now() - started) / 1000).toFixed(0)} s; ${pairingsOf(HUMANOID_MODELS).length} pairings at gaps of ${gaps.join(", ")} m, each to its verdict or the cap`);

const sum = (items, of) => items.reduce((total, item) => total + of(item), 0);
const minutesOf = (cellRows) => sum(cellRows, (row) => row.seconds) / 60;
const rate = (count, minutes) => minutes > 0 ? (count / minutes).toFixed(2) : "";
/** The mean a side was given over `cellRows`, [N, N m] as text: a side's mean, averaged over sides. */
const given = (cellRows, pick = () => true) => {
  const sides = cellRows.flatMap((row) => row.assist.filter((_, k) => pick(row, SIDES[k])));
  return sides.length ? [0, 1].map((part) => (sum(sides, (side) => side[part]) / sides.length).toFixed(1)) : ["", ""];
};
/** A cell's columns after its label: bouts by ending, time, rates, the cap's share, the mean given. */
function cellColumns(cellRows) {
  const minutes = minutesOf(cellRows), count = (is) => cellRows.filter(is).length;
  const fell = count((row) => row.ending === "fallen"), capped = count((row) => row.ending === "time" || row.ending === "none");
  const [force, moment] = given(cellRows);
  return `${cellRows.length} | ${fell} | ${cellRows.length - fell - capped} | ${capped} | ${(60 * minutes).toFixed(0)} | ${rate(sum(cellRows, (row) => row.fallen.length), minutes)} | ${rate(sum(cellRows, (row) => row.wounding), minutes)} | ${(100 * capped / cellRows.length).toFixed(0)} | ${force} | ${moment} |`;
}
const CELL_HEAD = "Bouts | End by a fall | By a wound | At the cap | Bout time, s | Falls a minute | Wounding blows a minute | At the cap, % | Mean given a side, N | Mean given, N m |";
const rule = (head) => head.split("|").slice(1, -1).map(() => "---").join("|");

if (even.length) {
  const head = `| Steadiness, % | ${CELL_HEAD}`;
  console.log(`\nEven: both sides at the same steadiness, each per cent the rulebook's.\n\n${head}\n|${rule(head)}|`);
  even.forEach((steadiness, k) => console.log(`| ${steadiness} | ${cellColumns(rowsOf(`even ${k}`))}`));
  const byModel = "| Steadiness, % | Model | Sides | Its bout time, s | Its falls | Its falls a minute | Mean given, N | Mean given, N m |";
  console.log(`\nEven, by model: a model's sides are every side it fought on, and its bout time those bouts' (a mirror counts twice).\n\n${byModel}\n|${rule(byModel)}|`);
  even.forEach((steadiness, k) => {
    for (const model of HUMANOID_MODELS) {
      const its = rowsOf(`even ${k}`).flatMap((row) => SIDES.filter((side) => row.recipe[side] === model).map((side) => ({ row, side })));
      const minutes = sum(its, ({ row }) => row.seconds) / 60, falls = its.filter(({ row, side }) => row.fallen.includes(side)).length;
      const [force, moment] = given(rowsOf(`even ${k}`), (row, side) => row.recipe[side] === model);
      console.log(`| ${steadiness} | ${model} | ${its.length} | ${(60 * minutes).toFixed(0)} | ${falls} | ${rate(falls, minutes)} | ${force} | ${moment} |`);
    }
  });
}

if (shapes.length) {
  const head = `| Steadiness, % | A per cent's force, weights | A per cent's moment, weight-metres | ${CELL_HEAD}`;
  console.log(`\nShapes: both sides at ${SHAPE_STEADINESS} %, each per cent another force and moment.\n\n${head}\n|${rule(head)}|`);
  shapes.forEach(({ force, moment }, k) => console.log(`| ${SHAPE_STEADINESS} | ${force} | ${moment} | ${cellColumns(rowsOf(`shape ${k}`))}`));
}

if (uneven.length) {
  const head = "| More, % | Less, % | Bouts | Decided | Won by the side with more | Its share of the decided, % | Falls a minute: the side with more | The side with less | At the cap | Mean given the side with more, N | N m | The side with less, N | N m |";
  console.log(`\nUneven: one side at the greater steadiness, each matchup both ways round.\n\n${head}\n|${rule(head)}|`);
  uneven.forEach(({ more, less }, k) => {
    const sided = SIDES.flatMap((side) => rowsOf(`uneven ${k} ${side}`).map((row) => ({ row, more: side, less: SIDES.find((other) => other !== side) })));
    const minutes = sum(sided, ({ row }) => row.seconds) / 60;
    const decided = sided.filter(({ row }) => row.winner !== null), won = decided.filter(({ row, more: side }) => row.winner === side).length;
    const falls = (which) => sided.filter((bout) => bout.row.fallen.includes(bout[which])).length;
    const capped = sided.filter(({ row }) => row.ending === "time" || row.ending === "none").length;
    const mean = (which) => [0, 1].map((part) => (sum(sided, (bout) => bout.row.assist[SIDES.indexOf(bout[which])][part]) / sided.length).toFixed(1));
    console.log(`| ${more} | ${less} | ${sided.length} | ${decided.length} | ${won} | ${decided.length ? (100 * won / decided.length).toFixed(0) : ""} | ${rate(falls("more"), minutes)} | ${rate(falls("less"), minutes)} | ${capped} | ${mean("more").join(" | ")} | ${mean("less").join(" | ")} |`);
  });
}
