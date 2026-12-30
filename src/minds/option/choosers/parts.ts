import { deepFreeze } from "../../../core/state.ts";
import { handSet } from "../../../core/hand-set.ts";
import { choice, MORE_THAN_NONE, NOT_NEGATIVE, number, optionalChoice, WHOLE, type PartField } from "../../../parts/fields.ts";
import type { ConfigFor, PartLookup } from "../../../parts/lookup.ts";
import type { ChooserMaking, ChooserPart } from "../contract/parts.ts";
import { anyBody, slotOne, type PartConfig, type Supplied } from "../../../parts/parts.ts";
import { whenEmpty } from "../../../parts/tree.ts";
import { FEW_TERMS_PART } from "./objectives.ts";
import type { Objective, Obedience, ObedienceLevel } from "../contract/objective.ts";
import type { Situation } from "../contract/situation.ts";
import { randomStream } from "../../../core/math/random.ts";
import { OBEDIENCE, STEADY } from "./obedience.ts";
import type { Deciding, Holding } from "./select-set.ts";
import { chooser, searching } from "./chooser.ts";
import { CorrectedChooser, Correction } from "./correction.ts";
import { LEAVES, type LeafName, type TailReach } from "./leaves.ts";
import { pricedLines, priorLines, COLD, treeSearch, warmStart } from "./tree-search.ts";
import { search } from "./search.ts";
import { searchOrderPrior, type PriorTarget } from "../predictions/search-order-prior.ts";
import { dataAt } from "../../catalog/versioned.ts";

/**
 * How long a searching chooser keeps the target an option runs at (`Deciding.keep`) unless its
 * config says (`SearchConfig.keep`), s: one left sooner, for another near alike, was chosen for a
 * worth it was never given the time to earn, and two such are walked toward by turns.
 */
const KEEP = handSet({
  name: "KEEP", sort: "preference", field: "keep",
  says: "How long a chooser keeps the target an Option runs at before it may take another, s.",
  value: 1,
});

/**
 * How long the valued chooser holds its price of a foe other than its focus (`Holding`): until
 * that foe has moved `moved` m about the body, gone down or got up, or `rethink` s have passed.
 */
const HELD_FOE = handSet({
  name: "HELD_FOE", sort: "own",
  says: "How long a chooser holds its price of a foe other than its focus: until that foe has moved this far, m,"
    + " or this long has passed, s.",
  value: { moved: .3, rethink: .6 },
});

/** The valued chooser's hold of each other foe's situation (`HELD_FOE`), by the foe. */
const FOE_HOLDING: Holding = Object.freeze({
  rethink: HELD_FOE.rethink,
  key: (other: Situation) => other.focus?.id ?? "",
  drift: (other: Situation) => {
    const foe = other.focus;
    const centre = other.sight.view.legs.centre;
    if (!foe) return [];
    return [{ at: [foe.centre.x - centre.x, foe.centre.z - centre.z], within: HELD_FOE.moved }, { at: [foe.down ? 1 : 0], within: 1 / 2 }];
  },
});

/**
 * How many options deep the valued chooser searches: the one it takes, or that and the best from
 * where it leaves the body (`searching`).
 */
const VALUED_DEPTHS: readonly number[] = Object.freeze([1, 2]);

/**
 * How far ahead the valued chooser looks unless its config says (`ValuedConfig.horizon`), s: set
 * so that from every posture the body lies in, a way up's standing falls within it.
 */
const HORIZON = handSet({
  name: "HORIZON", sort: "preference", field: "horizon",
  says: "How far ahead a searching chooser looks, s.",
  value: 20,
});

/** A depth other than those the valued chooser looks (`VALUED_DEPTHS`), as a fault. */
const depthFaults = (depth: number): readonly string[] =>
  VALUED_DEPTHS.includes(depth) ? [] : [`depth: ${VALUED_DEPTHS.join(" or ")}`];

/**
 * **What a chooser that prices by a search is given**: how far ahead it looks, s (`horizon`;
 * `HORIZON` unless given), what a metre walked as ordered is worth, life (`obedience`, a level of
 * `OBEDIENCE`; steady, `STEADY`, unless given), the margin of worth, life, within which it chooses
 * by chance (`Chance`), none unless given, which choices run beside others (`beside`: a punch only where
 * worth more than resting, `Deciding.aboveRest`; every one whose claims are free unless given), the objective it
 * prices options by (`objective`, a
 * part of role `objective`; the few terms, `FEW_TERMS_PART`, unless given).
 */
