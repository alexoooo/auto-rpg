/**
 * **How a study decides** (`study`): where it stands after each fact, and what to do next. It is all
 * arithmetic on the facts, and plays nothing itself.
 *
 * Every set mixes all the open hypotheses. A hypothesis is first screened: it is refuted as soon as
 * its readings show it harms or does not do what it said, and picked once they read well. Picked, it is
 * confirmed: only starts played after that count, so the luck that got it picked does not.
 * It is kept for any figure of the goal's it surely betters and none it surely worsens past what is let pass (`helps`): `worth`
 * says only how small a gain is looked for, not how small a one is had.
 */
import type { Difference, Goal, Hypothesis, MixedSet, Outcome, Play, Settings, Step, StudyFact, Workflow } from "./model.ts";

/** How many starts a set plays: a multiple of what balances `MOST` changes. A study decides only between sets. */
export const SET = 96;
/** The most hypotheses open at once. */
export const MOST = 16;
/** How many starts show the best fighter as he is, before ideas are asked for. */
export const LOOK = 48;
/** The normal quantile of a two-sided 95% interval. */
const Z95 = 1.96;
/** That of a 99% one: what refutes a hypothesis before its starts are all in, as it is looked at after every set. */
const Z99 = 2.576;
/** An effect this many standard errors wide is found 4 times in 5 by a 95% interval that leaves out zero. */
const FOUND = 2.8;

/** A hypothesis that is not closed, and the starts that count for it. */
export interface Open {
  readonly hypothesis: Hypothesis;
  readonly picked: boolean;
  /** The sets that count: all it was in, or once it is picked, those since. */
  readonly sets: readonly (readonly Play[])[];
}

/** A closed hypothesis, as its fact has it. */
export interface Closed {
  readonly hypothesis: Hypothesis;
  readonly outcome: Outcome;
  readonly why: string;
  readonly gain: Difference | null;
  readonly mechanism: Difference | null;
}

/** **Where a study stands.** */
export interface StudyState {
  readonly goal: Goal | null;
  /** The goal's fighter with every confirmed change made. */
  readonly best: Settings;
  readonly open: readonly Open[];
  readonly closed: readonly Closed[];
  /** Every set played, in order. */
  readonly sets: readonly (readonly Play[])[];
  /** The plays of the best fighter as he is now, once there are any. */
  readonly look: readonly Play[] | null;
  readonly hours: number;
  readonly ended: { readonly met: boolean; readonly why: string } | null;
}

const mean = (values: readonly number[]): number => values.reduce((sum, value) => sum + value, 0) / values.length;

/** What `figure` read in `play`. A figure that is missing is a defect: every play is read for all of its contest's. */
function read(play: Play, figure: string): number {
  const value = play.figures[figure];
  if (value === undefined || !Number.isFinite(value)) throw new Error(`start ${play.start} has no ${figure}`);
  return value;
}

/** The names of the changes that are on in some start of `set`. */
const mixed = (set: readonly Play[]): string[] => [...new Set(set.flatMap((play) => play.on))];

/** What `figure` moved by in `set` with change `id` on. */
function moved(set: readonly Play[], id: string, figure: string): number {
  const side = (on: boolean) => mean(set.filter((play) => play.on.includes(id) === on).map((play) => read(play, figure)));
  return side(true) - side(false);
}

/** How far a start's `figure` lies from what the changes on in it account for: the chance in one start, over all of `sets`. */
export function spread(sets: readonly (readonly Play[])[], figure: string): number {
  let squares = 0;
  let free = 0;
  for (const set of sets) {
    const middle = mean(set.map((play) => read(play, figure)));
    const changes = mixed(set).map((id) => ({ id, by: moved(set, id, figure) }));
    for (const play of set) {
      const told = changes.reduce((sum, { id, by }) => sum + (play.on.includes(id) ? by / 2 : -by / 2), middle);
      squares += (read(play, figure) - told) ** 2;
    }
    free += set.length - 1 - changes.length;
  }
  return Math.sqrt(squares / free);
}

/** What `figure` moved by with change `id` on, over all of `sets`, each start counted alike; `sure`, its interval's normal quantile. */
export function difference(sets: readonly (readonly Play[])[], id: string, figure: string, sure = Z95): Difference {
  const starts = sets.reduce((sum, set) => sum + set.length, 0);
  const value = sets.reduce((sum, set) => sum + set.length * moved(set, id, figure), 0) / starts;
  const wide = sure * 2 * spread(sets, figure) / Math.sqrt(starts);
  return { value, low: value - wide, high: value + wide, starts };
}

