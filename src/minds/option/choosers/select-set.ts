import { hasResource, BODY_RESOURCE, type Resource } from "../../../skills/framework/action.ts";
import { randomStream } from "../../../core/math/random.ts";
import { hold, stillHeld, unheld, type Drift, type Held } from "../../../control/held.ts";
import type { Offer } from "../../engagement.ts";
import type { Chooser, Chosen, Running } from "../contract/chooser.ts";
import type { Option } from "../contract/option.ts";
import type { Situation } from "../contract/situation.ts";
import type { SwitchCost } from "../contract/predictors.ts";
import { NOTHING } from "../options/readiness.ts";

/**
 * When a selection decides afresh: at once on an event (its cue's change), and else at the start
 * of a `rethink` s period: the first such time at least half a period on, so a body decides at
 * least every one and a half periods. Every body's periods start at one time, so the bodies of a
 * fight decide within a step of one another, each on its own step (`BodyHost.phase`): bodies a
 * part of a period apart see each other's choices at unlike ages, and a mirror bout leans to one
 * side. A running choice is raised by what letting it go costs where `letGo` measured its kind
 * (`SwitchCost`, by how long it has run at its target), and a rival claiming what it claims at a target
 * of the same name is lowered by what letting it go for one so costs (`Rival`'s `same place`, a
 * walk's other gait to where it goes); one with targets whose kind it did not keeps the
 * one it runs at for `keep` s: it, and each choice that claims what it claims, is priced at that
 * target alone (by name) where it has it on offer, so two targets near alike are not taken by
 * turns, nor one target and another by two choices with both. With `aboveRest`, a choice
 * that no rest choice on offer (`Option.rest`) shares a claim with is run only where it is worth more
 * than the best of them: none claims a hand, so without it every punch on offer runs. One that shares
 * a claim is weighed against that rest choice by the claim, and beside the others: a body walks in
 * at its guard, whichever is worth more.
 */
export interface Deciding {
  readonly rethink: number;
  readonly keep: number;
  readonly aboveRest?: boolean;
  readonly letGo?: SwitchCost | null
}


/** **When `deciding` next decides with no event**, deciding at `now` s: the first period's start at least half a period on (`Deciding`). */
function nextDecision(deciding: Deciding, now: number): number {
  return deciding.rethink * (Math.floor(now / deciding.rethink + 1 / 2) + 1);
}

/**
 * **Choosing by chance**: among the choices worth more than the best less `margin` (in the worth's
 * unit), one drawn in proportion to what each is worth above that floor, from a stream begun at
 * `seed`. A margin of 0 draws nothing and takes the best.
 */
export interface Chance {
  readonly margin: number;
  readonly seed: number
}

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
 * **What a selection watches of a situation** (`Selection`): its event (`event`), a text whose
 * change decides afresh at once. One that learns what to watch from what its decisions read is
 * told as each decision afresh begins (`deciding`) and once it has decided (`decided`), its event
 * then read again.
 */
export interface Cue {
  event(now: Situation): string;
  deciding?(now: Situation): void;
  decided?(now: Situation): void;
}

/**
 * What a selection is made of (`Selection`): the Options it chooses among (its choices), how it
 * prices each, when it decides, what it watches, its chance, memory kept beside its own, and how
 * it holds another situation's price.
 */
