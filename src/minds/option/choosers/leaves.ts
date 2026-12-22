import type { FollowedBy, Offered, ValuePredictor } from "../contract/predictors.ts";
import type { BodySpec } from "../../../core/bodies/spec/body.ts";
import type { Situation } from "../contract/situation.ts";
import type { Tally } from "../contract/objective.ts";
import { graceAt } from "../situation/reach-memory.ts";
import { stateValue, offeredOf } from "../predictions/value/state-value.ts";
import type { DataKey } from "../../../core/data/store.ts";
import { dataAt } from "../../catalog/versioned.ts";
import type { Reach, SearchSpace } from "./space.ts";
import { END_UNPRICED } from "./search.ts";
import type { Source } from "../../../skills/framework/profile/source.ts";

/**
 * **What a search's leaf is worth**, made once a search at its `root` over the states it reads
 * (`search`): the worth of a state, after what the path to it brought (`worth`), and where that
 * comes from (`source`), which is where a line that reaches a leaf has its end priced from. It
 * is said once a search, so it is a bound: a state the leaf has no reading of is priced as the
 * tail prices it, and a line cut before it reaches a leaf is not priced at its end at all.
 */
export type Leaf = (search: SearchSpace, root: Situation) => LeafAt;
interface LeafAt {
  worth(at: Situation, from: Tally): number;
  readonly source: Source;
}

/**
 * **A kind of leaf** (`TreeConfig.leaf`): its name on the page, the mind data it reads, and the
 * leaf it makes for a chooser's `body`, once a chooser, its tail reaching as far as `tail` says
 * (`TailReach`), its data read at the Mind's data version `data` (`dataAt`).
 */
interface LeafKind {
  readonly label: string;
  readonly reads: readonly DataKey[];
  make(body: BodySpec, tail: TailReach, data: string | null): Leaf;
}

/**
 * **How far a leaf's tail reaches** (`TreeConfig.tail`): `whole`, as well a walk to each site and
 * what is on offer where it arrives; `arrived`, only what is on offer where the leaf is, as at a
 * walk's arrival, for the tree's own lines walk to the sites; `risen`, that, but whole while the
 * body is down. Standing, each Option leaves the body able to walk to a strike, and counting it
 * makes a wait look as good as a blow; down, that is what getting up is for.
 */
export type TailReach = Extract<Reach, "whole" | "arrived"> | "risen";

/**
 * **The tail** reaching as far as `tail` says (`TailReach`): the best of each Option on offer run again
 * to the horizon or held, and, reaching whole, of a walk to each site (`SearchSpace.leaf`).
 */
const tailLeaf = (tail: TailReach): Leaf => (search, root) => {
  const reach = tail !== "risen" ? tail : root.down ? "whole" : "arrived";
  return { worth: (at, from) => search.leaf(at, reach, from), source: END_UNPRICED };
};

/**
 * **The kinds of leaf**: `tail`, the game's (`tailLeaf`); `state-value`, the path's price and the
 * state value, fitted to what followed the states bouts reached (`predictedLeaf` of `stateValue`),
 * what follows weighed as traded evenly to the horizon (`evenly`); `state-value-by-when`, that
 * value weighed by when it says the life comes (`byWhen`). The state-value kinds read their data
 * (`dataAt("state-value", data)`) as the chooser is made.
 */
export const LEAVES = Object.freeze({
  tail: Object.freeze({ label: "Tail", reads: Object.freeze([]), make: (_body: BodySpec, tail: TailReach) => tailLeaf(tail) }),
  "state-value": Object.freeze({
    label: "State value",
    reads: Object.freeze(["state-value"] as const),
    make: (body: BodySpec, tail: TailReach, data: string | null) =>
      predictedLeaf(stateValue(dataAt("state-value", data), body), evenly, tailLeaf(tail)),
  }),
  "state-value-by-when": Object.freeze({
    label: "State value, by when it comes",
    reads: Object.freeze(["state-value"] as const),
    make: (body: BodySpec, tail: TailReach, data: string | null) =>
      predictedLeaf(stateValue(dataAt("state-value", data), body), byWhen, tailLeaf(tail)),
  }),
} satisfies Readonly<Record<string, LeafKind>>);

/**
 * **A leaf worth its path priced with what `value` says follows there** (`ValuePredictor`): the
 * life dealt and taken over the seconds the path leaves to the horizon added to the path's, as if
 * it ran there, each weighed by `weighing`;
 * the state read with the Options on offer as their models price one try, where it reads any
 * (`Valued.offers`), and the reach's grace
 * its own where its Option reckoned it, else the root's. The tail's (`tailOf`) where `value` has no
 * reading of the state, and through a search it has no reader for.
 */
function predictedLeaf(value: ValuePredictor, weighing: Weighing, tailOf: Leaf): Leaf {
  return (search, root) => {
    // The root's grace is read at every search, one with no reader too: reading it counts the reach memory to now.
    const grace = graceAt(root);
    const valued = value.from(root);
    const tail = tailOf(search, root);
    if (!valued) return tail;
    const read = valued.read;
    // A state's reading, by the seconds left, read once: a state is reached again by other lines (`SearchSpace`'s states, made once).
    const readings = new Map<Situation, Map<number, readonly FollowedBy[] | null>>();
    const followedAt = (at: Situation, left: number): readonly FollowedBy[] | null => {
      let byLeft = readings.get(at);
      if (!byLeft) readings.set(at, byLeft = new Map());
      let followed = byLeft.get(left);
      if (followed === undefined) {
        const offered: Offered[] = [];
        if (valued.offers) for (const pair of search.pairsAt(at)) {
          const terms = search.modelAt(pair, at);
          if (terms) offered.push(offeredOf(pair.option.kind, pair.option.open, terms));
        }
        byLeft.set(left, followed = read(at, at.grace ?? grace, offered, left));
      }
      return followed;
    };
    return { source: valued.source, worth: (at, from) => {
      const followed = followedAt(at, search.horizon - from.seconds);
      if (!followed) return tail.worth(at, from);
      const dealt = from.dealt + weighing(followed, "dealt", from.seconds, search);
      const taken = from.taken + weighing(followed, "taken", from.seconds, search);
      return search.price({ dealt, taken, orders: from.orders, seconds: Math.max(from.seconds, search.horizon) }, at);
    } };
  };
}
export type LeafName = keyof typeof LEAVES;

/**
 * **How a leaf counts the life on `side` of what followed** (`FollowedBy`, rising, the last by the
 * horizon) a state `from` s into a line, `search` weighing life traded evenly over a span (the
 * objective's, `SearchSpace.weight`); none where nothing is read.
 */
type Weighing = (followed: readonly FollowedBy[], side: "dealt" | "taken", from: number, search: Pick<SearchSpace, "weight">) => number;

/** **The whole as though traded evenly from `from` to the horizon.** */
const evenly: Weighing = (followed, side, from, search) => {
  const last = followed.at(-1);
  return last ? search.weight(side, from, last.by) * last[side] : 0;
};

/** **Each span between two of its times as though traded evenly over that span**: the whole as read where every span weighs as itself. */
const byWhen: Weighing = (followed, side, from, search) => {
  let total = followed.at(-1)?.[side] ?? 0;
  let was = 0;
  let by = 0;
  for (const read of followed) {
    total += (search.weight(side, from + by, read.by - by) - 1) * (read[side] - was);
    was = read[side];
    by = read.by;
  }
  return total;
};
