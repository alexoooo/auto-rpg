import { onOffer } from "../options/readiness.ts";
import type { ExchangePredictor, OptionLifeCorrection, FoeMovement } from "../contract/predictors.ts";
import { placing, type situationAfter } from "../situation/imagined.ts";
import type { Option } from "../contract/option.ts";
import type { Situation } from "../contract/situation.ts";
import type { Objective, Path, Tally, Obedience } from "../contract/objective.ts";
import type { Ask, Leaves, Terms } from "../contract/terms.ts";
import { remembered } from "../../../core/remembered.ts";
import { unchanged } from "../options/outcomes.ts";
import { notPriced } from "../../../skills/framework/profile/source.ts";
import { type Rerun, again } from "./again.ts";
import { handSet } from "../../../core/hand-set.ts";

/** How far the chances of an Option's outcomes may sum from one: the rounding of their sum. */
const CHANCES_SUM = handSet({
  name: "CHANCES_SUM", sort: "own",
  says: "How far the chances of an Option's outcomes may sum from one before the search calls it a defect.",
  value: 1e-9,
});

/**
 * An Option and target (0 where it has none), with its slot in each situation's model row, and what
 * its model is asked there (`Option.model`): the same each time, so made once.
 */
export interface Pair {
  readonly option: Option;
  readonly target: number;
  readonly slot: number;
  readonly ask: Ask
}

/** What an open Option's model is asked where it is priced as an instant (`Ask`): no time. */
const INSTANT: Ask = Object.freeze({});

/**
 * **What a leaf weighs** (`SearchSpace.leaf`): `whole`, where a line's last Option ends, every Option held or
 * run again and a walk to a site; `arrived`, where that walk ends, all but another walk; `held`,
 * where a run again leaves the body, the open Options only.
 */
export type Reach = "whole" | "arrived" | "held";

/**
 * **A state made from a state** (`SearchSpace.child`), and what tells it from another made there:
 * where `leaves` leave the body and after how long, each field as the state was made from it.
 */
interface Made {
  readonly x: number | undefined;
  readonly z: number | undefined;
  readonly face: number | undefined;
  readonly around: number | undefined;
  readonly posture: string | undefined;
  readonly vx: number | undefined;
  readonly vz: number | undefined;
  readonly grace: number | undefined;
  readonly seconds: number;
  readonly state: Situation;
}

/** Whether `a` and `b` are alike as a key compares them: -0 as 0, NaN as NaN, absent only as absent. */
const alike = (a: number | string | undefined, b: number | string | undefined): boolean => a === b || (a !== a && b !== b);

/** Whether `made` is the state `leaves` leaves the body in after `seconds` s: every field that tells one from another alike (`alike`). */
function madeFrom(made: Made, leaves: Leaves, seconds: number): boolean {
  const where = leaves.where;
  const velocity = leaves.velocity;
  return alike(made.x, where?.x) && alike(made.z, where?.z) && alike(made.face, where?.face)
    && alike(made.around, leaves.around) && alike(made.posture, leaves.posture)
    && alike(made.vx, velocity?.x) && alike(made.vz, velocity?.z) && alike(made.grace, leaves.grace) && alike(made.seconds, seconds);
}

/**
 * **What a search is over**, made once a chooser: its Options, the objective it prices them by,
 * the obedience it prices orders at, and how far it looks, s.
 */
export interface Searched {
  readonly options: readonly Option[];
  readonly objective: Objective;
  readonly obedience: Obedience;
  readonly horizon: number;
  /** What it asks where the foe is later (`placing`). */
  readonly exchange: ExchangePredictor;
  /** The seconds of the focus's motion the states the search reads take in (`placing`): the config's `carry`. */
  readonly carry: number;
  /** How to price the damage an Option deals and takes from fight records, where measured. */
  readonly optionLifeCorrection?: OptionLifeCorrection | null;
  /**
   * Where the foe goes meanwhile, measured, where the states it reads place him so in place of
   * carrying him on (`placing`); none unless given.
   */
  readonly foeMovement?: FoeMovement | null;
  /**
   * Whether an Option run again from a leaf (`again`) prices a way it leaves the body where it
   * lands, not as held there to the horizon; not unless given.
   */
  readonly lands?: boolean;
  /**
   * Whether an Option run again from a leaf (`again`) can be run again wherever a try leaves it on
   * offer, as its own model says there, not only where a try leaves the body where it began; not
   * unless given.
   */
  readonly whileOffered?: boolean;
}

