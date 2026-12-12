/**
 * **What a drill of kept moments reads** (`hub/moments.mjs` plays it; `hub/server.mjs` records
 * it): `drillRead`, a playing of a set's moments summed by the kind of step each was kept before;
 * `drillsBeside`, two playings of one set set side by side, moment by moment.
 *
 * A moment was kept because the fault came after it, so played on as it was it comes to the fault
 * every time; any change to the code makes the bout go another way from there, and one that no
 * longer passes the step it was kept for may come to the fault less however little the change
 * did. So a set's **null** (`NUDGE`) plays each moment on the code that kept it a few times, the
 * kept fighter's body given a velocity too small to matter, `NUDGE` m/s across the floor in another
 * direction each draw: it goes another way from there as a change makes it, and what it then comes
 * to is what a change is read against.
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
/**
 * The velocity a null's draw gives the kept fighter's body as its moment loads, m/s, across the
 * floor (`hub/moments.mjs`): every part of it alike, so it turns nothing; a thousandth of a walk's
 * pace, a millimetre over its moment, under anything a reading or a controller of it tells apart.
 */
export const NUDGE = 0.001;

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
const valuesOf1 = (played) => ({
  untouched: played.map((p) => p.fell && !p.fell[1] ? 1 : 0),
  fell: played.map((p) => p.fell ? 1 : 0),
  stubs: played.map((p) => p.stubs ?? 0),
  ...Object.fromEntries(Object.keys(STEP_KINDS).flatMap((kind) => [[`${kind} runs`, played.map((p) => p.kinds[kind][1])], [`${kind} steps`, played.map((p) => p.kinds[kind][0])]])),
});

/** What each moment of `playings` (one or more, a null's draws) says, by name: the mean of their values (`valuesOf1`). */
function valuesOf(playings) {
  const each = playings.map(valuesOf1);
  return Object.fromEntries(Object.keys(each[0]).map((name) => [name, each[0][name].map((_, k) => each.reduce((a, one) => a + one[name][k], 0) / each.length)]));
}

/** The moments of `moments` kept before each kind of step, by it, and all of them: indices. */
const byKind = (moments) => ({ all: moments.map((_, k) => k), ...Object.groupBy(moments.map((m, k) => ({ m, k })), ({ m }) => m.kind) });
const indicesOf = (group) => group.map((one) => typeof one === "number" ? one : one.k);

/**
 * **Playings of `moments`** (`playings`, each a reading a moment: one, or a null's draws): by the
 * kind of step each was kept before, and all, how many moments, and the mean a moment of each value
 * (`valuesOf`), each with its error over bouts (`clustered`): `{ <kind>: { moments, <value>: [mean, se] } }`.
 */
export function drillRead(moments, playings) {
  const values = valuesOf(playings);
  return Object.fromEntries(Object.entries(byKind(moments)).map(([kind, group]) => {
    const which = indicesOf(group);
    return [kind, { moments: which.length, ...Object.fromEntries(Object.entries(values).map(([name, v]) => [name, clustered(moments, v, which)])) }];
  }));
}

/**
 * **Playings `after` of `moments` set beside playings `before`** (each one, or a null's draws), moment
 * by moment: by the kind of step each was kept before, and all, the mean change a moment of each
 * value (`valuesOf`) and its error over bouts (`clustered`): `{ <kind>: { moments, <value>: [moved, se] } }`.
 */
export function drillsBeside(moments, before, after) {
  const was = valuesOf(before), now = valuesOf(after);
  const moved = Object.fromEntries(Object.keys(was).map((name) => [name, now[name].map((v, k) => v - was[name][k])]));
  return Object.fromEntries(Object.entries(byKind(moments)).map(([kind, group]) => {
    const which = indicesOf(group);
    return [kind, { moments: which.length, ...Object.fromEntries(Object.entries(moved).map(([name, v]) => [name, clustered(moments, v, which)])) }];
  }));
}