interface SearchConfig {
  readonly horizon?: number;
  readonly carry?: number;
  readonly keep?: number;
  readonly gains?: number;
  readonly beside?: "above-rest";
  readonly obedience?: ObedienceLevel;
  readonly margin?: number;
  readonly objective?: ConfigFor<"objective"> | null
}

/** **The valued chooser's config**: its depth (`VALUED_DEPTHS`), and what every search is given (`SearchConfig`). */
interface ValuedConfig extends SearchConfig {
  readonly kind: "valued";
  readonly depth: number
}

/**
 * **The settings a person may change of a searching chooser** (`SearchConfig`), each written as
 * none where it is what a config that leaves it out means: its obedience (`OBEDIENCE`, steady),
 * how far ahead it looks (`horizon`, `HORIZON` s), how long the focus keeps moving in the states
 * it reads (`carry`, s: none, standing where it is), how long a running Option's target is
 * kept before another may be taken (`keep`, `KEEP` s), how much more another must then be worth
 * (`gains`, life: anything more), and which Options run beside others (`beside`:
 * every one whose claims are free).
 */
function searchFields<C extends SearchConfig>(): readonly PartField<C>[] {
  const levels = () => OBEDIENCE.map(([value, name]) => [value, name] as const);
  return [
    choice<C, "obedience">("obedience", "Obedience", levels, { preset: "steady" }),
    number<C, "horizon">("horizon", "Horizon", { least: 1, most: 60, step: 1, unit: "s", preset: HORIZON, holds: MORE_THAN_NONE }),
    number<C, "carry">("carry", "Foe keeps moving", { least: 0, most: 2, step: .1, unit: "s", preset: 0, holds: NOT_NEGATIVE }),
    number<C, "keep">("keep", "Keeps the target it runs at", {
      least: 0,
      most: 2,
      step: .1,
      unit: "s",
      preset: KEEP,
      holds: NOT_NEGATIVE,
    }),
    number<C, "gains">("gains", "Leaves it for one worth more by", {
      least: 0,
      most: 1,
      step: .01,
      unit: "",
      preset: 0,
      holds: NOT_NEGATIVE,
    }),
    optionalChoice<C, "beside">("beside", "Runs beside another", "Whatever is free to run", () =>
      [["above-rest", "A punch only where worth more than resting"]]),
  ];
}

/** What is wrong with what a searching chooser is given beside its fields (`SearchConfig.margin`), each a sentence. */
const searchFaults = (config: SearchConfig): readonly string[] =>
  config.margin === undefined || Number.isFinite(config.margin) && config.margin >= 0 ? [] : ["margin: a finite worth, not negative"];

/** When a searching chooser decides and what it then runs (`Deciding`), as `config` says. */
const decidingBy = (config: SearchConfig, rethink: number): Deciding =>
  ({ rethink, keep: config.keep ?? KEEP, gains: config.gains ?? 0, aboveRest: config.beside === "above-rest" });

/** A searching chooser's slots: the objective it prices a path by, the few terms (`FEW_TERMS_PART`) where empty. */
const OBJECTIVE_SLOTS = Object.freeze([slotOne("objective", "Objective", "objective", true)]);
const objectiveSupplied = (config: PartConfig): readonly Supplied[] =>
  whenEmpty(OBJECTIVE_SLOTS, config, { objective: FEW_TERMS_PART.defaults });

/** A searching chooser's obedience, as `config` names it, and its objective, made by `parts`. */
function pricing(config: SearchConfig, parts: PartLookup): { readonly obedience: Obedience; readonly objective: Objective } {
  const given = config.objective ?? FEW_TERMS_PART.defaults;
  return {
    obedience: OBEDIENCE.find(([value]) => value === config.obedience)?.[2] ?? STEADY,
    objective: parts.of("objective", given).make(given),
  };
}

/**
 * **Valued**: each option worth its lines in life, searched to its depth over its horizon (`searching`), each path
 * priced by its objective (`Objective.worth`), its orders at its obedience; a running option with
 * targets keeps the one it runs at as long as its config says (`keep`), `KEEP` s unless given.
 */
export const VALUED_CHOOSER = deepFreeze<ChooserPart<ValuedConfig>>({
  role: "chooser", label: "By worth",
  fields: searchFields<ValuedConfig>(),
  slots: OBJECTIVE_SLOTS, supplies: objectiveSupplied,
  defaults: { kind: "valued", depth: 2 },
  keys: { kind: true, depth: true, horizon: true, carry: true, keep: true, gains: true, beside: true,
    obedience: true, margin: true, objective: true },
  fits: anyBody,
  faults: (config: ValuedConfig) => [...depthFaults(config.depth), ...searchFaults(config)],
  make: ({ config, options, seed, parts, exchange, rethink }) => {
    const { obedience, objective } = pricing(config, parts);
    const horizon = config.horizon ?? HORIZON;
    const searched = {
      options, objective, obedience, horizon, exchange, carry: config.carry ?? 0, depth: config.depth,
    };
    return chooser({ options, appraise: searching((now) => search(now, searched)), deciding: decidingBy(config, rethink),
      chance: { margin: config.margin ?? 0, seed }, objective, holding: FOE_HOLDING, own: {} });
  },
});

