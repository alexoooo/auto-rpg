import type { Position } from "../../../control/ground-reading.ts";
import type { BodySense } from "../../../core/bodies/senses.ts";
import type { BodySpec } from "../../../core/bodies/spec/body.ts";
import type { TargetRef } from "../../../skills/framework/action.ts";
import type { Expected, ProfileReading } from "../../../skills/framework/profile/reading.ts";
import type { OutcomeModel } from "../../../skills/framework/outcomes.ts";
import type { WalkStart } from "./context.ts";
import type { Coming, DownCost, ModelledStrike, Pressure, Seen, Situation } from "./situation.ts";
import type { Terms } from "./terms.ts";
import type { Source } from "../../../skills/framework/profile/source.ts";
import type { GroundPoint } from "../../../skills/framework/movement.ts";

/** A move the foe is expected to make: a velocity over the ground, m/s, and the seconds it keeps it. */
export interface FoeMove {
  readonly x: number;
  readonly z: number;
  readonly seconds: number;
}

/**
 * **What the body and its foe are expected to do to each other**, as far as the body can tell
 * without knowing the foe's Options. Its first five members are a situation's predictions
 * (`Predictions`), each read of what the reader sees (`Seen`) the first time a step asks for it.
 * The last two are asked by a search, of a state already read.
 */
export interface ExchangePredictor {
  /** The blow already coming (`Coming`): no life with none, or where `pressure` counts it already. */
  danger(seen: Seen): Coming;
  /** What the foe's fighting is expected to take from the body as the two stand now. */
  pressure(seen: Seen): Pressure;
  /** What a second spent down in each posture is expected to cost the body (`DownCost`). */
  down(seen: Seen): (posture: Position) => DownCost;
  /** How fast the foe turns to face, rad/s; Infinity with no foe. */
  turns(seen: Seen): number;
  /** The share of the foe's life a blow of a limb of the body's takes at a segment of the foe's, closing on it at `closing` m/s; 0 with no foe. */
  blows(seen: Seen): (limb: string, segment: string, closing: number) => number;
  /**
   * The foe `seconds` s from now, moving as `foe` is sensed to move. The same object where that
   * does not move it. A search imagines a reply (`reply`) by giving the foe the reply's velocity
   * and asking this.
   */
  later(foe: BodySense, seconds: number): BodySense;
  /** The move the foe is expected to answer a line of the body's with, the line's model `line` at `root`. Null where it is expected to stand. */
  reply(root: Situation, line: Terms): FoeMove | null;
}

/** **What a Mind predicts by**, made by its predictions part (`PredictionsPart.make`). */
export interface Predictors {
  /** What each act of the body's own brings. */
  readonly outcomes: OutcomeModel;
  /** Its exchange predictor, given the body's own strikes as its Options model them: made once its Options are. */
  exchange(given: { readonly strikes: readonly ModelledStrike[] }): ExchangePredictor;
  /** The speed a walk is priced as starting at. */
  readonly walkStart: WalkStart;
  /** When a body's walks arrive, for the body, found by its numbers (`nearestBody`), where a walk is timed by what walks measured (`walkArrivals`); null where its gait's reckoning times it, or none of the body's walks were measured. */
  readonly walkArrivals: ((body: BodySpec) => Arrivals | null) | null;
  /** What a body's tries on the ground did, for the body, found by its numbers (`nearestBody`), where they are priced by what the record's tries did (`groundTries`); null where profiles and guesses price them, or none of the body's tries were measured. */
  readonly groundTries: ((body: BodySpec) => MeasuredTries | null) | null;
  /** What letting a running Option go costs, for the body, found by its numbers (`nearestBody`), where it is priced so (`switchCosts`); null where the selection keeps a target a while instead (`Deciding.keep`), or none of the body's were measured. */
  readonly switchCosts: ((body: BodySpec) => LetGo | null) | null;
  /** How a body falls, for the body, found by its numbers (`nearestBody`), where that is measured (`falling`); null where the clinch's numbers and the guess say it (`CLINCHED`), or none of the body's falls were measured. */
  readonly falling: ((body: BodySpec) => Falling | null) | null;
  /** What a body's Options deal and take, for the body, found by its numbers (`nearestBody`), where that is read as the record's brought (`measuredBrings`); null where each Option's model prices it alone, or none of the body's were measured. */
  readonly measuredBrings: ((body: BodySpec) => MeasuredBrings | null) | null;
  /** Where the foe goes meanwhile, for the body, found by its numbers (`nearestBody`), where that is read as the record's foes went (`measuredGoes`); null where a search carries him on as he moves (`Searched.carry`), or none of the body's foes were measured. */
  readonly measuredGoes: ((body: BodySpec) => MeasuredGoes | null) | null;
  /** What it guesses where nothing is measured. Null where it guesses nothing: a strike, a limb, a blow coming or a way up with no measurement is then not priced. */
  readonly guesses: Guesses | null;
}

