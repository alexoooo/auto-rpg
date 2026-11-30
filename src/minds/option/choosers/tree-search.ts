import type { Option } from "../contract/option.ts";
import type { Situation, Pressure } from "../contract/situation.ts";
import type { Tally } from "../contract/objective.ts";
import { exp, log } from "../../../core/math/real.ts";
import type { Terms } from "../contract/terms.ts";
import { type Pair, type Searched, space, type Step, UNBEGUN } from "./space.ts";
import type { Leaf } from "./leaves.ts";
import { END_UNPRICED, foeSource, type Lines, type PricedLine } from "./search.ts";
import type { PriorAt } from "../predictions/action-prior.ts";
import { offeredOf } from "../predictions/value/fitted-value.ts";
import type { Offered } from "../contract/predictors.ts";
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
 * **A state in the tree** (`treeSearch`): the state, the path to it (life dealt and taken, orders,
 * s), the runs through it, an edge for each Option on offer there (made when first run through),
 * what its leaf is worth (`floor`), and what it is worth (`worth`, `backedUp`).
 */
interface TreeNode extends Tally { readonly at: Situation; readonly floor: number;
  runs: number; worth: number; edges: TreeEdge[] | null }

/**
 * **An Option in the tree** (`treeSearch`), at its target from its state: its step (`Step`), the
 * state each way it ends leads to (made when first drawn, or all at once where `every`), the runs through it, and what it is
 * worth: cut, its ways of ending priced where they leave the body; else the worths of the states
 * drawn by their chances among those drawn; and its chance among its state's (`TreeSearched.prior`),
 * each alike where no prior reads the state.
 */
interface TreeEdge { readonly pair: Pair; readonly step: Step; readonly ends: (TreeNode | null)[]; runs: number; worth: number; chance: number; readonly kept?: Kept }

/**
 * **What a search starts an Option at its root from** (`RootStart`): its worth, and how many runs
 * it is worth as evidence now; with `lift`, its worth is a lift (`liftOf`), added to its first
 * step's worth at the root, priced afresh.
 */
interface Kept { readonly worth: number; readonly weight: number; readonly lift?: true }

/**
 * **What `edge`'s search found past its first step** (its lift): the worth of the states its ways
 * of ending lead to less their leaves' (`TreeNode.floor`), by their chances among those drawn,
 * its kept lift among its runs.
 */
function liftOf(edge: TreeEdge): number {
  const { worth, floor } = endsOf(edge), kept = edge.kept;
  return kept?.lift ? (kept.worth * kept.weight + (worth - floor) * edge.runs) / (kept.weight + edge.runs) : worth - floor;
}

/** **What the states `edge`'s ways of ending lead to are worth**, and their leaves, by their chances among those drawn. */
function endsOf(edge: TreeEdge): { readonly worth: number; readonly floor: number } {
  let worth = 0, floor = 0, mass = 0;
  const outcomes = edge.step.terms.outcomes;
  for (let k = 0; k < outcomes.length; k++) {
    const end = edge.ends[k], chance = outcomes[k]!.chance;
    if (end) { worth += chance * end.worth; floor += chance * end.floor; mass += chance; }
  }
  return { worth: worth / mass, floor: floor / mass };
}

/**
 * **Where a tree search starts its root** (`treeSearch`), one search at a time: each Option and
 * target's evidence before it runs (`Kept`), none where it has none; and, the search over, what it
 * keeps of the root's Options (`TreeEdge`), each its worth and the runs it stood on, its evidence's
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
 * in the options and its target, its worth (or its lift, `liftOf`) and the runs it stood on. Plain numbers, in the
 * chooser's state, so a bout saved and loaded searches on from the same.
 */
interface Warm { byFocus: Record<string, { at: number; keys: string[]; worths: number[]; weights: number[] }> }

/**
 * **A warm start** (`RootStart`): what the last search against the same focus kept of its root
 * (`Warm`, its `state`), each Option at the root by its worth and runs, the runs fading by half
 * each `keeps` s since. With `lift`, each by its lift instead (`liftOf`): what its search found
 * past its first step, its first step priced afresh at each root.
 */
