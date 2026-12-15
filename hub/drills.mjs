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
import { MOMENT_KINDS } from "../src/evaluation/feet.ts";

/** How near after a straight punch of its own begins a walk is asked for a moment `punched` to be kept before it, s. */
export const PUNCHED = 0.15;
/** How long after a walk is asked its punch is waited on to end, s: a blow's row is read as it ends, and a walk's may be read first. */
export const PUNCH_MOST = 1.5;

/**
 * **The kinds of moment a set keeps**: the feet's (`MOMENT_KINDS`, before a step's lift or a fall),
 * and `punched`, a walk asked mostly ahead within `PUNCHED` s after a straight punch of the
 * fighter's own began, kept `lead` before it is asked, read with the blows it has ended (`ends`,
 * `hub/lapses.mjs`): the Warrior's bouts held 16 walks a bout asked as a punch began, and the
 * push-off's lifted step went back off them, 0.1 of the walk asked, where his own went 0.06 on.
 */
export const KINDS = Object.freeze({
  ...MOMENT_KINDS,
  punched: {
    of: "walk", lead: 0.25,
    is: (walk, ends) => walk[3] > 0.5 * (walk[3] + walk[5] + walk[7])
      && ends.some((end) => /straight/.test(end[1]) && end[0] <= walk[0] + 1e-6 && walk[0] - end[0] <= PUNCHED),
  },
});

/** How often a bout is saved as it plays, s. */
export const EVERY = 0.25;
/** How long after a step's lift a fall counts as the end of a run it began, s. */
export const RUN = 2.5;
/** How long `moment` is played on, s: from its save, its kind's lead or more before its row (`KINDS`), past a run that row began. */
export const playedFor = (moment) => moment.lift - moment.time + RUN + 0.5;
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

/**
 * What each moment of a playing says, by name: whether it fell untouched and at all, its stubs, its
 * own steps landed sooner, and of each kind of `MOMENT_KINDS` it read (a playing before a kind was, none of
 * it) its runs to a fall begun and its steps, or its falls.
 */
