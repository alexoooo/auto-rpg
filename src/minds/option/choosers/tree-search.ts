import type { Option } from "../contract/option.ts";
import type { Situation } from "../contract/situation.ts";
import type { Tally } from "../contract/objective.ts";
import { exp, log } from "../../../core/math/real.ts";
import type { Terms } from "../contract/terms.ts";
import { type Pair, type Searched, SearchSpace, type Step, UNBEGUN } from "./space.ts";
import type { Leaf } from "./leaves.ts";
import { END_UNPRICED, foeSource, type Lines, type PricedLine } from "./search.ts";
import type { PriorAt } from "../predictions/search-order-prior.ts";
import { offeredOf } from "../predictions/value/state-value.ts";
import type { Offered } from "../contract/predictors.ts";
import { searchRoot } from "../situation/imagined.ts";
import { graceAt } from "../situation/reach-memory.ts";

/** A completed tree's lookup captures only root prices, without its nodes or search workspace. */
export function pricedLines(prices: readonly PricedLine[]): Lines {
  return (option, target) => {
    for (let i = 0; i < prices.length; i++) {
      const priced = prices[i]!;
      if (priced.pair.option === option && priced.pair.target === target) return priced;
    }
    return null;
  };
}

/**
 * What `prior` says of each of `steps`, the Options on offer at the state `now` of the search `at`: its
 * chance there, by what its first step brings and where it leaves the body; null where it has no reading.
 */
function chancesAt(prior: PriorAt, at: SearchSpace, now: Situation, grace: number,
  steps: readonly { readonly pair: Pair; readonly step: Step }[]): readonly number[] | null {
  const offered: Offered[] = [];
  for (const pair of at.pairsAt(now)) {
    const terms = at.modelAt(pair, now);
    if (terms) offered.push(offeredOf(pair.option.kind, pair.option.open, terms));
  }
  return prior(now, now.grace ?? grace, offered, steps.map(({ pair, step }) => ({
    open: pair.option.open,
    seconds: step.terms.duration, dealt: step.terms.dealt, taken: step.terms.taken, price: at.price(step, now),
    where: step.terms.outcomes.reduce((a, b) => b.chance > a.chance ? b : a).leaves.where ?? null,
  })));
}

/**
 * **The Options on offer at `root`, each worth its chance** as `prior` learned what a search takes: one
 * reading an Option, and nothing searched past it. Where the prior has no reading, each is worth its step's price.
 */
export function priorLines(root: Situation, searched: Searched, priorOf: (root: Situation) => PriorAt | null): PricedLine[] {
  root = searchRoot(root);
  const at = new SearchSpace(root, searched);
  const steps = at.pairsAt(root).map((pair) => ({ pair, step: at.stepOf(pair, root, UNBEGUN) }));
  const prior = priorOf(root);
  const chances = prior && steps.length ? chancesAt(prior, at, root, graceAt(root), steps) : null;
  const foe = foeSource(root, searched);
  return steps.map(({ pair, step }, i) =>
    ({ pair, worth: chances ? chances[i]! : at.price(step, root), terms: step.terms, foe, end: END_UNPRICED }));
}

/**
 * **A state in the tree** (`treeSearch`): the state, the path to it (life dealt and taken, orders,
 * s), the runs through it, an edge for each Option on offer there (made when first run through),
 * what its leaf is worth (`floor`), and what it is worth (`worth`, `backedUp`).
 */
interface TreeNode extends Tally {
  readonly at: Situation;
  readonly floor: number;
  runs: number;
  worth: number;
  edges: TreeEdge[] | null
}

/**
 * **An Option in the tree** (`treeSearch`), at its target from its state: its step (`Step`), the
 * state each way it ends leads to (made when first drawn), the runs through it, and what it is
 * worth: cut, its ways of ending priced where they leave the body; else the worths of the states
 * drawn by their chances among those drawn; and its chance among its state's (`TreeSearched.prior`),
 * each alike where no prior reads the state.
 */
interface TreeEdge {
  readonly pair: Pair;
  readonly step: Step;
  readonly ends: (TreeNode | null)[];
  runs: number;
  worth: number;
  chance: number;
  readonly kept?: Kept
}

/**
 * **What a search starts an Option at its root from** (`RootStart`): its lift (`liftOf`), added
 * to its first step's worth at the root, priced afresh, and how many runs it is worth as
 * evidence now.
 */
interface Kept {
  readonly worth: number;
  readonly weight: number
}