/** How many runs the tree chooser makes a decision unless its config says (`TreeConfig.runs`). */
const RUNS = handSet({
  name: "RUNS", sort: "preference", field: "runs",
  says: "How many runs the tree chooser makes a decision.",
  value: 50,
});

/**
 * How far the tree chooser looks beyond an Option's worth unless its config says
 * (`TreeConfig.exploration`), in spreads of its siblings' worths.
 */
const EXPLORATION = handSet({
  name: "EXPLORATION", sort: "preference", field: "exploration",
  says: "How far the tree chooser looks beyond an Option's worth, in spreads of its siblings' worths.",
  value: 1,
});

/**
 * **What a tree chooser is given**, beside its kind: its runs a search (`RUNS` unless given), how far it explores
 * (`EXPLORATION` unless given), what its leaves are worth (`LEAVES`, the tail unless given), how
 * far their tail reaches (`tail`, `TailReach`; whole unless given), and whether a run-again's ends
 * are priced where they land (`ends`; held unless given), whether an Option's first run prices every
 * way it can end (`first`; one, drawn by its chance, unless given), whether it keeps its work (`keeps`, s:
 * what its last search found past each Option's first step at its root, `liftOf`, as evidence of as
 * many runs as it stood on, fading by half each so long; none kept unless given), how much a state
 * is worth its best line against the mean of its lines (`best`, its best alone unless given),
 * whether a prior guides its runs (`prior`, PUCT; none unless given), and what every search is
 * given (`SearchConfig`).
 */
interface TreeSettings extends SearchConfig {
  readonly runs?: number;
  readonly exploration?: number;
  readonly leaf?: LeafName;
  readonly tail?: TailReach;
  readonly ends?: "landed";
  readonly first?: "every";
  readonly keeps?: number;
  readonly best?: number;
  readonly prior?: PriorTarget
}

/** **The tree chooser's config** (`TreeSettings`). */
interface TreeConfig extends TreeSettings { readonly kind: "tree" }

/** The tree's runs a search (`TreeConfig.runs`), `RUNS` written as none. */
const RUNS_FIELD = number<TreeConfig, "runs">("runs", "Runs", { least: 1, most: 1000, step: 1, unit: "", preset: RUNS, holds: WHOLE });

/** How far the tree looks beyond an Option's worth (`TreeConfig.exploration`), `EXPLORATION` written as none. */
const EXPLORATION_FIELD = number<TreeConfig, "exploration">("exploration", "Exploration", {
  least: 0,
  most: 10,
  step: .1,
  unit: "",
  preset: EXPLORATION,
  holds: NOT_NEGATIVE,
});

/**
 * How much a state in the tree is worth its best line against the mean of its lines
 * (`TreeConfig.best`, `backedUp`), its best alone written as none.
 */
const BEST_FIELD = number<TreeConfig, "best">("best", "Best line's weight", { least: 0, most: 1, step: .1, unit: "", preset: 1 });

/**
 * The tree's warm start (`TreeConfig.keeps`, `warmStart`), the seconds what it kept fades by half in:
 * none kept written as none (0).
 */
const KEEPS_FIELD = number<TreeConfig, "keeps">("keeps", "Warm start (half-life)", {
  least: 0,
  most: 5,
  step: .1,
  unit: "s",
  preset: 0,
  holds: MORE_THAN_NONE,
});

/** The tree's kind of leaf (`LEAVES`), the tail written as none; shown where there is more than one. */
const LEAF_FIELD = choice<TreeConfig, "leaf">("leaf", "Leaf", () => {
  return Object.entries(LEAVES).map(([name, leaf]) => [name as LeafName, leaf.label] as const);
}, { preset: "tail" });

/**
 * How far the tree's leaves' tail reaches (`TreeConfig.tail`, `TailReach`): whole, as well walking
 * to each site, written as none.
 */
const TAIL_FIELD = optionalChoice<TreeConfig, "tail">("tail", "A leaf's tail", "Walks on to each site", () =>
  [["risen", "Walks on only while it is down"]]);