interface Selecting {
  readonly choices: readonly Option[];
  readonly appraise: Appraise;
  readonly deciding: Deciding;
  readonly cue: Cue;
  readonly chance: Chance;
  readonly memory: Readonly<Record<string, object>>;
  readonly holding: Holding | null;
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
  hasResource(a, BODY_RESOURCE) && b.length > 0 || hasResource(b, BODY_RESOURCE) && a.length > 0
  || a.some((resource) => hasResource(b, resource));

/** A selection's stream of chance: its word, kept in the selection's memory, and its next draw. */
interface Stream {
  readonly state: object;
  next(): number;
}

/**
 * **A selection's memory**, plain data: which choices run (their places in its choices, the first
 * chosen first), the target each runs at or last ran at (-1 for one with no targets, or not yet
 * run at one) and since when, when it decided, when it next rethinks, the event at the situation
 * it chose as it decided, whether the first chosen was at its exit, the offers it chose from, its
 * stream's word where it draws, and each other situation's best held where it holds them. What it
 * is made with (`Selecting.memory`) is kept beside them.
 */
interface Remembered {
  running: number[];
  decided: number;
  next: number;
  event: string;
  exiting: boolean;
  offers: Offer[];
  aims: number[];
  since: number[];
  random?: object;
  others?: Record<string, { held: Held; best: number }>;
}

/** **What a selection decided, as it hands it out** (`Chosen`): one record, made once and written at each decision. */
interface Decided {
  readonly set: readonly Running[];
  at: Situation;
  fresh: boolean;
}

/**
 * **The one policy**: of its choices, the set that runs, by worth as `appraise` prices each. Once a
 * time (`decide`), on an event (a change in what `cue` reads of the situation, `Cue`), when a choice
 * running is over or out of its entry, when the first chosen reaches its exit, or `rethink` s on,
 * it decides afresh: a running choice that does not yield keeps what it claims, and each choice
 * asked for firmly (`Option.bound`) and on offer takes what it claims that is free, unpriced; with
 * none of either, it takes the situation (`now`, or one of `others`, another target) whose best
 * choice is worth most, `now` where none is worth more; then, of the choices on offer there
 * (`onOffer`), each running one raised by what letting it go costs at the target it runs at
 * (`Offer.letGo`, else `Deciding.letGo`), it takes the best (drawn by `chance` where it gives a
 * margin), then the best of the rest whose claims are still free, the first of equals, until none
 * is left, or none worth more than resting (`Deciding.aboveRest`). Another situation's best is held
 * as `holding` says, where it is not null. A rest choice takes a resource nothing else is worth
 * more on: it is chosen with whichever of its claims are
 * still free, the others all of theirs or not at all. What a choice claims is what its entry last
 * answered (`Entry.claims`). A choice begun is told its target (`Option.begin`), and so is a
 * running one chosen again at another target. Its memory is in `state` (`Remembered`).
 */
export class Selection implements Chooser {
  readonly state: Remembered;
  private readonly choices: readonly Option[];
  private readonly appraise: Appraise;
  private readonly deciding: Deciding;
  private readonly cue: Cue;
  private readonly chance: Chance;
  private readonly holding: Holding | null;
  /** The stream it draws from; null where it draws nothing (a margin of 0). */
  private readonly stream: Stream | null;
  /** Each choice as it runs, by its place: what it holds is what its entry last answered, nothing before its first. */
  private readonly records: Choice[];
  /** The target the last pricing found best for each choice, -1 where it has none or none was on offer. */
  private readonly aimed: number[];
  /** Each choice's worth as the last pricing compared them, by its place: -Infinity where it is not on offer. */
  private readonly values: number[] = [];
  /** The choices the last pricing found on offer, the best first. */
  private readonly order: number[] = [];
  /** The choices taken so far at the decision under way, the first taken first. */
  private readonly chosen: number[] = [];
  /** What each choice taken so far holds, in the order they were taken. */
  private readonly held: (readonly Resource[])[] = [];
  /** What a choice no rest choice shares a claim with must be worth more than to run, at the decision under way (`Deciding.aboveRest`). */
  private floor = -Infinity;
  /** Each other situation's best worth, at the decision under way. */
  private readonly bests: number[] = [];
  /** The set running as it is handed out: one array, filled each time it is read (`current`). */
  private readonly set: Choice[] = [];
  /** What it last decided, as it is handed out; null before its first decision. */
  private result: Decided | null = null;

  constructor({ choices, appraise, deciding, cue, chance, memory, holding }: Selecting) {
    if (!(chance.margin >= 0) || !Number.isFinite(chance.margin)) {
      throw new Error(`a selection's margin is finite and not negative, not ${chance.margin}`);
    }
    this.choices = choices;
    this.appraise = appraise;
    this.deciding = deciding;
    this.cue = cue;
    this.chance = chance;
    this.holding = holding;
    this.stream = chance.margin > 0 ? randomStream(chance.seed) : null;
    this.state = {
      running: [], decided: -Infinity, next: -Infinity, event: "", exiting: false, offers: [],
      aims: choices.map(() => -1), since: choices.map(() => -Infinity),
      ...(this.stream ? { random: this.stream.state } : {}),
      ...(holding ? { others: {} } : {}),
      ...memory,
    };
    this.records = choices.map((option) => ({ option, target: 0, claims: NOTHING }));
    this.aimed = choices.map(() => -1);
  }

  get running(): readonly Running[] { return this.current(); }
  get next(): number { return this.state.next; }
  get offers(): readonly Offer[] { return this.state.offers; }