/**
 * A leaf's worth as it was found (`SearchSpace.leaf`), and what it was found for: what the leaf
 * weighs and what the path to it had brought.
 */
interface Scored extends Tally {
  readonly reach: Reach;
  readonly worth: number;
}

/** A path as a search writes it to price it (`Path`): one record, written at each price. */
type PathWork = { -readonly [K in keyof Path]: Path[K] };

/**
 * **The states a search at `root` reads** (`Situation`), over `options` priced by `objective` at
 * `obedience` over the `horizon`, s, made once a decision. A model is asked at most once a state for
 * each model and target (`Option.model`: Options made on one, as a walk's by each navigator, share
 * it), and only where something reads it (`modelAt`, `pairsAt`: at `root` an Option
 * with no targets only where its entry admits, `onOffer`; elsewhere its model says whether it is on
 * offer), and a state an Option leaves
 * the body in made once from each state for each place it names (`child`, `situationAfter`). A path is
 * priced whole by the objective (`price`, `Path`). A line (`line`) runs its Option (`Option.model`),
 * then at each way it ends (`Outcome`) the best single Option from there where it goes deeper
 * (`best`), and ends at a leaf (`leaf`); a line is cut at the horizon, so every worth is absolute
 * over the same seconds and lines compare alike. Each side of the life a line trades counts as the
 * objective weighs it by when it comes (`weight`), as itself where it weighs none.
 */
export class SearchSpace implements Rerun {
  readonly horizon: number;
  readonly lands: boolean;
  readonly whileOffered: boolean;
  private readonly root: Situation;
  private readonly options: readonly Option[];
  private readonly objective: Objective;
  private readonly obedience: Obedience;
  /** The state an Option leaves the body in, made from a state (`placing`). */
  private readonly place: typeof situationAfter;
  /** How the damage an Option deals and takes is priced at a state from fight records, read once a state; null where none is measured. */
  private readonly damageAt: OptionLifeCorrection | null;
  /** What a model that ends of itself is asked (`Ask`): priced to the horizon. */
  private readonly toHorizon: Ask;
  /** The names of the sites the Options name (`Option.sites`). */
  private readonly sites = new Set<string>();
  /** Where each Option's descriptors begin among `descriptors`. An Option given twice has them once. */
  private readonly offsets = new Map<Option, number>();
  /** Each Option at each of its targets (`Pair`). Options made on one model share its slots, one a target. */
  private readonly descriptors: Pair[] = [];
  /** How many slots a state's row of models has. */
  private readonly width: number;
  /** Each state's row of models, one slot a model and target: not asked yet where undefined. */
  private readonly models = new Map<Situation, (Terms | null | undefined)[]>();
  /** Each state's offers, all of them. */
  private readonly offered = new Map<Situation, readonly Pair[]>();
  /** Each state's offers that a held leaf reads, and that an arrived leaf reads. */
  private readonly held = new Map<Situation, readonly Pair[]>();
  private readonly arrived = new Map<Situation, readonly Pair[]>();
  /** The states made from each state. */
  private readonly children = new Map<Situation, Made[]>();
  /** The path being priced. */
  private readonly path: PathWork;
  /** A line's step is read until the line's worth is found, through its deeper lines: a frame for each depth of the line under way. */
  private readonly frames: Work[] = [];
  private depth = 0;
  /**
   * Each state's leaves as found. Different paths through one search can reach the same state with
   * exactly the same tally.
   */
  private readonly scores = new Map<Situation, Scored[]>();

