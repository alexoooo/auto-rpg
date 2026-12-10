import { hasResource, BODY_RESOURCE, type Resource } from "../../../skills/framework/action.ts";
import { randomStream } from "../../../core/math/random.ts";
import { handSet } from "../../../core/hand-set.ts";
import { hold, stillHeld, unheld, type Drift, type Held } from "../../../control/held.ts";
import type { Offer } from "../../engagement.ts";
import type { Chooser, Chosen, Running } from "../contract/chooser.ts";
import type { Option } from "../contract/option.ts";
import type { Situation } from "../contract/situation.ts";
import type { LetGo } from "../contract/predictors.ts";
import { NOTHING } from "../options/readiness.ts";

/**
 * When a selection decides afresh: at once on an event (its cue's change), and else at the start
 * of a `rethink` s period: the first such time at least half a period on, so a body decides at
 * least every one and a half periods. Every body's periods start at one time, so the bodies of a
 * fight decide within a step of one another, each on its own step (`BodyHost.phase`): bodies a
 * part of a period apart see each other's choices at unlike ages, and a mirror bout leans to one
 * side. A running choice is raised by what letting it go costs where `letGo` measured its kind
 * (`LetGo`, by how long it has run at its target), and a rival claiming what it claims at a target
 * of the same name is lowered by what letting it go for one so costs (`Rival`'s `same place`, a
 * walk's other gait to where it goes); one with targets whose kind it did not keeps the
 * one it runs at for `keep` s: it, and each choice that claims what it claims, is priced at that
 * target alone (by name) where it has it on offer, so two targets near alike are not taken by
 * turns, nor one target and another by two choices with both.
 */
export interface Deciding { readonly rethink: number; readonly keep: number; readonly letGo?: LetGo | null }

/**
 * How often an Option Mind's chooser rethinks (`Deciding.rethink`), s, unless the Mind's config says
 * (`OptionMindConfig.rethink`). A foe's mind is taken for one rethinking this often, its config
 * not being seen (`Pressure.latency`).
 */
export const RETHINK = handSet({
  name: "RETHINK", sort: "preference", field: "rethink",
  says: "How often an Option Mind's chooser rethinks, s.",
  value: .2,
});

/** **When `deciding` next decides with no event**, deciding at `now` s: the first period's start at least half a period on (`Deciding`). */
function nextDecision(deciding: Deciding, now: number): number {
  return deciding.rethink * (Math.floor(now / deciding.rethink + 1 / 2) + 1);
}

/**
 * **Choosing by chance**: among the choices worth more than the best less `margin` (in the worth's
 * unit), one drawn in proportion to what each is worth above that floor, from a stream begun at
 * `seed`. A margin of 0 draws nothing and takes the best.
 */
export interface Chance { readonly margin: number; readonly seed: number }

/**
 * **How a selection holds its price of another situation** (`Chooser.decide`'s `others`): the
 * best worth it found there, kept by the name `key` gives the situation and made again once that
 * situation's cue or the set running changes, an input of `drift` moves past its tolerance or
 * `rethink` s pass (`stillHeld`). The situation it runs at is priced afresh.
 */
export interface Holding {
  readonly rethink: number;
  key(other: Situation): string;
  drift(other: Situation): readonly Drift[];
}

/**
 * **What a selection watches of a situation** (`selectSet`): its event (`event`), a text whose
 * change decides afresh at once. One that learns what to watch from what its decisions read is
 * told as each decision afresh begins (`deciding`) and once it has decided (`decided`), its event
 * then read again.
 */
export interface Cue {
  event(now: Situation): string;
  deciding?(now: Situation): void;
  decided?(now: Situation): void;
}

/** What a selection is made of (`selectSet`): the Options it chooses among (its choices), how it prices each, when it decides, what it watches, its chance, memory kept beside its own, and how it holds another situation's price. */
interface Selecting {
  readonly choices: readonly Option[]; readonly appraise: Appraise; readonly deciding: Deciding; readonly cue: Cue;
  readonly chance: Chance; readonly memory: Readonly<Record<string, object>>; readonly holding: Holding | null;
}

/**
 * How a selection prices the choice at `i` of its choices, now, at the target at `target` of its
 * targets (0 for one with none), where it would hold `claims` (`Entry.claims`); null where it is
 * not on offer there.
 */
export type Appraise = (choice: Option, i: number, now: Situation, target: number, claims: readonly Resource[]) => Offer | null;

/**
 * **A choice of a selection as it runs** (`Running`): one record a choice, made once. Its target
 * is written as the set running is read, and what it holds as its entry answers.
 */