/**
 * **What `edge`'s search found past its first step** (its lift): the worth of the states its ways
 * of ending lead to less their leaves' (`TreeNode.floor`), by their chances among those drawn,
 * its kept lift among its runs.
 */
function liftOf(edge: TreeEdge): number {
  const { worth, floor } = endsOf(edge);
  const kept = edge.kept;
  return kept ? (kept.worth * kept.weight + (worth - floor) * edge.runs) / (kept.weight + edge.runs) : worth - floor;
}

/** **What the states `edge`'s ways of ending lead to are worth**, and their leaves, by their chances among those drawn. */
function endsOf(edge: TreeEdge): { readonly worth: number; readonly floor: number } {
  let worth = 0;
  let floor = 0;
  let mass = 0;
  const outcomes = edge.step.terms.outcomes;
  for (let k = 0; k < outcomes.length; k++) {
    const end = edge.ends[k];
    const chance = outcomes[k]!.chance;
    if (end) {
      worth += chance * end.worth;
      floor += chance * end.floor;
      mass += chance;
    }
  }
  return { worth: worth / mass, floor: floor / mass };
}

/**
 * **Where a tree search starts its root** (`treeSearch`), one search at a time: each Option and
 * target's evidence before it runs (`Kept`), none where it has none; and, the search over, what it
 * keeps of the root's Options (`TreeEdge`), each its lift and the runs it stood on, its evidence's
 * among them.
 */
type RootStart = (root: Situation) => {
  kept(pair: Pair): Kept | undefined;
  keep(edges: readonly TreeEdge[]): void;
};

/** **A cold start**: no evidence, nothing kept. */
const COLD_ROOT: ReturnType<RootStart> = Object.freeze({ kept: () => undefined, keep: () => {} });
export const COLD: RootStart = () => COLD_ROOT;

/**
 * **A tree chooser's kept work** (`TreeConfig.keeps`), by the focus searched against (its id, or
 * none): when its last search was, s, and each Option and target at its root then, by its place
 * in the options and its target, its lift (`liftOf`) and the runs it stood on. Plain numbers, in the
 * chooser's state, so a bout saved and loaded searches on from the same.
 */
interface Warm { byFocus: Record<string, { at: number; keys: string[]; worths: number[]; weights: number[] }> }

/**
 * **A warm start** (`RootStart`): what the last search against the same focus kept of its root
 * (`Warm`, its `state`), each Option at the root by its lift (`liftOf`: what its search found
 * past its first step, its first step priced afresh at each root) and its runs, the runs fading
 * by half each `keeps` s since.
 */
export function warmStart(options: readonly Option[], keeps: number): { readonly start: RootStart; readonly state: Warm } {
  const keyOf = (pair: Pair): string => `${options.indexOf(pair.option)}:${pair.target}`;
  const state: Warm = { byFocus: {} };
  return { state, start: (root) => {
    const kept = new Map<string, Kept>();
    const focus = root.focus?.id ?? "";
    const last = state.byFocus[focus];
    if (last && root.time >= last.at) {
      const fade = exp(-log(2) * (root.time - last.at) / keeps);
      last.keys.forEach((key, i) => kept.set(key, { worth: last.worths[i]!, weight: last.weights[i]! * fade }));
    }
    return {
      kept: (pair) => kept.get(keyOf(pair)),
      keep: (edges) => {
        // A cut line is priced at its first step alone: no lift to keep.
        const kept = edges.filter((edge) => !edge.step.cut && edge.runs > 0);
        state.byFocus[focus] = {
          at: root.time,
          keys: kept.map((edge) => keyOf(edge.pair)),
          worths: kept.map((edge) => liftOf(edge)),
          weights: kept.map((edge) => edge.runs + (edge.kept?.weight ?? 0)),
        };
      },
    };
  } };
}

/**
 * **What a state in the tree is worth** (`TreeNode.worth`): its best line by `best` and the mean of
 * its lines by the rest. Its best line, the more of its floor and its best Option run or kept: the
 * models are the mind's own, so its best line found, never less than its leaf. The mean of its
 * lines: its floor as one run and each Option by the runs it stood on, a kept one's evidence among
 * them.
 */
function backedUp(node: TreeNode, best: number): number {
  let top = node.floor;
  let sum = node.floor;
  let weight = 1;
  const edges = node.edges;
  if (edges) for (let i = 0; i < edges.length; i++) {
    const edge = edges[i]!;
    const runs = edge.runs + (edge.kept?.weight ?? 0);
    if (edge.runs > 0 || edge.kept) top = Math.max(top, edge.worth);
    sum += edge.worth * runs;
    weight += runs;
  }
  return top + (1 - best) * (sum / weight - top);
}