/** `one` with up as better, whichever way is. */
const turned = (one: Difference, better: "higher" | "lower"): Difference =>
  better === "higher" ? one : { value: -one.value, low: -one.high, high: -one.low, starts: one.starts };

/** How many starts find a gain of the goal's `worth` 4 times in 5, in whole sets. */
export function needed(goal: Goal, sets: readonly (readonly Play[])[]): number {
  const starts = (2 * FOUND * spread(sets, goal.figure) / goal.worth) ** 2;
  return SET * Math.max(1, Math.ceil(starts / SET));
}

const said = (value: number): number => +value.toFixed(3);

/** The figures `one` surely betters, the deciding one or a guard's, or none where it surely worsens one past what is let pass. */
function helps(goal: Goal, { hypothesis: { id }, sets }: Open): string[] {
  const held = { ...goal.guards, [goal.figure]: { better: goal.better, allow: 0 } };
  const all = Object.entries(held)
    .map(([figure, { better, allow }]) => ({ figure, allow, by: turned(difference(sets, id, figure), better) }));
  return all.some(({ allow, by }) => by.high < -allow) ? [] : all.filter(({ by }) => by.low > 0).map(({ figure }) => figure);
}

/** Why the readings of `one` show it harms or does not do what it said, by intervals of quantile `sure`, or null while they do not. */
function against(goal: Goal, { hypothesis: { id, mechanism }, sets }: Open, sure: number): string | null {
  for (const [figure, { better, allow }] of Object.entries(goal.guards)) {
    const guard = turned(difference(sets, id, figure, sure), better);
    if (guard.high < -allow) return `${figure} gets worse by ${said(-guard.value)}, surely more than the ${allow} let pass`;
  }
  const did = turned(difference(sets, id, mechanism.figure, sure), mechanism.change > 0 ? "higher" : "lower");
  if (did.low <= 0 && did.high < Math.abs(mechanism.change))
    return `it does not do what it said: ${mechanism.figure} was to move by ${mechanism.change}, and that is ruled out`;
  const gain = turned(difference(sets, id, goal.figure, sure), goal.better);
  return gain.high < 0 ? `${goal.figure} gets worse, by ${said(-gain.high)} or more` : null;
}

/** `one` closed. */
export function closing(state: StudyState, goal: Goal, one: Open, outcome: Outcome, why: string, best = state.best): StudyFact {
  const { id, mechanism } = one.hypothesis;
  const told = (figure: string) => one.sets.length > 0 ? difference(one.sets, id, figure) : null;
  return { type: "closed", hypothesis: id, outcome, why, gain: told(goal.figure), mechanism: told(mechanism.figure), best };
}

/** `fighter` with `change` made, as the contest makes it. */
type Change = (fighter: Settings, change: Settings) => Settings;

/** What the sets so far decide of `one`, whose gain takes `most` starts to find, or null while it is played on. */
function decided(state: StudyState, goal: Goal, one: Open, most: number, changed: Change): StudyFact | null {
  const raw = difference(one.sets, one.hypothesis.id, goal.figure);
  const gain = turned(raw, goal.better);
  const enough = gain.starts >= most;
  const good = helps(goal, one);
  const fault = good.length > 0 ? null : against(goal, one, enough ? Z95 : Z99);
  if (fault !== null) return closing(state, goal, one, "refuted", fault);
  const atMost = turned(difference(one.sets, one.hypothesis.id, goal.figure, enough ? Z95 : Z99), goal.better).high;
  if (good.length === 0 && atMost < goal.worth) {
    const why = `its gain is at most ${said(atMost)}, too small to look for by a worth of ${goal.worth}`;
    return closing(state, goal, one, "unresolved", why);
  }
  if (!one.picked) {
    if (good.length > 0 || enough && gain.value >= goal.worth / 2) return { type: "picked", hypothesis: one.hypothesis.id, gain: raw };
    if (!enough) return null;
    return closing(state, goal, one, "unresolved", "it reads under half of what is worth having, and more is not ruled out");
  }
  // Read for a gain once, when all its starts are in: looked at after every set, luck would pass it sooner or later.
  if (!enough) return null;
  if (good.length === 0) {
    return closing(state, goal, one, "unresolved", "on new starts no gain is shown, and one worth having is not ruled out");
  }
  const best = changed(state.best, one.hypothesis.change);
  return closing(state, goal, one, "confirmed", `better on starts played since it was picked: ${good.join(", ")}`, best);
}

/** The first start no set of the study has played. */
export const unused = (goal: Goal, sets: readonly (readonly Play[])[]): number =>
  sets.reduce((most, set) => Math.max(most, ...set.map(({ start }) => start + 1)), goal.from);