  decide(now: Situation, others?: () => readonly Situation[]): Chosen {
    const state = this.state;
    if (state.decided === now.time) return this.decided(this.result?.at ?? now, this.result?.fresh ?? false);
    let at = now;
    state.decided = now.time;
    const event = this.cue.event(now);
    let over = false;
    for (const i of state.running) if (this.done(i, now)) over = true;
    const exiting = !over && this.exitingOf(now);
    if (!over && event === state.event && now.time < state.next && exiting === state.exiting) return this.decided(now, false);
    this.cue.deciding?.(now);
    state.next = nextDecision(this.deciding, now.time);
    // A choice over or out of its entry is ended: it may only be begun afresh.
    if (over) state.running = state.running.filter((i) => !this.ended(i, now));
    this.chosen.length = 0;
    this.held.length = 0;
    // A running choice that does not yield keeps what it claims.
    for (const i of state.running) if (this.choices[i]!.status(now) === "committed") this.take(i);
    // What is asked for firmly is carried out before anything is priced: no worth decides it.
    for (let i = 0; i < this.choices.length; i++) if (this.firmlyAsked(i, now)) this.take(i);
    // With nothing committed, the target whose best choice is worth most; the one at `now` where none is worth more.
    // The others are priced before `now`, so the choices are left priced at `now` unless another wins.
    if (others && this.chosen.length === 0) {
      const alternatives = others();
      this.bests.length = 0;
      for (const other of alternatives) this.bests.push(this.otherBest(other, now.time));
      let top = this.appraiseAt(now);
      for (let k = 0; k < alternatives.length; k++) {
        if (!(this.bests[k]! > top)) continue;
        top = this.bests[k]!;
        at = alternatives[k]!;
      }
      if (at !== now) this.appraiseAt(at);
    } else this.appraiseAt(now);
    this.floor = this.deciding.aboveRest ? this.restWorth() : -Infinity;
    // The first, by chance where a margin is given: one drawn among those free worth more than the best free less the margin.
    const best = this.stream ? this.order.find(this.runnable) : undefined;
    if (this.stream && best !== undefined) {
      for (const k of this.order) if (!this.runnable(k)) this.values[k] = -Infinity;
      this.take(drawn(this.values, this.values[best]! - this.chance.margin, best, this.stream.next));
    }
    for (const i of this.order) if (!this.chosen.includes(i) && this.runnable(i)) this.take(i);
    for (const i of state.running) if (!this.chosen.includes(i)) this.choices[i]!.end();
    // Each choice begun, or chosen again at another target, is told its target and keeps it from now (`Deciding.keep`).
    for (const i of this.chosen) {
      const moved = this.aimed[i]! >= 0 && this.aimed[i] !== state.aims[i];
      if (state.running.includes(i) && !moved) continue;
      if (this.aimed[i]! >= 0) {
        state.aims[i] = this.aimed[i]!;
        state.since[i] = now.time;
      }
      this.choices[i]!.begin(at, this.runsAt(i));
    }
    state.running = [...this.chosen];
    state.exiting = this.exitingOf(at);
    this.cue.decided?.(at);
    state.event = this.cue.event(at);
    return this.decided(at, true);
  }

  /** The target the choice at `i` runs at, or last ran at: 0 where it has no targets, or has not run at one. */
  private runsAt(i: number): number {
    return Math.max(0, this.state.aims[i]!);
  }

  /** Whether the choice at `i` is on offer at `target` now (`Option.entry`). What its entry says it would hold is kept. */
  private offered(i: number, now: Situation, target: number): boolean {
    const entry = this.choices[i]!.entry(now, target);
    this.records[i]!.claims = entry.claims;
    return entry.readiness.kind === "ready";
  }

  /** What letting the running choice at `i` go costs at `time` where its kind is measured (`Deciding.letGo`), else null. */
  private measuredLetGo(i: number, time: number): number | null {
    return this.deciding.letGo?.(this.choices[i]!.kind, time - this.state.since[i]!, "any") ?? null;
  }

  /**
   * What letting a running choice go for `choice`, at `i` of the choices, at its target `k` costs at
   * `time`, where a running choice other than it claims what it claims at a target of the same name
   * (`Rival`'s `same place`) and that is measured (`Deciding.letGo`); the most of those, else 0.
   */
  private samePlaceCost(choice: Option, i: number, k: number, time: number): number {
    const state = this.state;
    let cost = 0;
    for (const r of state.running) {
      const running = this.choices[r]!;
      const at = state.aims[r]!;
      if (r === i || at < 0 || !overlaps(this.records[r]!.claims, this.records[i]!.claims)) continue;
      if (running.targets[at] !== choice.targets[k]) continue;
      cost = Math.max(cost, this.deciding.letGo?.(running.kind, time - state.since[r]!, "same place") ?? 0);
    }
    return cost;
  }