  constructor(root: Situation, {
    options, objective, obedience, horizon, exchange, carry, optionLifeCorrection = null, foeMovement = null, lands = false,
    whileOffered = false,
  }: Searched) {
    this.root = root;
    this.lands = lands;
    this.whileOffered = whileOffered;
    this.options = options;
    this.objective = objective;
    this.obedience = obedience;
    this.horizon = horizon;
    this.place = placing(exchange, carry, foeMovement);
    // Each situation's features are fixed within this search and shared by all its Options.
    this.damageAt = optionLifeCorrection && remembered(optionLifeCorrection);
    this.toHorizon = Object.freeze({ until: horizon });
    for (const option of options) if (option.sites) for (const site of option.sites) this.sites.add(site.name);
    const slots = new Map<Option["model"], number>();
    let width = 0;
    for (const option of options) {
      if (this.offsets.has(option)) continue;
      const targets = Math.max(1, option.targets.length);
      let first = slots.get(option.model);
      if (first === undefined) {
        first = width;
        slots.set(option.model, first);
        width += targets;
      }
      this.offsets.set(option, this.descriptors.length);
      const ask = option.open ? INSTANT : this.toHorizon;
      for (let target = 0; target < targets; target++) this.descriptors.push(Object.freeze({ option, target, slot: first + target, ask }));
    }
    this.width = width;
    this.path = { dealt: 0, taken: 0, orders: 0, seconds: 0, end: root };
  }

  /**
   * What life on `side` of a line (`dealt`, the focus's, or `taken`, the body's own) traded evenly
   * over `span` s from `from` s on counts for, a share (`Objective.weigh`); 1 where the objective
   * weighs none.
   */
  weight(side: "dealt" | "taken", from: number, span: number): number {
    return this.objective.weigh ? this.objective.weigh(side, from, span, this.horizon) : 1;
  }

  /** The search's descriptor for `option` at `target`. */
  pairAt(option: Option, target: number): Pair {
    return this.descriptors[this.offsets.get(option)! + target]!;
  }

  /** The model of `pair` from `at`, asked once (an open one priced as an instant). */
  modelAt(pair: Pair, at: Situation): Terms | null {
    let row = this.models.get(at);
    if (!row) {
      row = new Array<Terms | null | undefined>(this.width);
      this.models.set(at, row);
    }
    let terms = row[pair.slot];
    if (terms === undefined) {
      terms = this.modelled(pair.option, at, pair.target, pair.ask);
      row[pair.slot] = terms;
    }
    return terms;
  }

  /** The Options on offer at `at`, at each of their targets. */
  pairsAt(at: Situation): readonly Pair[] {
    let pairs = this.offered.get(at);
    if (!pairs) {
      pairs = this.offeredOf(at, "whole");
      this.offered.set(at, pairs);
    }
    return pairs;
  }

  /** The state `leaves` leaves the body in from `at` after `seconds` s, made once: the first made for alike leaves (`madeFrom`). */
  child(at: Situation, leaves: Leaves, seconds: number): Situation {
    let made = this.children.get(at);
    if (!made) {
      made = [];
      this.children.set(at, made);
    }
    for (let i = 0; i < made.length; i++) if (madeFrom(made[i]!, leaves, seconds)) return made[i]!.state;
    const where = leaves.where;
    const velocity = leaves.velocity;
    const state = this.place(at, leaves, seconds);
    made.push({
      x: where?.x, z: where?.z, face: where?.face, around: leaves.around, posture: leaves.posture,
      vx: velocity?.x, vz: velocity?.z, grace: leaves.grace, seconds, state,
    });
    return state;
  }

  /** What the path that brought `tally` and ends at `end` is worth, priced whole (`Objective.worth`). */
  price(tally: Tally, end: Situation): number {
    const path = this.path;
    path.dealt = tally.dealt;
    path.taken = tally.taken;
    path.orders = tally.orders;
    path.seconds = tally.seconds;
    path.end = end;
    const worth = this.objective.worth(path, this.root, this.obedience);
    if (!Number.isFinite(worth)) throw new Error(`a path is worth ${worth}`);
    return worth;
  }

  /** The model a line runs `pair` by from `at`, `seconds` s into the horizon: an open one's to the horizon. */
  termsOf(pair: Pair, at: Situation, seconds: number): Terms {
    if (!pair.option.open) return this.modelAt(pair, at)!;
    return this.modelled(pair.option, at, pair.target, { until: Math.max(0, this.horizon - seconds) })!;
  }

  /** A step of a line, made anew: what a tree's edge keeps, an open one held to the horizon. */
  stepOf(pair: Pair, at: Situation, from: Tally): Step {
    return this.stepInto(blankStep(), pair, at, from);
  }