/** **Where a fall leaves a body** (`Falling.lands`): lying in `posture` in the share `share` of its falls. */
export interface Landing {
  readonly posture: Position;
  readonly share: number;
}

/**
 * **How a body falls** (`OptionContext.falls`): while it holds or walks, a blow aside (a blow's
 * falls are the foe's pressure's), the chance the body at `at` goes down in `seconds` s of an
 * Option that leaves it at `end` (where it stands, where none), and where that chance comes from;
 * and where any fall of the body at `at` leaves it, the shares summing to one.
 */
export interface Falling {
  chance(at: Situation, seconds: number, end: GroundPoint | null): number;
  source(at: Situation): Source;
  lands(at: Situation): readonly Landing[];
}

/**
 * **What a body's Options bring, as measured** (`brought`, as a search reads them): what an Option, `open` or not, whose
 * model prices it at `terms` deals and takes from the body at `at`; null where nothing measured
 * reads it, where its own price stands. And where that comes from; null where nothing measured is read.
 */
export interface MeasuredBrings {
  of(at: Situation, open: boolean, terms: Terms): { readonly dealt: number; readonly taken: number } | null;
  source(at: Situation): Source | null;
}

/**
 * **Where the foe goes, as measured** (`placing`, as a search reads it): from the body at `at`,
 * how far the foe has moved over the ground `seconds` s on, m, as a function of the seconds; and
 * where that comes from. Each null where nothing measured reads it, where he is carried on as he moves.
 */
export interface MeasuredGoes {
  from(at: Situation): ((seconds: number) => { readonly x: number; readonly z: number }) | null;
  source(at: Situation): Source | null;
}

/**
 * **What letting a running choice go costs**, in the selection's values (life): of a choice whose
 * Option is of `kind`, run at its target `ran` s; null for a kind nothing measured.
 */
export type LetGo = (kind: string, ran: number) => number | null;

/** **A walk's arrival as measured**: the seconds it takes to its spot, the speed along its way it arrives at, m/s, and where that reading comes from. */
export interface Arrival { readonly seconds: number; readonly speed: number; readonly source: Source }

/** **When a walk arrives** (`Walker.arrival`): of the body at `at` walking by the gait its walk Option names `gait` to `spot`; null where nothing measured reads it there. */
export type Arrivals = (at: Situation, gait: string, spot: GroundPoint) => Arrival | null;

/**
 * **A try on the ground as measured**: its seconds; the share of tries that ended where it goes
 * (`done`), the rest coming to rest where `ends` say, by share; and where those readings come from.
 */
export interface MeasuredTry {
  readonly seconds: number;
  readonly done: number;
  readonly ends: readonly { readonly at: string; readonly share: number }[];
  readonly source: Source;
}

/** **What a body's tries on the ground were measured to do** (`OptionContext.tries`). */
export interface MeasuredTries {
  /** A try of the Option named `name` begun lying in `from`, going to `to`, of the body at `at`; null where nothing measured reads it. */
  of(at: Situation, name: string, from: string, to: string): MeasuredTry | null;
  /** Where what it reads of the Option named `name` comes from for the body at `at`; null where nothing measured is read of it. */
  source(at: Situation, name: string): Source | null;
}

