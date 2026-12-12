/**
 * **What a drill of kept moments reads** (`hub/moments.mjs` plays it; `hub/server.mjs` records
 * it): `drillRead`, a playing of a set's moments summed by the kind of step each was kept before;
 * `drillsBeside`, two playings of one set set side by side, moment by moment.
 *
 * Moments of one bout are not apart: a body that fell after one step of a bout is often the body
 * that fell after the next. So each error is over bouts (a fighter, its foe, the gap and its side),
 * each bout's moments summed (`clustered`), not over moments counted as apart.
 */
import { STEP_KINDS } from "../src/evaluation/feet.ts";

/** How often a bout is saved as it plays, s; and how long before a kept step's lift its moment's save is, at least, s. */
export const EVERY = 0.25, LEAD = 1;
/** How long after a step's lift a fall counts as the end of a run it began, s. */
export const RUN = 2.5;
/** How long a moment is played on, s: from its save, `LEAD` and more before its step, past a run that step began. */
export const SECONDS = LEAD + RUN + 0.5;

const round = (x) => Math.round(x * 1e4) / 1e4;
/** The bout moment `m` was kept from. */
const boutOf = (m) => `${m.opponent} ${m.gap} ${m.left ? "L" : "R"}`;

/**
 * The mean of `values` (a number a moment, `moments`' order) over the moments `which` (indices),
 * and its error over their bouts (`boutOf`): `[mean, se]`, se null under two bouts.
 */
function clustered(moments, values, which) {
  const n = which.length, mean = which.reduce((a, k) => a + values[k], 0) / n, sums = new Map();
  for (const k of which) { const bout = boutOf(moments[k]); sums.set(bout, (sums.get(bout) ?? 0) + values[k] - mean); }
  const g = sums.size, spread = [...sums.values()].reduce((a, s) => a + s * s, 0);
  return [round(mean), g < 2 ? null : round(Math.sqrt(spread * g / (g - 1)) / n)];
}

/** What each moment of a playing says, by name: whether it fell untouched and at all, its stubs, and of each of `STEP_KINDS` its runs to a fall begun and its steps. */
const valuesOf = (played) => ({
  untouched: played.map((p) => p.fell && !p.fell[1] ? 1 : 0),
  fell: played.map((p) => p.fell ? 1 : 0),
  stubs: played.map((p) => p.stubs ?? 0),
  ...Object.fromEntries(Object.keys(STEP_KINDS).flatMap((kind) => [[`${kind} runs`, played.map((p) => p.kinds[kind][1])], [`${kind} steps`, played.map((p) => p.kinds[kind][0])]])),
});

/** The moments of `moments` kept before each kind of step, by it, and all of them: indices. */
const byKind = (moments) => ({ all: moments.map((_, k) => k), ...Object.groupBy(moments.map((m, k) => ({ m, k })), ({ m }) => m.kind) });
const indicesOf = (group) => group.map((one) => typeof one === "number" ? one : one.k);

/**
 * **A playing of `moments`** (`played`, a reading a moment): by the kind of step each was kept
 * before, and all, how many moments, and the mean a moment of each value (`valuesOf`), each with
 * its error over bouts (`clustered`): `{ <kind>: { moments, <value>: [mean, se] } }`.
 */
export function drillRead(moments, played) {
  const values = valuesOf(played);
  return Object.fromEntries(Object.entries(byKind(moments)).map(([kind, group]) => {
    const which = indicesOf(group);
    return [kind, { moments: which.length, ...Object.fromEntries(Object.entries(values).map(([name, v]) => [name, clustered(moments, v, which)])) }];
  }));
}

/**
 * **Playing `after` of `moments` set beside playing `before`**, moment by moment: by the kind of
 * step each was kept before, and all, the mean change a moment of each value (`valuesOf`) and its
 * error over bouts (`clustered`): `{ <kind>: { moments, <value>: [moved, se] } }`.
 */
export function drillsBeside(moments, before, after) {
  const was = valuesOf(before), now = valuesOf(after);
  const moved = Object.fromEntries(Object.keys(was).map((name) => [name, now[name].map((v, k) => v - was[name][k])]));
  return Object.fromEntries(Object.entries(byKind(moments)).map(([kind, group]) => {
    const which = indicesOf(group);
    return [kind, { moments: which.length, ...Object.fromEntries(Object.entries(moved).map(([name, v]) => [name, clustered(moments, v, which)])) }];
  }));
}