/**
 * **What the tree search is given** (`treeSearch`): what every search is given (`Searched`), its
 * runs, how far it explores, its best line's weight against its lines' mean, the stream its draws
 * come from, whether an Option's first run makes every way it can end (`everyEnd`), its leaf, what
 * its root's Options start from, and what makes the prior that guides its runs, where one does.
 */
export interface TreeSearched extends Searched {
  readonly runs: number;
  readonly exploration: number;
  readonly best: number;
  readonly stream: { next(): number };
  readonly everyEnd: boolean;
  readonly leaf: Leaf;
  readonly start: RootStart;
  readonly prior?: ((root: Situation) => PriorAt | null) | null;
}

/**
 * **The tree chooser's search at `root`**: `runs` runs of a Monte Carlo tree search over the
 * states its Options' models lead to (`SearchSpace`), `stream` drawing the ways they end. A run goes down
 * from `root`, at each state taking the first Option on offer there that no run has taken, else the
 * one of best bound (its worth and `exploration` times the spread of its siblings' worths, by how
 * few of the state's runs it has had), the fewer runs on a tie. At each Option one way it ends,
 * drawn by its chance. It ends at the first state it makes, worth its leaf (`leaf`, whole), with
 * `everyEnd` beside every other way its Option can end, so an Option run once is worth what its ways
 * of ending are by their chances and not the one a draw gave it; or
 * where its Option is cut (`cutWorth`); then each Option and state it went through is worth again
 * what lies below it (`TreeEdge`; a state its best line by `best`, `backedUp`). Every Option on
 * offer at `root` is run at least once. Its root's Options start from what `start` gives them, as
 * evidence of as many runs as it says. Where a `prior` guides it (PUCT, at a root whose two bodies
 * it was fitted on), each Option's chance there (`PriorAt`) guides the runs: past the root's first
 * runs, a run takes the Option of best bound by its worth (an untried one its state's leaf) and
 * `exploration` times the spread of its state's worths, its chance and the square root of the
 * state's runs over one more than its own, the likelier on a tie.
 */
