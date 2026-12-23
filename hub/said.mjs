/**
 * **What a fighter's Options said against what came of them** (`GET /lapses/<fighter>/options`):
 * each run of an Option in its recorded bouts, as its model priced it as the Mind took it beside
 * what truly happened till the Mind ran something else, both in one currency: the life dealt,
 * weighed as `TRADE`, less the life taken, and what the state value of one data version says
 * follows from where it left the two over the seconds left of its last horizon. So a price that is
 * wrong shows by Option, and by what of it is wrong, with no bout played: the life; where it said
 * the body would be; the seconds it said it would take.
 *
 * It leans on the state value being right in the mean where runs end, and reads only runs the
 * fighter's own Mind chose, begun standing. An Option run on to the horizon (open) is not read.
 *
 *   node hub/said.mjs <fighter id> --data <version>
 */
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { LINE, matchupsWhere, readingOf, RECORD, rowsIn } from "../research/minds/record.mjs";
import { featuresOf, fittedOver, stateSetOf } from "../src/minds/option/predictions/value/state-value.ts";
import { VERSION_DATA } from "../src/minds/catalog/data-versions.ts";

/** What a life dealt is worth to one taken, as the fighters' objective weighs it (`aggression`). */
const TRADE = 5;

/** The fewest runs an Option is read by. */
const FEWEST = 40;

/** Where a recorded root's line holds each thing. */
const AT = Object.freeze(Object.fromEntries(LINE.map((name, k) => [name, k])));

/** An Option's name without its limb, target or guards; a walk's by whether it goes to a strike's window. */
const kindOf = (name, line) => line[AT.kind] === "walk" ? name.includes("window") || name.includes("'s w") ? "walk to a window" : "walk elsewhere"
  : name.replace(/ (hand|foot)\.(left|right).*$| \(.*$/, "");

/** Whether a strike is on offer at `root`, one of the lines its Mind priced there. */
const strikeAt = (root) => root.lines.some((line) => Array.isArray(line) && line[AT.kind] === "strike");

/**
 * Each run `side` of the bout `row` made of an Option its lines price: its root, the root it is over
 * at, and its line. A Mind picks its walk anew at most decisions, so a walk goes on through the
 * walks that follow it straight on, till a strike comes on offer, what it walks for, or something else runs.
 */
export function* runsIn(row, side) {
  const roots = row.roots.filter((root) => root.side === side), begun = [], seen = new Set();
  for (const [k, root] of roots.entries()) {
    if (!Array.isArray(root.ran) || root.until == null) continue;
    const [option, target] = root.ran, run = `${option}/${root.until}`;
    if (seen.has(run)) continue;
    seen.add(run);
    begun.push({ k, root, option, line: root.lines.find((one) => Array.isArray(one) && one[AT.option] === option && one[AT.target] === Math.max(0, target ?? 0)) });
  }
  const walks = (run) => run?.line?.[AT.kind] === "walk";
  for (let i = 0; i < begun.length; i++) {
    const { k, root, option, line } = begun[i];
    if (!line || line[AT.open]) continue;
    const already = strikeAt(root);
    if (walks(begun[i])) while (walks(begun[i + 1]) && (already || !strikeAt(begun[i + 1].root))) i++;
    const { until } = begun[i].root, next = roots.slice(k + 1).find((one) => one.t >= until - 1e-6);
    if (next) yield { name: kindOf(row.options[option], line), root, next, line };
  }
}

/** The lives of the two at `t`, s, `[the side's, its foe's]`. */
const livesAt = (row, side, t) => {
  const [, left, right] = row.lives.findLast(([at]) => at <= t + 1e-6) ?? row.lives[0];
  return side === "left" ? [left, right] : [right, left];
};

/** **`runs`, each as said and as it came, priced with `value`** over its last horizon: by Option, the mean of each part, % of a life. */
export function saidBeside(runs, value) {
  const set = stateSetOf(value.features), span = value.horizons.at(-1), by = new Map();
  const after = (reading, seconds) => { const { dealt, taken } = fittedOver(value, featuresOf(reading, set), seconds); return TRADE * dealt - taken; };
  for (const { name, reading, end, line, seconds, dealt, taken } of runs) {
    const x = line[AT.x], z = line[AT.z], said = line[AT.seconds];
    if (reading.posture !== "standing" || x === null || Math.max(said, seconds) >= span) continue;
    const apart = Math.hypot(reading.foeAt[0] - x, reading.foeAt[1] - z);
    const there = { ...reading, at: [x, z], velocity: [0, 0], apart, range: reading.range + apart - reading.apart };
    const life = [TRADE * line[AT.dealt] - line[AT.taken], TRADE * dealt - taken], ends = [after(there, span), after(end, span)];
    const worth = [life[0] + after(there, span - said), life[1] + after(end, span - seconds)], from = after(reading, span);
    if (!by.has(name)) by.set(name, []);
    by.get(name).push({ off: worth[0] - worth[1], life: life[0] - life[1], end: ends[0] - ends[1],
      seconds: worth[0] - life[0] - ends[0] - (worth[1] - life[1] - ends[1]), said: worth[0] - from, came: worth[1] - from, saidSeconds: said, ranSeconds: seconds });
  }
  return [...by].filter(([, all]) => all.length >= FEWEST).sort(([, a], [, b]) => b.length - a.length).map(([option, all]) => {
    const mean = (key) => all.reduce((sum, one) => sum + one[key], 0) / all.length, off = mean("off"), percent = (x) => Math.round(1000 * x) / 10;
    const error = 2 * Math.sqrt(all.reduce((sum, one) => sum + (one.off - off) ** 2, 0)) / all.length;
    return { option, runs: all.length, off: percent(off), error: percent(error), life: percent(mean("life")), end: percent(mean("end")), seconds: percent(mean("seconds")),
      said: percent(mean("said")), came: percent(mean("came")), saidSeconds: Math.round(100 * mean("saidSeconds")) / 100, ranSeconds: Math.round(100 * mean("ranSeconds")) / 100 };
  });
}

/** Every run of `fighter`'s recorded hub bouts. */
async function runsOf(fighter) {
  const runs = [];
  for (const { name } of await matchupsWhere((ids, protocol) => protocol === "hub" && ids.includes(fighter)))
    for await (const row of rowsIn(join(RECORD, name))) for (const side of ["left", "right"]) {
      if (row.sides[side].entrant !== fighter) continue;
      for (const { name: option, root, next, line } of runsIn(row, side)) {
        const [own, foe] = livesAt(row, side, root.t), [ownThen, foeThen] = livesAt(row, side, next.t);
        runs.push({ name: option, line, reading: readingOf(root), end: readingOf(next), seconds: next.t - root.t, dealt: foe - foeThen, taken: own - ownThen });
      }
    }
  return runs;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { positionals: [fighter], values: { data } } = parseArgs({ allowPositionals: true, options: { data: { type: "string" } } });
  const value = VERSION_DATA[`state-value@${data}`];
  if (!fighter || !value) throw new Error("usage: node hub/said.mjs <fighter id> --data <version>, a data version that holds a state value");
  console.log(JSON.stringify(saidBeside(await runsOf(fighter), await value())));
}