  /** What a step cut (`Step.cut`) from `at` is worth: each way it ends priced where it leaves the body, by its chance. */
  cutWorth(at: Situation, step: Step): number {
    let worth = 0;
    for (let i = 0; i < step.terms.outcomes.length; i++) {
      const outcome = step.terms.outcomes[i]!;
      worth += outcome.chance * this.price(step, unchanged(outcome.leaves) ? at : this.child(at, outcome.leaves, step.terms.duration));
    }
    return worth;
  }

  /**
   * The worth of the line through `pair` from `at`, after what the path brought before it (`from`);
   * then, where it ends, the best line `left` - 1 Options deep (`best`) where `left` is more than 1,
   * else the leaf (`leaf`: whole where `left` is 1, arrived where 0).
   */
  line(pair: Pair, at: Situation, left: number, from: Tally): number {
    const step = this.stepInto(this.frames[this.depth] ??= blankStep(), pair, at, from);
    const terms = step.terms;
    if (step.cut) return this.cutWorth(at, step);
    this.depth++;
    let worth = 0;
    for (let i = 0; i < terms.outcomes.length; i++) {
      const outcome = terms.outcomes[i]!;
      const end = this.child(at, outcome.leaves, terms.duration);
      worth += outcome.chance * (left > 1 ? this.best(end, left - 1, step) : this.leaf(end, left === 1 ? "whole" : "arrived", step));
    }
    this.depth--;
    return worth;
  }

  /**
   * **Where a line ends** (`Reach`), worth what `score` finds there, found once for each reach and
   * tally a state is reached with. The tally's four numbers are copied where it is found afresh: the
   * caller can reuse the step that holds them.
   */
  leaf(at: Situation, reach: Reach, from: Tally): number {
    let row = this.scores.get(at);
    if (!row) {
      row = [];
      this.scores.set(at, row);
    }
    const { dealt, taken, orders, seconds } = from;
    for (const entry of row) {
      if (entry.reach === reach && Object.is(entry.seconds, seconds) && Object.is(entry.dealt, dealt)
        && Object.is(entry.taken, taken) && Object.is(entry.orders, orders)) return entry.worth;
    }
    const worth = this.score(at, reach, from);
    row.push({ reach, dealt, taken, orders, seconds, worth });
    return worth;
  }

  /**
   * The model of `option` at `target` from `at`, asked as `ask` says, with its damage as measured
   * where it is (`Searched.optionLifeCorrection`).
   */
  private modelled(option: Option, at: Situation, target: number, ask: Ask): Terms | null {
    const terms = option.model(at, target, ask);
    return terms && (this.damageAt?.(at)?.(terms, option, target) ?? terms);
  }

  /** Whether a pair is a walk to a site (`Option.sites`). */
  private toSite({ option, target }: Pair): boolean {
    return target < option.targets.length && this.sites.has(option.targets[target]!);
  }

  /**
   * Whether a leaf that reads `reach` reads `pair`: a whole one every pair, one where a walk has
   * arrived all but a walk to a site, a held one the open Options only.
   */
  private reads(pair: Pair, reach: Reach): boolean {
    return reach === "whole" || (reach === "held" ? pair.option.open : !this.toSite(pair));
  }

  /**
   * The Options on offer at `at`, at each of their targets, out of the pairs a leaf that reads
   * `reach` reads (`reads`). A pair it leaves out is not modelled.
   */
  private offeredOf(at: Situation, reach: Reach): Pair[] {
    const found: Pair[] = [];
    for (const option of this.options) {
      if (at === this.root && option.targets.length === 0 && !onOffer(option, at, 0)) continue;
      const offset = this.offsets.get(option)!;
      for (let target = 0; target < Math.max(1, option.targets.length); target++) {
        const pair = this.descriptors[offset + target]!;
        if (this.reads(pair, reach) && this.modelAt(pair, at)) found.push(pair);
      }
    }
    return found;
  }

  /** The offers a leaf that reads `reach` reads at `at`: all of them once found, else those it reads, found once. */
  private readsAt(at: Situation, reach: "held" | "arrived"): readonly Pair[] {
    const all = this.offered.get(at);
    if (all) return all;
    const known = reach === "held" ? this.held : this.arrived;
    let pairs = known.get(at);
    if (!pairs) {
      pairs = this.offeredOf(at, reach);
      known.set(at, pairs);
    }
    return pairs;
  }