export function treeSearch(root: Situation, searched: TreeSearched): PricedLine[] {
  const { runs, exploration, best, stream, everyEnd, start } = searched;
  root = searchRoot(root);
  const at = new SearchSpace(root, searched);
  const leafAt = searched.leaf(at, root);
  const nodeAt = (state: Situation, from: Tally): TreeNode => {
    const floor = leafAt.worth(state, from);
    return {
      at: state, dealt: from.dealt, taken: from.taken, orders: from.orders, seconds: from.seconds,
      floor, runs: 0, worth: floor, edges: null,
    };
  };
  const top = nodeAt(root, UNBEGUN);
  const started = start(root);
  const prior = searched.prior?.(root) ?? null;
  // The root's grace, for a state the prior reads whose Option did not reckon its own (as the fitted leaf reads one).
  const grace = prior ? graceAt(root) : 0;
  /** Each of `edges`' chance at `node` (`TreeEdge.chance`): the prior's where it reads the state, else each alike. */
  const chancesOf = (node: TreeNode, edges: TreeEdge[]): void => {
    const chances = prior && edges.length > 1 ? chancesAt(prior, at, node.at, grace, edges) : null;
    for (let i = 0; i < edges.length; i++) edges[i]!.chance = chances ? chances[i]! : 1 / edges.length;
  };
  const edgesOf = (node: TreeNode): TreeEdge[] => {
    if (node.edges) return node.edges;
    const edges: TreeEdge[] = [];
    for (const pair of at.pairsAt(node.at)) {
      const step = at.stepOf(pair, node.at, node);
      const was = node === top ? started.kept(pair) : undefined;
      edges.push({ pair, runs: 0, worth: was?.worth ?? 0, chance: 0, ends: [], step, ...(was && was.weight > 0 ? { kept: was } : {}) });
    }
    if (node === top) for (const edge of edges) node.runs += edge.kept?.weight ?? 0;
    chancesOf(node, edges);
    return node.edges = edges;
  };
  /** The edge a guided run takes from `node` (`prior`): the root's untried first, then the best bound by its chance. */
  const guided = (node: TreeNode, edges: readonly TreeEdge[]): TreeEdge => {
    let low = node.floor;
    let high = node.floor;
    for (const edge of edges) {
      if (node === top && edge.runs === 0) return edge;
      if (edge.runs > 0 || edge.kept) {
        low = Math.min(low, edge.worth);
        high = Math.max(high, edge.worth);
      }
    }
    const scale = exploration * (high - low);
    const spread = Math.sqrt(node.runs);
    let chosen = edges[0]!;
    let bound = -Infinity;
    for (const edge of edges) {
      const ran = edge.runs + (edge.kept?.weight ?? 0);
      const value = (ran > 0 ? edge.worth : node.floor) + scale * edge.chance * spread / (1 + ran);
      if (value > bound || value === bound && edge.chance > chosen.chance) {
        chosen = edge;
        bound = value;
      }
    }
    return chosen;
  };
  /** The edge a run takes from `node`. */
  const pick = (node: TreeNode, edges: readonly TreeEdge[]): TreeEdge => {
    let low = Infinity;
    let high = -Infinity;
    for (const edge of edges) {
      // A kept lift waits on its first step priced afresh.
      if (edge.runs === 0) return edge;
      low = Math.min(low, edge.worth);
      high = Math.max(high, edge.worth);
    }
    const scale = exploration * (high - low);
    const total = log(node.runs);
    let chosen = edges[0]!;
    let bound = -Infinity;
    for (const edge of edges) {
      const value = edge.worth + scale * Math.sqrt(total / (edge.runs + (edge.kept?.weight ?? 0)));
      if (value > bound || value === bound && edge.runs < chosen.runs) {
        chosen = edge;
        bound = value;
      }
    }
    return chosen;
  };
  /** The way `terms` ends that a draw takes, by their chances. */
  const draw = (terms: Terms): number => {
    const outcomes = terms.outcomes;
    let u = stream.next();
    for (let k = 0; k < outcomes.length - 1; k++) {
      u -= outcomes[k]!.chance;
      if (u < 0) return k;
    }
    return outcomes.length - 1;
  };
  /** What `edge` is worth from the states drawn of its ways of ending (`TreeEdge`); a cut edge keeps its own. */
  const reprice = (edge: TreeEdge): void => {
    if (edge.step.cut) return;
    const { worth, floor } = endsOf(edge);
    edge.worth = worth;
    // A kept lift weighs as its runs against this search's, on its first step's worth now.
    const kept = edge.kept;
    if (kept) edge.worth = ((floor + kept.worth) * kept.weight + edge.worth * edge.runs) / (kept.weight + edge.runs);
  };
  const nodes: TreeNode[] = [];
  const taken: TreeEdge[] = [];
  /** One run from the top: down to its first new state or a cut; then every edge and state it went through worth again what lies below. */
  const run = (): void => {
    nodes.length = 0;
    taken.length = 0;
    let node = top;
    for (;;) {
      nodes.push(node);
      const edges = edgesOf(node);
      if (edges.length === 0) break;
      const edge = prior ? guided(node, edges) : pick(node, edges);
      const step = edge.step;
      taken.push(edge);
      if (step.cut) {
        if (edge.runs === 0) edge.worth = at.cutWorth(node.at, step);
        break;
      }
      const k = draw(step.terms);
      const next = edge.ends[k];
      if (next) {
        node = next;
        continue;
      }
      // A new end is the run's last state.
      const made = (way: number): TreeNode => nodeAt(at.child(node.at, step.terms.outcomes[way]!.leaves, step.terms.duration), step);
      if (everyEnd) step.terms.outcomes.forEach((_, way) => { edge.ends[way] = made(way); });
      else edge.ends[k] = made(k);
      break;
    }
    for (let i = taken.length - 1; i >= 0; i--) {
      const edge = taken[i]!;
      edge.runs++;
      reprice(edge);
      const node = nodes[i]!;
      node.worth = backedUp(node, best);
    }
    for (const visited of nodes) visited.runs++;
  };
  for (let k = 0; k < Math.max(runs, edgesOf(top).length); k++) run();
  const edges = top.edges!;
  started.keep(edges);
  // A line cut at its first step is priced by where that step leaves the body (`cutWorth`) and reaches no leaf, so its end is not priced.
  const foe = foeSource(root, searched);
  const line = (pair: Pair, edge: TreeEdge): PricedLine =>
    ({ pair, worth: edge.worth, terms: edge.step.terms, foe, end: edge.step.cut ? END_UNPRICED : leafAt.source });
  return edges.map((edge) => line(edge.pair, edge));
}
