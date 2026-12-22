import type { Position } from "../../../control/ground-reading.ts";
import type { BodySense } from "../../../core/bodies/senses.ts";
import type { BodySpec } from "../../../core/bodies/spec/body.ts";
import type { StrikeForecast, TargetRef } from "../../../skills/framework/action.ts";
import type { Expected, ProfileReading } from "../../../skills/framework/profile/reading.ts";
import type { Exit } from "../../../skills/framework/profile/profile.ts";
import type { OutcomeModel } from "../../../skills/framework/outcomes.ts";
import type { WalkStart } from "./context.ts";
import type { Coming, DownCost, Pressure, Seen, Situation } from "./situation.ts";
import type { Leaves, Terms } from "./terms.ts";
import type { Option } from "./option.ts";
import type { Source } from "../../../skills/framework/profile/source.ts";
import type { GroundPoint } from "../../../skills/framework/movement.ts";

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
  /** What a second spent down in each posture is expected to cost the body (`DownCost`); null where its pressure says. */
  down(seen: Seen): ((posture: Position) => DownCost) | null;
  /** How fast the foe turns to face, rad/s; Infinity with no foe. */
  turns(seen: Seen): number;
  /**
   * The share of the foe's life a blow of a limb of the body's takes at a segment of the foe's,
   * closing on it at `closing` m/s; 0 with no foe.
   */
  blows(seen: Seen): (limb: string, segment: string, closing: number) => number;
  /**
   * The foe `seconds` s from now, moving as `foe` is sensed to move. The same object where that
   * does not move it.
   */
  later(foe: BodySense, seconds: number): BodySense;
}

/** **What a Mind predicts by on its body**, made by its predictions part for that body (`PredictionsPart.make`). */
export interface Predictors {
  /** What each act of the body's own brings. */
  readonly outcomes: OutcomeModel;
  /** Its exchange predictor: how the foe's strikes and the blows between the two are read. */
  readonly exchange: ExchangePredictor;
  /** The speed a walk is priced as starting at. */
  readonly walkStart: WalkStart;
  /**
   * When the body's walks arrive, found by its numbers (`nearestBody`), where a walk is timed by
   * what walks measured (`walkArrivalTime`); null where its gait's reckoning times it, or none of the
   * body's walks were measured.
   */
  readonly walkArrivalTime: WalkArrivalTime | null;
  /**
   * What the body's tries on the ground did, found by its numbers (`nearestBody`), where they are
   * priced by what the record's tries did (`groundTryOutcome`); null where profiles and guesses price
   * them, or none of the body's tries were measured.
   */
  readonly groundTryOutcome: GroundTryOutcome | null;
  /**
   * What letting a running Option go costs the body, found by its numbers (`nearestBody`), where
   * it is priced so (`switchCost`); null where the selection keeps a target a while instead
   * (`Deciding.keep`), or none of the body's were measured.
   */
  readonly switchCost: SwitchCost | null;
  /**
   * How the body falls, found by its numbers (`nearestBody`), where that is measured (`fallRate`);
   * null where the clinch's numbers and the guess say it (`CLINCHED`), or none of the body's falls
   * were measured.
   */
  readonly fallRate: FallRate | null;
  /**
   * What the body's Options deal and take, found by its numbers (`nearestBody`), where its
   * model's price is corrected by what the record's brought (`optionLifeCorrection`); null where each
   * Option's model prices it alone, or none of the body's were measured.
   */
  readonly optionLifeCorrection: OptionLifeCorrection | null;
  /**
   * Where the body's foe goes meanwhile, found by the body's numbers (`nearestBody`), where that
   * is read as the record's foes went (`foeMovement`); null where a search carries him on as he
   * moves (`Searched.carry`), or none of the body's foes were measured.
   */
  readonly foeMovement: FoeMovement | null;
  /**
   * What the body's strikes bring where one model fitted to what followed answers it whole
   * (`strikeOutcomes`); null where each is priced by its skill's predictor and the foe's pressure.
   */
  readonly strikeOutcomes: StrikeOutcomes | null;
  /** What it guesses where nothing is measured. */
  readonly guesses: Guesses;
}

/** What the strike of `skill` (`Measured.skill`) with `limb` brings, as fitted; null for one no fit is of. */
export type StrikeOutcomes = (skill: string, limb: string) => StrikeOutcome | null;

/** **What a strike brings, whole, as fitted to what followed it**: from the state the strike starts in. */
export interface StrikeOutcome {
  /** How long it holds its limb, s, and the life dealt and taken meanwhile; null against a foe it was not fitted on. */
  brings(at: Situation): { readonly seconds: number; readonly dealt: number; readonly taken: number } | null;
  /** Where it leaves the two (`Exit`): the share that ended where they began, and how much further apart the rest did. */
  readonly exit: Exit;
  /** What else it leaves of the body: its velocity, and the limb it struck with. */
  leaves(at: Situation): Omit<Leaves, "where">;
  /** The share of such strikes that ended with the body down. */
  readonly down: number;
  /** Where its answers come from at `at`; null where it has none. */
  source(at: Situation): Source | null;
}