export function warmStart(options: readonly Option[], keeps: number, lift = false): { readonly start: RootStart; readonly state: Warm } {
  const keyOf = (pair: Pair): string => `${options.indexOf(pair.option)}:${pair.target}`, state: Warm = { byFocus: {} };
  return { state, start: (root) => {
    const kept = new Map<string, Kept>(), focus = root.focus?.id ?? "", last = state.byFocus[focus];
    if (last && root.time >= last.at) {
      const fade = exp(-log(2) * (root.time - last.at) / keeps);
      last.keys.forEach((key, i) => kept.set(key, { worth: last.worths[i]!, weight: last.weights[i]! * fade, ...lift ? { lift } : {} }));
    }
    return {
      kept: (pair) => kept.get(keyOf(pair)),
      keep: (edges) => {
        // A cut line is priced at its first step alone: no lift to keep.
        const kept = lift ? edges.filter((edge) => !edge.step.cut && edge.runs > 0) : edges;
        state.byFocus[focus] = { at: root.time, keys: kept.map((edge) => keyOf(edge.pair)), worths: kept.map((edge) => lift ? liftOf(edge) : edge.worth), weights: kept.map((edge) => edge.runs + (edge.kept?.weight ?? 0)) };
      },
    };
  } };
}

/**
 * **What a state in the tree is worth** (`TreeNode.worth`): its best line by `best` and the mean of
 * its lines by the rest. Its best line, the more of its floor and its best Option run or kept: the
 * models are the mind's own, so its best line found, never less than its leaf. The mean of its
 * lines: its floor as one run and each Option by the runs it stood on, a kept one's evidence among
 * them; `byPrior`, its floor as one run and the rest of its runs spread over the Options run by
 * their chances (`TreeEdge.chance`), so where the runs went does not move it.
 */
function backedUp(node: TreeNode, best: number, byPrior: boolean): number {
  let top = node.floor, sum = node.floor, weight = 1;
  const edges = node.edges;
  if (byPrior) {
    let runs = 0, mass = 0, mean = 0;
    if (edges) for (let i = 0; i < edges.length; i++) {
      const edge = edges[i]!, ran = edge.runs + (edge.kept?.weight ?? 0);
      if (ran <= 0) continue;
      top = Math.max(top, edge.worth); runs += ran; mass += edge.chance; mean += edge.chance * edge.worth;
    }
    return top + (1 - best) * ((mass > 0 ? (node.floor + runs * mean / mass) / (1 + runs) : node.floor) - top);
  }
  if (edges) for (let i = 0; i < edges.length; i++) {
    const edge = edges[i]!, runs = edge.runs + (edge.kept?.weight ?? 0);
    if (edge.runs > 0 || edge.kept) top = Math.max(top, edge.worth);
    sum += edge.worth * runs; weight += runs;
  }
  return top + (1 - best) * (sum / weight - top);
}

/**
 * **The tree chooser's search at `root`**: `runs` runs of a Monte Carlo tree search over the
 * states its Options' models lead to (`space`), `stream` drawing the ways they end. A run goes down
 * from `root`, at each state taking the first Option on offer there that no run has taken, else the
 * one of best bound (its worth and `exploration` times the spread of its siblings' worths, by how
 * few of the state's runs it has had), the fewer runs on a tie. At each Option one way it ends,
 * drawn by its chance; where `every`, the first run to take an Option makes every way it ends, so
 * it is worth all of them by their chances from its first run, not the one drawn. It ends at the
 * first state it makes, worth its leaf (`leaf`, whole), or where
 * its Option is cut (`cutWorth`); then each Option and state it went through is worth again what
 * lies below it (`TreeEdge`; a state its best line by `best`, `backedUp`). Every Option on offer
 * at `root` is run at least once. Its root's Options start from what `start` gives them, as
 * evidence of as many runs as it says. Where `alike`, Options made on one model at one target (a
 * search's slot, `Pair.slot`) are one line at each state, the first's, and each priced as it.
 * Where `manners`, Options doing one thing at one target (`Option.does`) are one line at each
 * state: the one whose first step is worth most at a glance (`glance`), or, `likeliest`, the one the
 * prior gives the greatest chance where it reads the state (the chances then shared among the lines
 * kept), at a glance where it does not; at the root each other is priced as that line, less what
 * it is worth less at a glance. Where a `prior` guides it (PUCT,
 * at a root whose two bodies it was fitted on), each Option's chance there (`PriorAt`) guides the runs: past the root's first runs, a run takes
 * the Option of best bound by its worth (an untried one its state's leaf, or its state's worth so
 * far where `untried`) and `exploration` times
 * the spread of its state's worths, its chance and the square root of the state's runs over one
 * more than its own, the likelier on a tie; and where `byPrior`, a state's mean of its lines weighs
 * them by their chances (`backedUp`).
 */