/**
 * Where a leaf's tail prices a way an Option run again leaves the body (`TreeConfig.ends`,
 * `Searched.lands`): held there to the horizon, written as none, or where it lands (`landed`).
 */
const ENDS_FIELD = optionalChoice<TreeConfig, "ends">("ends", "A run-again's ends", "Held to the horizon", () =>
  [["landed", "Priced where they land"]]);

/**
 * What an Option's first run in the tree prices (`TreeConfig.first`, `treeSearch`): one way it can
 * end, drawn by its chance, written as none, or every one by its chance (`every`), which leaves no
 * luck in the worth of an Option run once.
 */
const FIRST_FIELD = optionalChoice<TreeConfig, "first">("first", "An Option's first run prices", "One way it ends, drawn", () =>
  [["every", "Every way it can end"]]);

/**
 * What guides the tree's runs (`prior`, `treeSearch`): their worths alone (UCT, none), or as well
 * what the body does at each state, learned (PUCT, `searchOrderPrior`), fitted to the Option the
 * selection took (`took`).
 */
const PRIOR_FIELD = optionalChoice<TreeConfig, "prior">("prior", "Runs are guided by", "Their worths alone", () =>
  [["took", "A prior of what the selection took"]]);

/** What a tree chooser's config may hold beside its kind (`TreeSettings`). */
const TREE_KEYS = Object.freeze({
  runs: true, exploration: true, leaf: true, tail: true, ends: true, first: true,
  keeps: true, best: true, prior: true,
  horizon: true, carry: true, keep: true, gains: true, beside: true, obedience: true, margin: true, objective: true,
} as const);

/** The data a tree chooser of `config` reads. */
const treeReads = (config: TreeSettings) =>
  [...LEAVES[config.leaf ?? "tail"].reads, ...config.prior ? ["search-order-prior"] as const : []];

/**
 * **The tree search as a chooser is made of it** (`chooser`): each option worth the mean of its runs in a Monte Carlo
 * tree search over its horizon (`treeSearch`), each path priced by its objective (`Objective.worth`), its orders at
 * its obedience; its draws from one stream begun at its seed, kept in its state.
 */
function treePrices({ config, options, seed, parts, body, exchange, rethink, data }: Omit<ChooserMaking, "config"> & {
  readonly config: TreeSettings;
}): Parameters<typeof chooser>[0] {
  const { obedience, objective } = pricing(config, parts);
  const horizon = config.horizon ?? HORIZON;
  const runs = config.runs ?? RUNS;
  const exploration = config.exploration ?? EXPLORATION;
  const stream = randomStream(seed);
  const warm = config.keeps === undefined ? null : warmStart(options, config.keeps);
  const searched = {
    options, objective, obedience, horizon, exchange, carry: config.carry ?? 0,
    lands: config.ends === "landed",
    runs, exploration,
    best: config.best ?? 1, stream, everyEnd: config.first === "every", start: warm?.start ?? COLD,
    leaf: LEAVES[config.leaf ?? "tail"].make(body, config.tail ?? "whole", data),
    prior: config.prior ? searchOrderPrior(dataAt("search-order-prior", data), config.prior, body) : null,
  };
  return {
    options,
    appraise: searching((now) => pricedLines(treeSearch(now, searched))),
    deciding: decidingBy(config, rethink),
    chance: { margin: config.margin ?? 0, seed },
    objective,
    holding: FOE_HOLDING,
    own: { tree: stream.state, ...(warm ? { warm: warm.state } : {}) },
  };
}

/**
 * **By tree**: each option worth what a tree search finds of it (`treePrices`); a running option with
 * targets keeps the one it runs at as long as its config says (`keep`), `KEEP` s unless given.
 */
export const TREE_CHOOSER = deepFreeze<ChooserPart<TreeConfig>>({
  role: "chooser", label: "By tree",
  fields: [
    ...searchFields<TreeConfig>(),
    ...Object.keys(LEAVES).length > 1 ? [LEAF_FIELD] : [],
    TAIL_FIELD, ENDS_FIELD, FIRST_FIELD, RUNS_FIELD, EXPLORATION_FIELD, BEST_FIELD, KEEPS_FIELD, PRIOR_FIELD,
  ],
  slots: OBJECTIVE_SLOTS, supplies: objectiveSupplied,
  defaults: { kind: "tree" },
  reads: treeReads,
  keys: { kind: true, ...TREE_KEYS },
  fits: anyBody,
  faults: searchFaults,
  make: (making) => chooser(treePrices(making)),
});

/** The most the correction adds to a price, either way (`CorrectedConfig.most`). */
export const MOST = handSet({
  name: "MOST", sort: "own",
  says: "The most a learned correction adds to an Option's price or takes from it, life.",
  value: 5,
});

