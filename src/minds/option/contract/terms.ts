import type { Position } from "../../../control/ground-reading.ts";
import type { Footing } from "../../../skills/framework/menu.ts";
import type { CarriageNumbers } from "../../../skills/framework/profile/profile.ts";
import type { FoePhase } from "../../../skills/perception/threat.ts";
import type { Source } from "../../../skills/framework/profile/source.ts";
import type { Situation } from "./situation.ts";

/** A point on the ground, or a motion over it: x and z, m or m/s. */
export interface Ground {
  readonly x: number;
  readonly z: number
}

/**
 * **Where an Option leaves the body**: what of the situation it changes, each a percept by its name
 * (`Percepts`): where on the ground the body stands and the way it faces (`where`), its bearing
 * around the focus and how far off the way the focus faces it is where the focus has not turned to
 * face it there (`around`, `facing`; else as `where` reads them), what bears it (`posture`; down
 * unless standing) and its velocity over the ground, m/s (`velocity`); and, where it reckons it, the
 * seconds before the focus's pressure reaches the body there (`grace`, `Situation.grace`); and how
 * it stands there (`carriage`, `CarriageNumbers`), where its Option knows. What it does not name is
 * as it was, the foe included (`situationAfter`).
 */
export interface Leaves {
  readonly where?: Footing;
  readonly around?: number;
  readonly facing?: number;
  readonly posture?: Position;
  readonly grace?: number;
  readonly velocity?: Ground;
  readonly carriage?: CarriageNumbers;
  /** What the focus is doing as it leaves it (`FoePhase`), where its trials say; as at the decision where none do. */
  readonly phase?: FoePhase;
  /** The limb it struck with, where what it brings was fitted whole (`Situation.struck`). */
  readonly struck?: string;
}

/** **One way an Option ends**: where it leaves the body (`Leaves`), and the chance it ends so. */
export interface Outcome {
  readonly leaves: Leaves;
  readonly chance: number;
}

/**
 * **Where the life an Option takes comes from**, asked of the state it is priced from. Most
 * Options take what the focus's fighting deals them over their run, standing or lying, and where
 * that comes from depends on the focus. So it is asked of the state, and not kept with the
 * Option. Where the blow already coming is added to the number (`Predictions.danger`), the
 * answer is the weaker of the two sources (`weaker`): one source stands for both.
 */
export type TakenFrom = (at: Situation) => Source;

/**
 * **Where each answer of a price comes from** (`Terms.from`, `Source`): how long the Option
 * runs, the life it deals, the life it takes, and where it leaves the body. An Option makes these
 * once and gives the same one with every price it builds the same way, so pricing makes no new
 * object for them.
 */
export interface TermSources {
  readonly duration: Source;
  readonly dealt: Source;
  readonly taken: TakenFrom;
  readonly leaves: Source;
}

/**
 * **What running an Option from a state is expected to bring**, over its run, in life (a share of
 * a body's full life, the verdict's unit) where it is a payoff: how long it runs, s; the focus's
 * life its blows take; its own life the blows it takes take, the blow coming included; the metres
 * it walks as ordered; the ways it ends (`Outcome`), whose chances sum to one; and, where it runs
 * and may be let go now, before its point of no return, what letting it go leaves: the seconds
 * until its body could begin it again, and its own life lost meanwhile. It says where its answers
 * come from (`from`), so no price is built without its sources.
 */
export interface Terms {
  readonly duration: number;
  readonly dealt: number;
  readonly taken: number;
  readonly orders: number;
  readonly outcomes: readonly Outcome[];
  readonly from: TermSources;
  readonly letGo?: { readonly seconds: number; readonly taken: number };
  /**
   * Which of its Option's ways of doing it this prices (a walk's gait, by its place among them): what the Option
   * is told as it begins (`Option.begin`). Absent where it has one way.
   */
  readonly way?: number;
}

/**
 * **What an Option is asked to price** besides the state and the target: the chooser's horizon in
 * seconds, and what one price of it is worth. An Option that runs as long as it is held (`Option.open`) is priced over that time (as
 * an instant unless given); a finite walk uses it to bound sampling.
 */
export interface Ask {
  readonly until?: number;
  /**
   * What a price of the Option from `at` is worth to the chooser that asks, with what is on offer where it leaves the
   * body: how an Option with several ways of doing one thing may pick among them. None where nothing is searched.
   */
  readonly worth?: (at: Situation, terms: Terms) => number;
}