export function treeSearch(root: Situation, searched: Searched & { readonly runs: number; readonly exploration: number; readonly best: number; readonly held: number; readonly stream: { next(): number }; readonly leaf: Leaf; readonly start: RootStart; readonly alike?: boolean; readonly manners?: "best" | "likeliest"; readonly prior?: ((root: Situation) => PriorAt | null) | null; readonly byPrior?: boolean; readonly untried?: boolean; readonly every?: boolean }): PricedLine[] {
  const { runs, exploration, best, held, stream, start } = searched;
  const predictions = root.predictions;
  let pressure: Pressure | undefined;
  root = Object.create(root, { predictions: { value: Object.create(predictions, {
    pressure: { get: () => pressure ??= predictions.pressure.cached() },
  }) } }) as Situation;
  const at = space(root, searched), leafAt = searched.leaf(at, root);
  const nodeAt = (state: Situation, from: Tally): TreeNode => {
    const floor = leafAt.worth(state, from);
    return { at: state, dealt: from.dealt, taken: from.taken, orders: from.orders, seconds: from.seconds, floor, runs: 0, worth: floor, edges: null };
  };
  const top = nodeAt(root, UNBEGUN), started = start(root), prior = searched.prior?.(root) ?? null, byPrior = prior !== null && searched.byPrior === true;
  // The root's grace, for a state the prior reads whose Option did not reckon its own (as the fitted leaf reads one).
  const grace = prior ? graceAt(root) : 0;
  /** Each of `edges`' chance at `node` (`TreeEdge.chance`): the prior's where it reads the state, else each alike; whether the prior read it. */
  const chancesOf = (node: TreeNode, edges: TreeEdge[]): boolean => {
    const offered: Offered[] = [];
    if (prior && edges.length > 1) for (const pair of at.pairsAt(node.at)) { const terms = at.modelAt(pair, node.at); if (terms) offered.push(offeredOf(pair.option.kind, pair.option.open === true, terms)); }
    const chances = prior && edges.length > 1 ? prior(node.at, node.at.grace ?? grace, offered, edges.map(({ pair, step }) => ({ open: pair.option.open === true,
      seconds: step.terms.duration, dealt: step.terms.dealt, taken: step.terms.taken, price: at.price(step, node.at),
      where: step.terms.outcomes.reduce((a, b) => b.chance > a.chance ? b : a).leaves.where ?? null }))) : null;
    for (let i = 0; i < edges.length; i++) edges[i]!.chance = chances ? chances[i]! : 1 / edges.length;
    return chances !== null;
  };
  /** The thing `pair` does at its target, where its manners are one line (`Option.does`); null where it is its own. */
  const doing = (pair: Pair): string | null => searched.manners && pair.option.does !== undefined ? `${pair.option.does} ${pair.target}` : null;
  /** What `step` from `node` is worth at a glance: where its likeliest way of ending leaves the body, worth its leaf; a cut step its own (`cutWorth`). */
  const glance = (node: TreeNode, step: TreeEdge["step"]): number => {
    if (step.cut) return at.cutWorth(node.at, step);
    const likeliest = step.terms.outcomes.reduce((a, b) => b.chance > a.chance ? b : a);
    return leafAt.worth(at.child(node.at, likeliest.leaves, step.terms.duration), step);
  };
  // A cut edge draws no way of ending (`run`): it shares one empty store.
  const edgesOf = (node: TreeNode): TreeEdge[] => {
    if (node.edges) return node.edges;
    const pairs = at.pairsAt(node.at), all: TreeEdge[] = [], slots = new Set<number>();
    for (const pair of pairs) {
      if (searched.alike) { if (slots.has(pair.slot)) continue; slots.add(pair.slot); }
      const step = at.heldStepOf(pair, node.at, node, held), was = node === top ? started.kept(pair) : undefined;
      all.push({ pair, runs: 0, worth: was?.worth ?? 0, chance: 0, ends: [], step, ...(was && was.weight > 0 ? { kept: was } : {}) });
    }
    // The likeliest manner is read from the chances of every manner, the kept sharing theirs; the best at a glance, or where the prior reads nothing, from none.
    const likeliest = searched.manners === "likeliest" && chancesOf(node, all);
    const edges = searched.manners ? oneManner(node, all, likeliest) : all;
    if (node === top) for (const edge of edges) node.runs += edge.kept?.weight ?? 0;
    if (!likeliest) chancesOf(node, edges);
    else { let whole = 0; for (const edge of edges) whole += edge.chance; for (const edge of edges) edge.chance /= whole; }
    return node.edges = edges;
  };
  /** Of `all` the edges at `node`, each manner of a thing done kept only where it is its thing's likeliest (`likeliest`, by its chance) or worth most at a glance. */
  const oneManner = (node: TreeNode, all: readonly TreeEdge[], likeliest: boolean): TreeEdge[] => {
    const edges: TreeEdge[] = [], things = new Map<string, { at: number; by: number }>();
    for (const edge of all) {
      const thing = doing(edge.pair);
      if (thing !== null) {
        const seen = things.get(thing), by = likeliest ? edge.chance : glance(node, edge.step);
        if (seen) { if (by > seen.by) { edges[seen.at] = edge; seen.by = by; } continue; }
        things.set(thing, { at: edges.length, by });
      }
      edges.push(edge);
    }
    return edges;
  };
  /** The edge a guided run takes from `node` (`prior`): the root's untried first, then the best bound by its chance. */
  const guided = (node: TreeNode, edges: readonly TreeEdge[]): TreeEdge => {
    let low = node.floor, high = node.floor;
    for (const edge of edges) {
      if (node === top && edge.runs === 0 && (!edge.kept || edge.kept.lift)) return edge;
      if (edge.runs > 0 || edge.kept) { low = Math.min(low, edge.worth); high = Math.max(high, edge.worth); }
    }
    const scale = exploration * (high - low), spread = Math.sqrt(node.runs), fresh = searched.untried ? node.worth : node.floor;
    let chosen = edges[0]!, bound = -Infinity;
    for (const edge of edges) {
      const ran = edge.runs + (edge.kept?.weight ?? 0), value = (ran > 0 ? edge.worth : fresh) + scale * edge.chance * spread / (1 + ran);
      if (value > bound || value === bound && edge.chance > chosen.chance) { chosen = edge; bound = value; }
    }
    return chosen;
  };
  /** The edge a run takes from `node`. */
  const pick = (node: TreeNode, edges: readonly TreeEdge[]): TreeEdge => {
    let low = Infinity, high = -Infinity;
    for (const edge of edges) {
      // A kept lift waits on its first step priced afresh.
      if (edge.runs === 0 && (!edge.kept || edge.kept.lift)) return edge;
      low = Math.min(low, edge.worth); high = Math.max(high, edge.worth);
    }
    const scale = exploration * (high - low), total = log(node.runs);
    let chosen = edges[0]!, bound = -Infinity;
    for (const edge of edges) {
      const value = edge.worth + scale * Math.sqrt(total / (edge.runs + (edge.kept?.weight ?? 0)));
      if (value > bound || value === bound && edge.runs < chosen.runs) { chosen = edge; bound = value; }
    }
    return chosen;
  };
  /** The way `terms` ends that a draw takes, by their chances. */
  const draw = (terms: Terms): number => {
    const outcomes = terms.outcomes;
    let u = stream.next();
    for (let k = 0; k < outcomes.length - 1; k++) { u -= outcomes[k]!.chance; if (u < 0) return k; }
    return outcomes.length - 1;
  };
  /** What `edge` is worth from the states drawn of its ways of ending (`TreeEdge`); a cut edge keeps its own. */
  const reprice = (edge: TreeEdge): void => {
    if (edge.step.cut) return;
    const { worth, floor } = endsOf(edge);
    edge.worth = worth;
    // Kept worth weighs as its runs against this search's; a kept lift, on its first step's worth now.
    const kept = edge.kept;
    if (kept) edge.worth = ((kept.lift ? floor + kept.worth : kept.worth) * kept.weight + edge.worth * edge.runs) / (kept.weight + edge.runs);
  };
  const nodes: TreeNode[] = [], taken: TreeEdge[] = [];
  /** One run from the top: down to its first new state or a cut; then every edge and state it went through worth again what lies below. */
  const run = (): void => {
    nodes.length = 0; taken.length = 0;
    let node = top;
    for (;;) {
      nodes.push(node);
      const edges = edgesOf(node);
      if (edges.length === 0) break;
      const edge = prior ? guided(node, edges) : pick(node, edges), step = edge.step;
      taken.push(edge);
      if (step.cut) { if (edge.runs === 0) edge.worth = at.cutWorth(node.at, step); break; }
      const k = draw(step.terms), next = edge.ends[k];
      if (next) { node = next; continue; }
      // A new end is the run's last state; where every end is priced at once (`every`), the step's other ends with it.
      const outcomes = step.terms.outcomes, from = node.at;
      for (let j = 0; j < outcomes.length; j++) if (j === k || searched.every && !edge.ends[j]) edge.ends[j] = nodeAt(at.child(from, outcomes[j]!.leaves, step.terms.duration), step);
      break;
    }
    for (let i = taken.length - 1; i >= 0; i--) { const edge = taken[i]!; edge.runs++; reprice(edge); const node = nodes[i]!; node.worth = backedUp(node, best, byPrior); }
    for (const visited of nodes) visited.runs++;
  };
  for (let k = 0; k < Math.max(runs, edgesOf(top).length); k++) run();
  const edges = top.edges!;
  started.keep(edges);
  // A line cut at its first step is priced by where that step leaves the body (`cutWorth`) and reaches no leaf, so its end is not priced.
  const foe = foeSource(root, searched);
  const line = (pair: Pair, edge: TreeEdge): PricedLine => ({ pair, worth: edge.worth, terms: edge.step.terms, foe, end: edge.step.cut ? END_UNPRICED : leafAt.source });
  if (!searched.alike && !searched.manners) return edges.map((edge) => line(edge.pair, edge));
  // Each pair on offer at the root is priced as its own line, or its slot's; a manner not taken as its thing's line, less what it is worth less at a glance.
  const byPair = new Map(edges.map((edge) => [edge.pair, edge])), bySlot = new Map(edges.map((edge) => [edge.pair.slot, edge]));
  const byThing = new Map(edges.flatMap((edge) => { const thing = doing(edge.pair); return thing === null ? [] : [[thing, edge] as const]; }));
  return at.pairsAt(root).map((pair) => {
    const edge = byPair.get(pair) ?? (searched.alike ? bySlot.get(pair.slot) : undefined);
    if (edge) return line(pair, edge);
    const taken = byThing.get(doing(pair)!)!, step = at.heldStepOf(pair, root, top, held);
    return { pair, worth: taken.worth - (glance(top, taken.step) - glance(top, step)), terms: step.terms, foe, end: step.cut ? END_UNPRICED : leafAt.source };
  });
}

/** What a tree search is given (`treeSearch`). */
export type TreeSearched = Parameters<typeof treeSearch>[1];