interface Choice {
  readonly option: Option;
  target: number;
  claims: readonly Resource[];
}

/** Whether two claims share a resource, the whole sharing every one. */
const overlaps = (a: readonly Resource[], b: readonly Resource[]): boolean =>
  hasResource(a, BODY_RESOURCE) && b.length > 0 || hasResource(b, BODY_RESOURCE) && a.length > 0 || a.some((resource) => hasResource(b, resource));

/**
 * **The one policy**: of `choices`, the set that runs, by worth as `appraise` prices each. Once a
 * time (`decide`), on an event (a change in what `cue` reads of the situation, `Cue`), when a choice
 * running is over or out of its entry, when the first chosen reaches its exit, or `rethink` s on,
 * it decides afresh: a running choice that does not yield keeps what it claims, and each choice
 * asked for firmly (`Option.bound`) and on offer takes what it claims that is free, unpriced; with
 * none of either, it
 * takes the situation (`now`, or one of `others`, another target) whose best choice is worth most,
 * `now` where none is worth more; then, of the choices on offer there (`onOffer`), each running one
 * raised by what letting it go costs at the target it runs at (`Offer.letGo`, else `Deciding.letGo`), it takes the best (drawn by `chance` where
 * it gives a margin), then the best of the rest whose claims are still free, the first of equals,
 * until none is left. Another situation's best is held as `holding` says, where it is not null. A
 * rest choice takes a resource nothing else is worth more on: it is chosen
 * with whichever of its claims are still free, the others all of theirs or not at all. What a
 * choice claims is what its entry last answered (`Entry.claims`). A choice begun is told its target
 * (`Option.begin`), and so is a running one chosen again at another target. Its memory
 * is which choices run (their places in `choices`, the first chosen first), the target each runs at
 * or last ran at (-1 for one with no targets, or not yet run at one) and since when, when it decided, when
 * it next rethinks, the event at the situation it chose as it decided, whether the first chosen was at its exit, the offers
 * it chose from, its stream's word where it draws, each other situation's best held, and
 * `memory`'s entries, kept beside them.
 */