  /**
   * The index among the targets of the choice at `i` of the one a running choice has kept since
   * less than `Deciding.keep` before `now`, by name, where the choice would claim there what the
   * running one claims; -1 where none is kept or it has not that one. A running choice whose
   * letting go is measured keeps none: its cost is charged instead. The choice's entry is asked
   * here, since nothing it answered at an earlier decision is kept.
   */
  private keptTarget(i: number, now: Situation): number {
    const state = this.state;
    for (const r of state.running) {
      const running = this.choices[r]!;
      const k = state.aims[r]!;
      if (k < 0 || now.time - state.since[r]! >= this.deciding.keep || this.measuredLetGo(r, now.time) !== null) continue;
      const at = this.choices[i]!.targets.indexOf(running.targets[k]!);
      if (at >= 0 && overlaps(this.records[r]!.claims, this.choices[i]!.entry(now, at).claims)) return at;
    }
    return -1;
  }

  /** The set running: each choice's record, at the target it runs at. */
  private current(): readonly Running[] {
    this.set.length = 0;
    for (const i of this.state.running) {
      const run = this.records[i]!;
      run.target = this.runsAt(i);
      this.set.push(run);
    }
    return this.set;
  }

  /** Whether what the choices chosen hold overlaps `claims`. */
  private taken(claims: readonly Resource[]): boolean {
    for (const one of this.held) if (overlaps(one, claims)) return true;
    return false;
  }

  /**
   * What the choice at `i` would hold beside those chosen: all its claims where none is taken, else
   * none; a rest choice, whichever of its claims are free (it takes what nothing else is worth more on).
   */
  private freeOf(i: number): readonly Resource[] {
    const claims = this.records[i]!.claims;
    if (this.choices[i]!.rest) return claims.filter((claim) => !this.taken([claim]));
    return this.taken(claims) ? NOTHING : claims;
  }

  /**
   * Whether the choice at `i` may be taken beside those chosen: something it claims is free for it,
   * or it claims nothing. A field, since it is handed to `find` as it is.
   */
  private readonly free = (i: number): boolean => this.freeOf(i).length > 0 || this.records[i]!.claims.length === 0;

  /** Whether the choice at `i`, priced, may be taken beside those chosen: free, and worth more than the floor where that holds for it. */
  private readonly runnable = (i: number): boolean =>
    this.free(i) && (this.values[i]! > this.floor || this.contested(i));

  /** Whether the choice at `i` is a rest choice or shares a claim with one on offer. */
  private contested(i: number): boolean {
    const claims = this.records[i]!.claims;
    return this.order.some((k) => this.choices[k]!.rest && (k === i || overlaps(this.records[k]!.claims, claims)));
  }

  /** What the best rest choice on offer at the last pricing is worth, -Infinity with none. */
  private restWorth(): number {
    const best = this.order.find((i) => this.choices[i]!.rest);
    return best === undefined ? -Infinity : this.values[best]!;
  }

  /** The choice at `i` is chosen, holding what is free for it. */
  private take(i: number): void {
    this.held.push(this.freeOf(i));
    this.chosen.push(i);
  }

  /** Whether the first of the set running is at its exit at `now`. */
  private exitingOf(now: Situation): boolean {
    const running = this.state.running;
    return running.length > 0 && this.choices[running[0]!]!.status(now) === "exit";
  }

  /** Whether the running choice at `i` is done: over, or out of its entry at the target it runs at. */
  private done(i: number, now: Situation): boolean {
    return this.choices[i]!.status(now) === "over" || !this.offered(i, now, this.runsAt(i));
  }

  /** Whether the running choice at `i` is done at `now` (`done`); one that is, is ended. */
  private ended(i: number, now: Situation): boolean {
    if (!this.done(i, now)) return false;
    this.choices[i]!.end();
    return true;
  }

  /** Whether the choice at `i`, not chosen yet, is asked for firmly at `now` (`Option.bound`), on offer and free. */
  private firmlyAsked(i: number, now: Situation): boolean {
    const choice = this.choices[i]!;
    if (this.chosen.includes(i) || choice.bound === null || !choice.bound(now)) return false;
    return this.offered(i, now, this.runsAt(i)) && this.free(i);
  }