/** **What an Option is taken to bring where no drill measured it**: the seconds it runs, and the share of its tries that do what it does. */
export interface Prior {
  readonly seconds: number;
  readonly done: number;
}

/** What a strike's guess reads of the strike: its action with its limbs, how many blows one try throws, and what it aims at from a state (null with nothing to aim at). */
export interface GuessedStrike {
  readonly action: { readonly name: string; readonly effectors: readonly string[] };
  readonly throws: number;
  target(at: Situation): TargetRef | null;
}

/** Where a guess puts a striker's limb: within its reach of the struck body's centre, or over the struck body, at no range. */
export type Placing = "reach" | "over";

/** What a limb's guess reads: the limb, the body it is on, the body it strikes, and where the guess puts it. */
interface GuessedLimb {
  readonly striker: BodySpec;
  readonly struck: BodySpec;
  readonly limb: string;
  readonly placing: Placing;
}

/** What a guess is of, of the ground's Options: a way up, the regain, or a brace until a way up admits the body. */
export type GuessedWay = "way" | "regain" | "settle";

/**
 * **Numbers set by hand that stand in where a measurement is missing.** A Mind has them only where
 * its predictions part gives them (`Predictors.guesses`), and measured code reaches one only
 * through this interface.
 */
export interface Guesses {
  /**
   * What a strike of the body's is expected to bring from `at`, its blow `progress` s under way,
   * with its chance of ending down. A search asks it at every state it prices such a strike, so it
   * takes its arguments by place and no argument object is made.
   */
  strike(at: Situation, strike: GuessedStrike, progress: number): Expected;
  /** A limb with no profile of its own, as a reading of what it deals a body it can reach. */
  limb(seen: Seen, limb: GuessedLimb): ProfileReading;
  /** A blow already coming from a limb with no profile of its own, its striker `range` m away, as a reading of what it deals. */
  blow(seen: Seen, blow: NonNullable<Seen["blow"]>, range: number): ProfileReading;
  /** How long a way up, a regain or a brace takes and how often it does what it does, where no drill measured it. */
  way(kind: GuessedWay): Prior;
  /** The entries in the registry of numbers set by hand (`handSet`) that each guess is made of, by their names: what a reading by that guess gives as its source. */
  readonly entries: Readonly<Record<"strike" | "limb" | "blow" | GuessedWay, readonly string[]>>;
}

/** **An Option on offer as one try of it is modelled** (`Terms`): its kind, whether it is open, and its seconds and the life it deals and takes. */
export interface Offered { readonly kind: string; readonly open: boolean; readonly duration: number; readonly dealt: number; readonly taken: number }

/** **What followed a state**: the life dealt and taken. */
export interface Followed { readonly dealt: number; readonly taken: number }

/** **What followed a state by `by` s after it** (`ValueReader`): the life dealt and taken over those seconds. */
export interface FollowedBy extends Followed { readonly by: number }

/** **What a state is worth where a line of a search stops.** */
export interface ValuePredictor {
  /** What it gives one search begun at `root` (`Valued`). Null where it has no reading of this body against this foe. */
  from(root: Situation): Valued | null;
}

/** **What a value predictor gives one search**: its reader, and where its reading comes from. */
export interface Valued {
  readonly read: ValueReader;
  readonly source: Source;
}

/**
 * The life expected to be dealt and taken over the `seconds` after `at`, read with the Options on
 * offer there as their models price one try (`offered`) and the body's `grace` there (`graceAt`):
 * by each time the reader tells apart within those seconds, rising, the last by `seconds`
 * (`FollowedBy`), so a price can weigh the life by when it comes. Null where it has no reading of
 * this state. A search asks it at every leaf, so it takes its arguments by place and no argument
 * object is made.
 */
export type ValueReader = (at: Situation, grace: number, offered: readonly Offered[], seconds: number) => readonly FollowedBy[] | null;