export function selectSet({ choices, appraise, deciding, cue, chance, memory, holding }: Selecting): Chooser {
  if (!(chance.margin >= 0) || !Number.isFinite(chance.margin)) throw new Error(`a selection's margin is finite and not negative, not ${chance.margin}`);
  const stream = chance.margin > 0 ? randomStream(chance.seed) : null;
  const state = { running: [] as number[], decided: -Infinity, next: -Infinity, event: "", exiting: false, offers: [] as Offer[],
    aims: choices.map(() => -1), since: choices.map(() => -Infinity), ...(stream ? { random: stream.state } : {}),
    ...(holding ? { others: {} as Record<string, { held: Held; best: number }> } : {}), ...memory };
  const values: number[] = [], order: number[] = [], chosen: number[] = [], held: (readonly Resource[])[] = [], bests: number[] = [];
  const set: Choice[] = [];
  /** Each choice as it runs, by its place: what it holds is what its entry last answered, nothing before its first. */
  const records: Choice[] = choices.map((option) => ({ option, target: 0, claims: NOTHING }));
  /** The target the last pricing found best for each choice, -1 where it has none or none was on offer. */
  const aimed: number[] = choices.map(() => -1);
  /** The target the choice at `i` runs at, or last ran at: 0 where it has no targets, or has not run at one. */
  const runsAt = (i: number): number => Math.max(0, state.aims[i]!);
  /** Whether the choice at `i` is on offer at `target` now (`Option.entry`). What its entry says it would hold is kept. */
  const offered = (i: number, now: Situation, target: number): boolean => {
    const entry = choices[i]!.entry(now, target);
    records[i]!.claims = entry.claims;
    return entry.readiness.kind === "ready";
  };
  /** What letting the running choice at `i` go costs at `time` where its kind is measured (`Deciding.letGo`), else null. */
  const measuredLetGo = (i: number, time: number): number | null => deciding.letGo?.(choices[i]!.kind, time - state.since[i]!, "any") ?? null;
  /**
   * What letting a running choice go for `choice`, at `i` of the choices, at its target `k` costs at
   * `time`, where a running choice other than it claims what it claims at a target of the same name
   * (`Rival`'s `same place`) and that is measured (`Deciding.letGo`); the most of those, else 0.
   */
  const samePlaceCost = (choice: Option, i: number, k: number, time: number): number => {
    let cost = 0;
    for (const r of state.running) {
      const running = choices[r]!, at = state.aims[r]!;
      if (r === i || at < 0 || !overlaps(records[r]!.claims, records[i]!.claims) || running.targets[at] !== choice.targets[k]) continue;
      cost = Math.max(cost, deciding.letGo?.(running.kind, time - state.since[r]!, "same place") ?? 0);
    }
    return cost;
  };
  /**
   * The index among the targets of the choice at `i` of the one a running choice has kept since
   * less than `Deciding.keep` before `now`, by name, where the choice would claim there what the
   * running one claims; -1 where none is kept or it has not that one. A running choice whose
   * letting go is measured keeps none: its cost is charged instead. The choice's entry is asked
   * here, since nothing it answered at an earlier decision is kept.
   */
  const keptTarget = (i: number, now: Situation): number => {
    for (const r of state.running) {
      const running = choices[r]!, k = state.aims[r]!;
      if (k < 0 || now.time - state.since[r]! >= deciding.keep || measuredLetGo(r, now.time) !== null) continue;
      const at = choices[i]!.targets.indexOf(running.targets[k]!);
      if (at >= 0 && overlaps(records[r]!.claims, choices[i]!.entry(now, at).claims)) return at;
    }
    return -1;
  };
  /** The set running: each choice's record, at the target it runs at. */
  const current = (): readonly Running[] => {
    set.length = 0;
    for (const i of state.running) {
      const run = records[i]!;
      run.target = runsAt(i);
      set.push(run);
    }
    return set;
  };
  /** Whether what the choices chosen hold overlaps `claims`. */
  const taken = (claims: readonly Resource[]): boolean => { for (const one of held) if (overlaps(one, claims)) return true; return false; };
  /**
   * What the choice at `i` would hold beside those chosen: all its claims where none is taken, else
   * none; a rest choice, whichever of its claims are free (it takes what nothing else is worth more on).
   */
  const freeOf = (i: number): readonly Resource[] => {
    const choice = choices[i]!, claims = records[i]!.claims;
    return choice.rest ? claims.filter((claim) => !taken([claim])) : taken(claims) ? NOTHING : claims;
  };
  const free = (i: number): boolean => freeOf(i).length > 0 || records[i]!.claims.length === 0;
  const take = (i: number): void => { held.push(freeOf(i)); chosen.push(i); };
  const exitingOf = (now: Situation): boolean => state.running.length > 0 && choices[state.running[0]!]!.status(now) === "exit";
  /** Whether the running choice at `i` is done: over, or out of its entry at the target it runs at. */
  const done = (i: number, now: Situation): boolean => choices[i]!.status(now) === "over" || !offered(i, now, runsAt(i));
  /**
   * Each choice not chosen priced at `now` (`values`, the offers), at each of its targets where it
   * has them, the best kept (`aimed`), in the order taken (`order`): the best's worth,
   * -Infinity with none on offer. Within `Deciding.keep` of a running choice taking its target,
   * it and each choice claiming what it claims are priced at that target alone where they have it on offer.
   */
  const appraiseAt = (now: Situation): number => {
    state.offers = [];
    values.length = 0; order.length = 0;
    choices.forEach((choice, i) => {
      values.push(-Infinity);
      aimed[i] = -1;
      if (chosen.includes(i)) return;
      const targets = choice.targets.length, kept = targets > 0 ? keptTarget(i, now) : -1;
      let best = -Infinity, at = -1;
      for (let pass = kept >= 0 ? 0 : 1; pass < 2 && at < 0; pass++) {
        for (let k = pass === 0 ? kept : 0; k < (pass === 0 ? kept + 1 : Math.max(1, targets)); k++) {
          if (!offered(i, now, k)) continue;
          // What letting it go costs raises the target it runs at alone: run at another, it is let go. Its own where its Option prices it (a strike's preparation), else its kind's measured.
          // Another choice at the place a running one goes to is lowered by what letting that one go for it costs.
          const offer = appraise(choice, i, now, k, records[i]!.claims);
          if (!offer) continue;
          const runs = state.running.includes(i) && (!targets || k === state.aims[i]);
          const value = offer.worth + (runs ? offer.letGo || (measuredLetGo(i, now.time) ?? 0) : targets ? -samePlaceCost(choice, i, k, now.time) : 0);
          state.offers.push(offer);
          if (value > best) { best = value; at = k; }
        }
      }
      if (at < 0) return;
      aimed[i] = targets ? at : -1;
      values[i] = best;
      order.push(i);
    });
    // Equals by rank, a rest choice before the rest: a choice takes a resource from rest only worth more.
    order.sort((a, b) => values[b]! - values[a]! || Number(choices[b]!.rest) - Number(choices[a]!.rest) || a - b);
    return order.length ? values[order[0]!]! : -Infinity;
  };
  /** The best worth at `other`, another situation, at `time`: as held where `holding` holds it, else priced (`appraiseAt`) and held. */
  const otherBest = (other: Situation, time: number): number => {
    if (!holding) return appraiseAt(other);
    const key = holding.key(other), event = `${cue.event(other)} ${state.running.join(",")}`, drift = holding.drift(other);
    const others = state.others!;
    let kept = others[key];
    if (kept && stillHeld(kept.held, time, holding.rethink, event, drift, () => true)) return kept.best;
    const best = appraiseAt(other);
    if (!kept) others[key] = kept = { held: unheld(), best };
    kept.best = best;
    hold(kept.held, time, event, drift);
    return best;
  };
  const result = { set: set as readonly Running[], at: null as Situation | null, fresh: false };
  /** What it decided, the set running at `at`, `fresh` where it decided afresh: one record, made once. */
  const decided = (at: Situation, fresh: boolean): Chosen => { current(); result.at = at; result.fresh = fresh; return result as Chosen; };
  return {
    state,
    get running() { return current(); },
    get next() { return state.next; },
    get offers() { return state.offers; },
    decide(now, others) {
      if (state.decided === now.time) return decided(result.at ?? now, result.fresh);
      let at = now;
      state.decided = now.time;
      const event = cue.event(now);
      let over = false;
      for (const i of state.running) if (done(i, now)) over = true;
      const exiting = !over && exitingOf(now);
      if (!over && event === state.event && now.time < state.next && exiting === state.exiting) return decided(now, false);
      cue.deciding?.(now);
      state.next = nextDecision(deciding, now.time);
      // A choice over or out of its entry is ended: it may only be begun afresh.
      if (over) state.running = state.running.filter((i) => { const choice = choices[i]!, ended = done(i, now); if (ended) choice.end(); return !ended; });
      chosen.length = 0; held.length = 0;
      // A running choice that does not yield keeps what it claims.
      for (const i of state.running) if (choices[i]!.status(now) === "committed") take(i);
      // What is asked for firmly is carried out before anything is priced: no worth decides it.
      choices.forEach((choice, i) => {
        if (!chosen.includes(i) && choice.bound !== null && choice.bound(now) && offered(i, now, runsAt(i)) && free(i)) take(i);
      });
      // With nothing committed, the target whose best choice is worth most; the one at `now` where none is worth more.
      // The others are priced before `now`, so the choices are left priced at `now` unless another wins.
      if (others && chosen.length === 0) {
        const alternatives = others();
        bests.length = 0;
        for (const other of alternatives) bests.push(otherBest(other, now.time));
        let top = appraiseAt(now);
        for (let k = 0; k < alternatives.length; k++) if (bests[k]! > top) { top = bests[k]!; at = alternatives[k]!; }
        if (at !== now) appraiseAt(at);
      } else appraiseAt(now);
      // The first, by chance where a margin is given: one drawn among those free worth more than the best free less the margin.
      const best = stream ? order.find(free) : undefined;
      if (stream && best !== undefined) {
        for (const k of order) if (!free(k)) values[k] = -Infinity;
        take(drawn(values, values[best]! - chance.margin, best, stream.next));
      }
      for (const i of order) if (!chosen.includes(i) && free(i)) take(i);
      for (const i of state.running) if (!chosen.includes(i)) choices[i]!.end();
      // Each choice begun, or chosen again at another target, is told its target and keeps it from now (`Deciding.keep`).
      for (const i of chosen) {
        const moved = aimed[i]! >= 0 && aimed[i] !== state.aims[i];
        if (state.running.includes(i) && !moved) continue;
        if (aimed[i]! >= 0) {
          state.aims[i] = aimed[i]!;
          state.since[i] = now.time;
        }
        choices[i]!.begin(at, runsAt(i));
      }
      state.running = [...chosen];
      state.exiting = exitingOf(at);
      cue.decided?.(at);
      state.event = cue.event(at);
      return decided(at, true);
    },
  };
}

/**
 * Of `values` (each choice's, -Infinity off offer), one worth more than `floor`, drawn by `next` in
 * proportion to its worth above the floor; `best` alone where no other is, with nothing drawn.
 */
function drawn(values: readonly number[], floor: number, best: number, next: () => number): number {
  let total = 0, count = 0;
  for (const value of values) if (value > floor) { total += value - floor; count++; }
  if (count < 2) return best;
  let left = next() * total;
  for (let i = 0; i < values.length; i++) {
    const value = values[i]!;
    if (!(value > floor)) continue;
    left -= value - floor;
    if (left < 0) return i;
  }
  return best;
}