  /**
   * Each choice not chosen priced at `now` (`values`, the offers), at each of its targets where it
   * has them, the best kept (`aimed`), in the order taken (`order`): the best's worth,
   * -Infinity with none on offer.
   */
  private appraiseAt(now: Situation): number {
    this.state.offers = [];
    this.values.length = 0;
    this.order.length = 0;
    for (let i = 0; i < this.choices.length; i++) this.appraiseChoice(i, now);
    // Equals by rank, a rest choice before the rest: a choice takes a resource from rest only worth more.
    const values = this.values;
    const choices = this.choices;
    this.order.sort((a, b) => values[b]! - values[a]! || Number(choices[b]!.rest) - Number(choices[a]!.rest) || a - b);
    return this.order.length ? values[this.order[0]!]! : -Infinity;
  }

  /**
   * The choice at `i` priced at `now`, unless it is chosen already: at each of its targets where it
   * has them, its best worth and target kept (`values`, `aimed`) and its place added to those on
   * offer (`order`) where it is on offer at one. Within `Deciding.keep` of a running choice taking
   * its target, it and each choice claiming what it claims are priced at that target alone where
   * they have it on offer.
   */
  private appraiseChoice(i: number, now: Situation): void {
    const state = this.state;
    const choice = this.choices[i]!;
    this.values.push(-Infinity);
    this.aimed[i] = -1;
    if (this.chosen.includes(i)) return;
    const targets = choice.targets.length;
    const kept = targets > 0 ? this.keptTarget(i, now) : -1;
    let best = -Infinity;
    let at = -1;
    for (let pass = kept >= 0 ? 0 : 1; pass < 2 && at < 0; pass++) {
      const first = pass === 0 ? kept : 0;
      const end = pass === 0 ? kept + 1 : Math.max(1, targets);
      for (let k = first; k < end; k++) {
        if (!this.offered(i, now, k)) continue;
        const offer = this.appraise(choice, i, now, k, this.records[i]!.claims);
        if (!offer) continue;
        const value = offer.worth + this.letGoAt(offer, choice, i, k, now.time);
        state.offers.push(offer);
        if (!(value > best)) continue;
        best = value;
        at = k;
      }
    }
    if (at < 0) return;
    this.aimed[i] = targets ? at : -1;
    this.values[i] = best;
    this.order.push(i);
  }

  /**
   * What `offer`, the choice at `i` priced at its target `k`, is raised or lowered by at `time`.
   * What letting it go costs raises the target it runs at alone: run at another, it is let go. The
   * cost is its own where its Option prices it (a strike's preparation), else its kind's measured.
   * Another choice at the place a running one goes to is lowered by what letting that one go for it costs.
   */
  private letGoAt(offer: Offer, choice: Option, i: number, k: number, time: number): number {
    const targets = choice.targets.length;
    const runs = this.state.running.includes(i) && (!targets || k === this.state.aims[i]);
    if (runs) return offer.letGo || (this.measuredLetGo(i, time) ?? 0);
    return targets ? -this.samePlaceCost(choice, i, k, time) : 0;
  }

  /** The best worth at `other`, another situation, at `time`: as held where `holding` holds it, else priced (`appraiseAt`) and held. */
  private otherBest(other: Situation, time: number): number {
    const holding = this.holding;
    if (!holding) return this.appraiseAt(other);
    const key = holding.key(other);
    const event = `${this.cue.event(other)} ${this.state.running.join(",")}`;
    const drift = holding.drift(other);
    const others = this.state.others!;
    let kept = others[key];
    if (kept && stillHeld(kept.held, time, holding.rethink, event, drift, () => true)) return kept.best;
    const best = this.appraiseAt(other);
    if (!kept) {
      kept = { held: unheld(), best };
      others[key] = kept;
    }
    kept.best = best;
    hold(kept.held, time, event, drift);
    return best;
  }

  /** What it decided, the set running at `at`, `fresh` where it decided afresh. */
  private decided(at: Situation, fresh: boolean): Chosen {
    this.current();
    const result = this.result ??= { set: this.set, at, fresh };
    result.at = at;
    result.fresh = fresh;
    return result;
  }
}

/**
 * Of `values` (each choice's, -Infinity off offer), one worth more than `floor`, drawn by `next` in
 * proportion to its worth above the floor; `best` alone where no other is, with nothing drawn.
 */
function drawn(values: readonly number[], floor: number, best: number, next: () => number): number {
  let total = 0;
  let count = 0;
  for (const value of values) if (value > floor) {
    total += value - floor;
    count++;
  }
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