/** A set of `count` starts not played before, with `open` mixed over the best fighter. */
function mixing({ best, sets }: StudyState, goal: Goal, open: readonly Open[], count: number): MixedSet {
  const from = unused(goal, sets);
  return { fighter: best, changes: Object.fromEntries(open.map(({ hypothesis: { id, change } }) => [id, change])),
    starts: Array.from({ length: count }, (_, k) => from + k) };
}

/** Whether `value` is as good as `goal`'s target. */
const reached = ({ target, better }: Goal, value: number): boolean =>
  target !== null && (better === "higher" ? value >= target : value <= target);

/** What is asked of whoever proposes, and what the study can still afford. */
function wanted(goal: Goal, sets: readonly (readonly Play[])[], hours: number): string {
  const starts = sets.reduce((sum, set) => sum + set.length, 0);
  const most = needed(goal, sets);
  const left = goal.hours - hours;
  const afford = hours > 0 ? `. The ${left.toFixed(1)} hours left play about ${Math.floor(left * starts / hours)}` : "";
  return `hypotheses, several at once: to screen them takes up to ${most} starts and to confirm them as many again, `
    + `however many share those${afford}`;
}

function next(state: StudyState, changed: Change): Step<StudyFact> {
  const { goal, open, sets, look, ended } = state;
  if (ended !== null) return { kind: "done", why: ended.why };
  if (goal === null) return { kind: "ask", what: "a goal" };
  const over = (met: boolean, why: string): StudyFact => ({ type: "ended", met, why });
  const facts: StudyFact[] = [];
  const played = open.filter((one) => one.sets.length > 0);
  const most = played.length > 0 ? needed(goal, sets) : 0;
  // One confirmed at a time: the next is laid over a best that has it.
  for (const one of played) {
    const fact = decided(state, goal, one, most, changed);
    if (fact !== null) facts.push(fact);
    if (fact?.type === "closed" && fact.outcome === "confirmed") return { kind: "record", facts: [fact] };
  }
  if (facts.length > 0) return { kind: "record", facts };
  if (look !== null && open.length === 0) {
    const now = mean(look.map((play) => read(play, goal.figure)));
    if (reached(goal, now)) {
      const why = `${goal.figure} reads ${now.toFixed(2)} over ${look.length} starts, for a target of ${goal.target}`;
      return { kind: "record", facts: [over(true, why)] };
    }
  }
  if (state.hours >= goal.hours) {
    const left = open.map((one) => closing(state, goal, one, "unresolved", "the study's hours were spent first"));
    return { kind: "record", facts: [...left, over(false, `its ${goal.hours} machine hours are spent`)] };
  }
  if (open.length > 0) {
    return { kind: "play", set: mixing(state, goal, open, SET), why: `${open.length} hypotheses, each on in half the starts` };
  }
  if (look === null) {
    return { kind: "play", set: mixing(state, goal, [], LOOK), why: "the best fighter as he is, for what still goes wrong" };
  }
  return { kind: "ask", what: wanted(goal, sets, state.hours) };
}

function after(state: StudyState, fact: StudyFact): StudyState {
  switch (fact.type) {
    case "opened":
      return { ...state, goal: fact.goal, best: fact.goal.fighter };
    case "proposed":
      return { ...state, open: [...state.open, { hypothesis: fact.hypothesis, picked: false, sets: [] }] };
    case "played": {
      const names = mixed(fact.plays);
      const open = state.open.map((one) => names.includes(one.hypothesis.id) ? { ...one, sets: [...one.sets, fact.plays] } : one);
      const look = names.length === 0 ? fact.plays : state.look;
      return { ...state, open, look, sets: [...state.sets, fact.plays], hours: state.hours + fact.hours };
    }
    case "picked":
      return { ...state, open: state.open.map((one) => one.hypothesis.id === fact.hypothesis ? { ...one, picked: true, sets: [] } : one) };
    case "closed": {
      const { hypothesis } = state.open.find((one) => one.hypothesis.id === fact.hypothesis)!;
      const { outcome, why, gain, mechanism, best } = fact;
      const open = state.open.filter((one) => one.hypothesis !== hypothesis);
      const closed = [...state.closed, { hypothesis, outcome, why, gain, mechanism }];
      return { ...state, best, open, closed, look: outcome === "confirmed" ? null : state.look };
    }
    case "ended":
      return { ...state, ended: { met: fact.met, why: fact.why } };
    default: {
      const never: never = fact;
      return never;
    }
  }
}

const start: StudyState = { goal: null, best: {}, open: [], closed: [], sets: [], look: null, hours: 0, ended: null };

/** The study workflow of a contest that makes a change by `changed`. */
export const study = (changed: Change): Workflow<StudyState, StudyFact> => ({ start, after, next: (state) => next(state, changed) });