/**
 * **The corrected chooser's config**: a tree chooser's settings, and whether a trainer answers its correction (`learning`),
 * which only a learning environment sets.
 */
interface CorrectedConfig extends TreeSettings {
  readonly kind: "corrected";
  readonly learning?: true
}

/**
 * **By tree, corrected**: the tree chooser, with a learned number added to each of its prices (`Correction`). With no trainer
 * to answer it, it is the tree chooser. Not offered: there is nothing learned to pick yet.
 */
export const CORRECTED_CHOOSER = deepFreeze<ChooserPart<CorrectedConfig>>({
  role: "chooser", label: "By tree, corrected", offered: false, fields: [],
  slots: OBJECTIVE_SLOTS, supplies: objectiveSupplied,
  defaults: { kind: "corrected" },
  reads: treeReads,
  keys: { kind: true, learning: true, ...TREE_KEYS },
  fits: anyBody,
  faults: searchFaults,
  make: (making) => {
    const priced = treePrices(making);
    if (!making.config.learning) return chooser(priced);
    const { options, body, rethink } = making;
    const correction = new Correction({ options, body, most: MOST, rethink });
    const appraise = correction.correcting(priced.appraise);
    const own = { ...priced.own, correction: correction.state };
    return new CorrectedChooser(chooser({ ...priced, appraise, own }), correction);
  },
});

/** **The learned chooser's config**: what every search is given (`SearchConfig`), its one step priced by it. */
interface UnsearchedConfig extends Omit<SearchConfig, "margin"> { readonly kind: "unsearched" }

/**
 * **Learned, no search**: each Option worth the chance that a search would take it (`searchOrderPrior`), read once
 * from what its first step brings and where it leaves the body (`priorLines`), never from its name. It
 * draws one by those chances: a body lying down braces at most looks and gets up at one, so the
 * likeliest at every look never got up.
 */
export const UNSEARCHED_CHOOSER = deepFreeze<ChooserPart<UnsearchedConfig>>({
  role: "chooser", label: "Learned, no search",
  fields: searchFields<UnsearchedConfig>(), slots: OBJECTIVE_SLOTS, supplies: objectiveSupplied,
  defaults: { kind: "unsearched" }, reads: () => ["search-order-prior"],
  keys: { kind: true, horizon: true, carry: true, keep: true, gains: true, beside: true, obedience: true, objective: true },
  fits: anyBody, faults: searchFaults,
  make: ({ config, options, seed, parts, body, exchange, rethink, data }) => {
    const { obedience, objective } = pricing(config, parts);
    const horizon = config.horizon ?? HORIZON;
    const searched = { options, objective, obedience, horizon, exchange, carry: config.carry ?? 0 };
    const prior = searchOrderPrior(dataAt("search-order-prior", data), "took", body);
    const appraise = searching((now) => pricedLines(priorLines(now, searched, prior)));
    return chooser({ options, appraise, deciding: decidingBy(config, rethink), chance: { margin: null, seed },
      objective, holding: FOE_HOLDING, own: {} });
  },
});

/** The drills' chooser, by kind alone. */
interface RankedConfig { readonly kind: "ranked" }

/**
 * **Ranked**, the drills' chooser: each option worth its place in its mind's options, the first the
 * most, at its first target. Firm orders are carried out first (`Option.bound`); else the first
 * option on offer runs, then the first of the rest whose claims are still free. Nothing is priced,
 * searched or drawn, so a drill drives its skills by a fixed order, fast and the same each time;
 * which option a fight should choose is the valued and tree choosers' question. Not offered.
 */
export const RANKED_CHOOSER = deepFreeze<ChooserPart<RankedConfig>>({
  role: "chooser", label: "By rank", offered: false, fields: [], slots: [],
  defaults: { kind: "ranked" }, keys: { kind: true }, fits: anyBody, faults: () => [],
  make: ({ options, seed, rethink }) =>
    chooser({ options, appraise: (option, i, _now, target) =>
      ({ name: option.name(target), kind: option.kind, worth: options.length - i, terms: null, moves: null, letGo: 0 }),
      deciding: { rethink, keep: 0, gains: 0 }, chance: { margin: 0, seed }, objective: null, holding: null, own: {} }),
});

declare module "../contract/parts.ts" {
  interface ChooserConfigs {
    readonly valued: ValuedConfig;
    readonly tree: TreeConfig;
    readonly corrected: CorrectedConfig;
    readonly unsearched: UnsearchedConfig;
    readonly ranked: RankedConfig;
  }
}