/** **Where a fall leaves a body** (`FallRate.lands`): lying in `posture` in the share `share` of its falls. */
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
export interface FallRate {
  chance(at: Situation, seconds: number, end: GroundPoint | null): number;
  source(at: Situation): Source;
  lands(at: Situation): readonly Landing[];
}

/**
 * **What a body's Options bring, as measured**: prepare the damage prediction at one situation.
 * The reader gives each Option its measured damage and source. Null leaves its own terms in use.
 */
export type OptionLifeCorrection = (at: Situation) => ((terms: Terms, option: Option, target: number) => Terms) | null;

/**
 * **Where the foe goes, as measured** (`placing`, as a search reads it): from the body at `at`,
 * how far the foe has moved over the ground `seconds` s on, m, as a function of the seconds; and
 * where that comes from. Each null where nothing measured reads it, where he is carried on as he moves.
 */
export interface FoeMovement {
  from(at: Situation): ((seconds: number) => { readonly x: number; readonly z: number }) | null;
  source(at: Situation): Source | null;
}

/**
 * **Which rival a running choice is let go for**: any that claims what it claims, or one of those
 * at a target of the same name as its own (`same place`: another way to where it goes, a walk's
 * gait).
 */
export type Rival = "any" | "same place";

/**
 * **What letting a running choice go costs**, in the selection's values (life): of a choice whose
 * Option is of `kind`, run at its target `ran` s, for a rival of `rival`'s sort; null for a kind
 * nothing measured so.
 */
export type SwitchCost = (kind: string, ran: number, rival: Rival) => number | null;

/**
 * **A walk's arrival as measured**: the seconds it takes to its spot, the speed along its way it
 * arrives at, m/s, and where that reading comes from.
 */
export interface Arrival {
  readonly seconds: number;
  readonly speed: number;
  readonly source: Source
}

/**
 * **When a walk arrives** (`Walker.arrival`): of the body at `at` walking by the gait its walk
 * Option names `gait` to `spot`; null where nothing measured reads it there.
 */
export type WalkArrivalTime = (at: Situation, gait: string, spot: GroundPoint) => Arrival | null;

/**
 * **A try on the ground as measured**: its seconds; the share of tries that ended where it goes
 * (`done`), the rest coming to rest where `ends` say, by share; and where those readings come from.
 */
interface MeasuredTry {
  readonly seconds: number;
  readonly done: number;
  readonly ends: readonly { readonly at: string; readonly share: number }[];
  readonly source: Source;
}

/** **What a body's tries on the ground were measured to do** (`OptionContext.tries`). */
export interface GroundTryOutcome {
  /** A try of the Option named `name` begun lying in `from`, going to `to`, of the body at `at`; null where nothing measured reads it. */
  of(at: Situation, name: string, from: string, to: string): MeasuredTry | null;
  /** Where what it reads of the Option named `name` comes from for the body at `at`; null where nothing measured is read of it. */
  source(at: Situation, name: string): Source | null;
}

/**
 * **What an Option is taken to bring where no drill measured it**: the seconds it runs, and the
 * share of its tries that do what it does.
 */
export interface Prior {
  readonly seconds: number;
  readonly done: number;
}

/**
 * What a strike's guess reads of the strike: its action with its limbs, how many blows one try
 * throws, and what it aims at from a state (null with nothing to aim at).
 */
export interface GuessedStrike {
  forecast(at: Situation): StrikeForecast | undefined;
  readonly action: { readonly name: string; readonly effectors: readonly string[] };
  readonly throws: number;
  target(at: Situation): TargetRef | null;
}

/** Where a guess puts a striker's limb: within its reach of the struck body's centre, or over the struck body, at no range. */
export type Placing = "reach" | "over";

/** What a limb's guess reads: the limb, the body it is on, the body it strikes, and where the guess puts it. */
export interface GuessedLimb {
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
  /**
   * The entries in the registry of numbers set by hand (`handSet`) that each guess is made of, by
   * their names: what a reading by that guess gives as its source.
   */
  readonly entries: Readonly<Record<"strike" | "limb" | "blow" | GuessedWay, readonly string[]>>;
}

/**
 * **An Option on offer as one try of it is modelled** (`Terms`): its kind, whether it is open, and
 * its seconds and the life it deals and takes.
 */
export interface Offered {
  readonly kind: string;
  readonly open: boolean;
  readonly duration: number;
  readonly dealt: number;
  readonly taken: number
}

/** **What followed a state**: the life dealt and taken. */
export interface Followed {
  readonly dealt: number;
  readonly taken: number
}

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
  /** Whether the reader reads the Options on offer: one that reads the two bodies alone is given none, so none is priced for it. */
  readonly offers: boolean;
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