  /**
   * **A step of a line** (`Step`): `pair` run from `at`, after a path that brought `from`, an open
   * one held to the horizon (`termsOf`), written into `out`.
   */
  private stepInto(out: Work, pair: Pair, at: Situation, from: Tally): Step {
    const { dealt, taken, orders, seconds } = from;
    const horizon = this.horizon;
    const terms = this.termsOf(pair, at, seconds);
    const share = terms.duration > 0 ? Math.max(0, Math.min(1, (horizon - seconds) / terms.duration)) : 1;
    let chances = 0;
    for (let i = 0; i < terms.outcomes.length; i++) chances += terms.outcomes[i]!.chance;
    if (Math.abs(chances - 1) > CHANCES_SUM) throw new Error(`${pair.option.name(pair.target)}'s outcomes' chances sum to ${chances}`);
    const after = seconds + share * terms.duration;
    const counts = this.weight("taken", seconds, share * terms.duration);
    const dealing = this.weight("dealt", seconds, share * terms.duration);
    out.terms = terms;
    out.dealt = dealt + dealing * share * terms.dealt;
    out.taken = taken + counts * share * terms.taken;
    out.orders = orders + share * terms.orders;
    out.seconds = after;
    out.cut = after >= horizon || pair.option.open;
    return out;
  }

  /** The best line from `at` of any Option on offer there, `left` deep; the path as it is where none is. */
  private best(at: Situation, left: number, from: Tally): number {
    let top = -Infinity;
    const pairs = this.pairsAt(at);
    for (let i = 0; i < pairs.length; i++) top = Math.max(top, this.line(pairs[i]!, at, left, from));
    return top > -Infinity ? top : this.price(from, at);
  }

  /**
   * **What a line's end is worth** (`Reach`): at `at`, the best, to the horizon, of each Option on
   * offer there that leaves the body where it began, run again and again (an open Option,
   * `Option.open`, held, the case of none; unless `held`, any other, `again`), and, where `whole`,
   * of each Option reached at its sites (`Option.sites`: a walk to one, then the best there,
   * `arrived`); the path as it is where none is.
   */
  private score(at: Situation, reach: Reach, from: Tally): number {
    let top = -Infinity;
    // A leaf where a walk has arrived never walks on to a site, and a held leaf reads only open Options.
    // Such a leaf models only the pairs it reads. Most leaves are where a walk arrives, so modelling every
    // walk from each of them would be most of a search's cost.
    const pairs = reach === "whole" ? this.pairsAt(at) : this.readsAt(at, reach);
    for (let i = 0; i < pairs.length; i++) {
      const pair = pairs[i]!;
      if (pair.option.open) top = Math.max(top, this.line(pair, at, 1, from));
      else if (reach === "held") continue;
      else if (this.toSite(pair)) {
        if (reach === "whole") top = Math.max(top, this.line(pair, at, 0, from));
      } else top = Math.max(top, again(this, pair, at, from));
    }
    return top > -Infinity ? top : this.price(from, at);
  }
}

/**
 * **A step of a line** (`SearchSpace.stepOf`): its Option's model, and what the path has brought
 * once it has run (`Tally`), what it brings counted by the share of its time within the horizon;
 * an open Option held to the horizon, or one the horizon cuts, ends the path (`cut`).
 */
export interface Step extends Tally {
  readonly terms: Terms;
  readonly cut: boolean
}
/** A step as it is written (`stepInto`). */
type Work = { -readonly [K in keyof Step]: Step[K] };
/** No model yet: what a step is made with before it is written. */
const UNPRICED = notPriced("no model is written yet");
const UNWRITTEN: Terms = Object.freeze({ duration: 0, dealt: 0, taken: 0, orders: 0, outcomes: Object.freeze([]),
  from: Object.freeze({ duration: UNPRICED, dealt: UNPRICED, taken: () => UNPRICED, leaves: UNPRICED }) });
const blankStep = (): Work => ({ terms: UNWRITTEN, dealt: 0, taken: 0, orders: 0, seconds: 0, cut: false });
/** A path that has brought nothing yet: where every line begins. */
export const UNBEGUN: Tally = Object.freeze({ dealt: 0, taken: 0, orders: 0, seconds: 0 });
