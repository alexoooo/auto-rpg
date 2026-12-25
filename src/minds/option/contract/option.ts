import type { Readiness, Resource } from "../../../skills/framework/action.ts";
import type { SelectedAsk } from "../../../skills/framework/intent.ts";
import type { Spot } from "../../../skills/framework/menu.ts";
import type { Read } from "../../../skills/framework/profile/source.ts";
import type { Situation } from "./situation.ts";
import type { Ask, Terms } from "./terms.ts";

/**
 * Where an Option running is (`Option.status`): `committed`, keeping what it claims; `yields`,
 * given up for a better one if there is one; at its `exit`, where what it holds can be handed to
 * another Option here, which a chooser decides afresh at (yielding there too); or `over`, having
 * run its course, to be begun afresh only.
 */
export type Status = "committed" | "yields" | "exit" | "over";

/** What an Option asks of the skills in a step, the hands' cover aside. */
export type Asked = SelectedAsk["asked"];

/** **An Option's step**: what it asks, and what its asks hold (`SkillsActions.needs`, `asking`), by resource. */
export interface Step {
  readonly asked: Asked;
  readonly holds: readonly Resource[];
}

/**
 * **What an Option's entry answers** (`Option.entry`): whether it can begin or go on (`ready`,
 * else `waiting` or `blocked`, and why), and the resources it would take from the set while it
 * runs (`Resource`; `WHOLE`, all of them): what no other Option chosen beside it may hold.
 */
export interface Entry {
  readonly readiness: Readiness;
  readonly claims: readonly Resource[];
}

/**
 * **An Option**: a skill applied to a target, chosen by its chooser (`Chooser`) in a set of
 * Options whose claims do not overlap. It says where it can begin and whether it goes on (its
 * entry and its status), what running it from a state is expected to bring (its model: measured
 * where a profile prices it, else guessed by hand where its Mind has guesses), and what it asks of
 * the skills each step. Begun, it runs until it is over, out of its entry, or given up for a better
 * one where it yields. Asked of a target, it answers for that target and keeps nothing of the
 * asking: only `begin` says which target it runs at. Where its kind has nothing to say for a
 * member, the member is null or false, so its mind reads any Option alike.
 */
export interface Option {
  /**
   * What kind of course it is, as its maker names it (a strike, a walk, a hold, a back step, …):
   * what its offers say they are (`Offer.kind`).
   */
  readonly kind: string;
  /** Its memory (`src/core/state.ts`), plain data: what it keeps while it runs and between runs. */
  readonly state: object;
  /**
   * The targets it may run at, by name, where it has a choice of them (a gait's destinations): its
   * chooser prices it at each and runs it at the best. One with no choice has none, and is asked
   * and run at target 0.
   */
  readonly targets: readonly string[];
  /** Its name at `target` of its targets. */
  name(target: number): string;
  /**
   * Whether it is a rest Option (`hold`, `guard`, `brace`): one worth no more than it does not take
   * its resource from it. A mark of its own: by rank the rest Options are last, the floor, and by
   * worth a rest Option wins a tie, so neither its rank nor its worth can say it.
   */
  readonly rest: boolean;
  /** Its entry at `target`, now: whether it can begin or go on there, and what it would hold (`Entry`). */
  entry(now: Situation, target: number): Entry;
  /**
   * Whether it is asked for firmly at `now` (a body's firm orders, `Orders.firm`): on offer, a
   * chooser takes it as it keeps a committed one, before it prices anything, so no worth decides
   * it, and keeps it for as long as it is asked. No target is chosen for it. Null where it never is.
   */
  readonly bound: ((now: Situation) => boolean) | null;
  /** Where it is now, running (`Status`). */
  status(now: Situation): Status;
  /**
   * It runs at `target` from now, in the way `way` its price was of (`Terms.way`; -1 where it was not priced, or has
   * one way): begun afresh, or sent there from another target or way while it runs.
   */
  begin(now: Situation, target: number, way: number): void;
  /** It is over, run out or given up. */
  end(): void;
  /**
   * **What running it at `target` from `at` is expected to bring** (`Terms`), at the state the
   * body is in now or one an Option leaves it in (`situationAfter`), asked as `ask` says; null where it is
   * not on offer there. It reads the state's percepts, so it answers at a predicted state as it
   * would there; at the state now its entry has the last word (`entry`).
   */
  model(at: Situation, target: number, ask: Ask): Terms | null;
  /**
   * Whether it runs as long as it is held, never over of itself (hold, guard, brace, the cover):
   * priced over the seconds it is asked (`Ask.until`), and nothing after it.
   */
  readonly open: boolean;
  /**
   * **Its sites** (`Site`): the spots it would begin from, if not where the body stands, each a
   * target of every walk its mind has (`WALK_OPTION`), so the search reaches it there as well as
   * where the body stands. Null where it names none.
   */
  readonly sites: readonly Site[] | null;
  /**
   * What its model reads for the body and its focus now, and where each reading comes from
   * (`Read`): its measured profile, saying whose rows they are and what has changed since they
   * were measured; else its Mind's guess, saying why nothing measured reads. It says what its
   * lookups find, not whether a trial of its profile reads at one state. It finds them by the
   * focus's body, the posture the focus is in and how late the senses show it, and by nothing else
   * of `now`: its Mind asks again only when one of those changes. Null where it reads no profile.
   */
  readonly reads: ((now: Situation) => readonly Read[]) | null;
  /**
   * What it is expected to take of the focus a second, within its reach, as a share of the
   * focus's full life, begun afresh; 0 with no focus. Not at the range now: out of reach it reads
   * what it would deal in reach. Null where it deals nothing.
   */
  readonly rate: ((now: Situation) => number) | null;
  /** What it asks this step, and what that holds. */
  step(now: Situation, dt: number): Step;
}

/**
 * **A site**: a spot an Option would begin from (`Option.sites`), by its name, unique among its
 * mind's sites; where it is at the state `at` (`Spot`), null where there is none there.
 */
export interface Site {
  readonly name: string;
  spot(at: Situation): Spot | null;
}

/**
 * **The sites a mind's Options name** (`Option.sites`), in their order, and their names: filled
 * once every Option is made (`makeOptions`), so a walk made among them goes to each (`walkTo`).
 */
export interface Sites {
  readonly all: readonly Site[];
  readonly names: readonly string[];
}