const valuesOf1 = (played) => ({
  untouched: played.map((p) => p.fell && !p.fell[1] ? 1 : 0),
  fell: played.map((p) => p.fell ? 1 : 0),
  stubs: played.map((p) => p.stubs ?? 0),
  sooner: played.map((p) => p.sooner ?? 0),
  ...Object.fromEntries(Object.keys(MOMENT_KINDS).filter((kind) => played.every((p) => p.kinds[kind])).flatMap((kind) => [
    [`${kind} runs`, played.map((p) => p.kinds[kind][1])], [`${kind} steps`, played.map((p) => p.kinds[kind][0])],
  ])),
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
 * value both read (`valuesOf`) and its error over bouts (`clustered`): `{ <kind>: { moments, <value>: [moved, se] } }`.
 */
export function drillsBeside(moments, before, after) {
  const was = valuesOf(before), now = valuesOf(after);
  const moved = Object.fromEntries(Object.keys(was).filter((name) => name in now).map((name) => [name, now[name].map((v, k) => v - was[name][k])]));
  return Object.fromEntries(Object.entries(byKind(moments)).map(([kind, group]) => {
    const which = indicesOf(group);
    return [kind, { moments: which.length, ...Object.fromEntries(Object.entries(moved).map(([name, v]) => [name, clustered(moments, v, which)])) }];
  }));
}

/**
 * Whether `played`, a playing of `moments`, came to each kept row again, at its time (a step of its
 * kind lifting, or a fall of its kind beginning), or fell before it, the fall ending its play (a
 * moment kept as a fall began, the step it was kept before part of it): a replay of them, as kept.
 */
export const replays = (moments, played) => moments.every((moment, k) => {
  const at = moment.lift - moment.time, { fell, steps } = played[k], kind = MOMENT_KINDS[moment.kind];
  const came = kind?.of === "fall" ? fell && Math.abs(fell[0] - at) < 0.011 && kind.is(fell)
    : steps?.some(([name, lift]) => name === moment.kind && Math.abs(lift - at) < 0.011);
  return came || fell && fell[0] < at;
});

/**
 * **Where playing `after` of each of \`moments\` first parts from \`exact\`'s** (a playing that came to
 * every kept step again, with its own steps' lifts), s before the kept step's lift: the lift of the
 * swing it changed (the last both share before the first that differs), or the save's; null where
 * the two never part.
 */
export function partedAt(moments, exact, after) {
  return moments.map((moment, k) => {
    const e = exact[k].lifts, p = after[k].lifts;
    let i = 0;
    while (i < e.length && i < p.length && Math.abs(e[i] - p[i]) < 0.006) i++;
    if (i === e.length && i === p.length) return null;
    return round(moment.lift - moment.time - (i === 0 ? 0 : e[i - 1]));
  });
}

/** A null's lead before the kept row's time, s (\`Drilled.nudge\`): its save's for one nudged as it loaded, below 0 for one nudged as the step landed. */
const leadOf = (nudge) => { const at = Array.isArray(nudge) ? nudge[1] : "load"; return at === "load" ? Infinity : at === "landing" ? -Infinity : at === "step" ? 0 : at; };

/** The share of the draws nudged at a lead that still come to a moment's fall for it to have been decided by that lead (`decidedOf`). */
const KEPT = 0.5;
/** How far from a kept fall's time a draw's fall may begin and be the same fall, s (`keepsFall`). */
const SAME = 0.5;

/**
 * Whether `played`, a playing of `moment`, came to the fall its kept row stands for: for a kind of
 * fall, its first fall of that kind, begun within `SAME` of the kept fall's time; for a kind of
 * step, a fall within `RUN` after the kept step's lift (a run it began). A draw that stays up then,
 * or goes down another way or at another time, did not.
 */
function keepsFall(moment, played) {
  const at = moment.lift - moment.time, kind = MOMENT_KINDS[moment.kind], { fell } = played;
  if (!fell) return false;
  return kind?.of === "fall" ? kind.is(fell) && Math.abs(fell[0] - at) <= SAME : fell[0] >= at - 1e-9 && fell[0] - at <= RUN;
}

/**
 * **When each of `moments` was decided**, by `nulls` nudged at leads before its kept row (`leadOf`;
 * one nudged as it loaded, at its save's; the draws of nulls at one lead pooled): the longest lead
 * at which, and at every shorter lead, at least `KEPT` of the draws still came to the same fall
 * (`keepsFall`); null where the shortest lead's did not (a fall a nudge there undoes: decided after
 * it, or not at all). None where the nulls are at fewer than two leads before the row.
 */
export function decidedOf(moments, nulls) {
  const pooled = new Map();
  for (const n of nulls) { const lead = leadOf(n.nudge); if (lead >= 0) pooled.set(lead, [...pooled.get(lead) ?? [], ...n.draws]); }
  if (pooled.size < 2) return null;
  return moments.map((moment, k) => {
    const leads = [...pooled].map(([lead, draws]) => [lead === Infinity ? moment.lift - moment.time : lead, draws.filter((d) => keepsFall(moment, d[k])).length / draws.length]);
    leads.sort((a, b) => a[0] - b[0]);
    let decided = null;
    for (const [lead, kept] of leads) {
      if (kept < KEPT) break;
      decided = round(lead);
    }
    return decided;
  });
}

/** How many of `moments` were decided by each lead (`decidedOf`; `never`, none), by the kind of row each was kept before, and all; and each moment's. */
export function decidedRead(moments, nulls) {
  const decided = decidedOf(moments, nulls);
  if (!decided) return null;
  const tally = (which) => {
    const out = {};
    for (const k of which) { const at = decided[k] === null ? "never" : String(decided[k]); out[at] = (out[at] ?? 0) + 1; }
    return out;
  };
  return { ...Object.fromEntries(Object.entries(byKind(moments)).map(([kind, group]) => [kind, tally(indicesOf(group))])), moments: decided };
}

/**
 * **Playing \`after\` of \`moments\` set beside \`nulls\` where it parts from \`exact\`** (\`partedAt\`): each
 * moment beside the null nudged at or before where it parted (the least lead no less than its; one
 * that never parted, beside the null nudged latest), so a change that sends the play another way
 * before the fault is read against a play sent another way as early, never credited with the fault
 * it no longer passes. By the kind each moment was kept before, and all: how many parted at each
 * null's lead, and the mean change a moment of each value (\`valuesOf\`) and its error over bouts.
 * Null where \`exact\` or \`after\` kept no lifts, or there is no null.
 */
export function besideParted(moments, exact, nulls, after) {
  if (!nulls.length || !exact[0]?.lifts || !after[0]?.lifts) return null;
  const leads = nulls.map((one) => leadOf(one.nudge)), parted = partedAt(moments, exact, after);
  const order = leads.map((_, i) => i).sort((a, b) => leads[a] - leads[b]);
  const chosen = parted.map((lead) => lead === null ? order[0] : order.find((i) => leads[i] >= lead) ?? order.at(-1));
  const now = valuesOf([after]), was = nulls.map((one) => valuesOf(one.draws));
  const moved = Object.fromEntries(Object.keys(now).map((name) => [name, now[name].map((v, k) => v - was[chosen[k]][name][k])]));
  const named = (i) => String(leads[i] === Infinity ? "load" : leads[i] === -Infinity ? "landing" : leads[i]);
  return Object.fromEntries(Object.entries(byKind(moments)).map(([kind, group]) => {
    const which = indicesOf(group), at = {};
    for (const k of which) at[named(chosen[k])] = (at[named(chosen[k])] ?? 0) + 1;
    return [kind, { moments: which.length, nulls: at, ...Object.fromEntries(Object.entries(moved).map(([name, v]) => [name, clustered(moments, v, which)])) }];
  }));
}
