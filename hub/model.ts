/**
 * **What the hub works with.** A workflow turns what has happened (facts) into what to do next (a
 * step). The hub carries out the step, records what came of it as a fact, and asks again.
 *
 * A study is the workflow that improves one figure of the game: a goal, hypotheses about how to
 * reach it, and sets of plays that test them. How it decides is `study.ts`; the hub's loop, `studies.ts`.
 *
 * Everything here but `Workflow` and `Contest` is plain data, written to the record as it stands.
 */
import type { Json } from "../src/evaluation/evaluation.ts";

/**
 * **A workflow**: how a kind of work goes on. Both functions are pure: they read no file, no clock
 * and no chance, so the same facts always lead to the same step, and a restarted hub goes on from its record.
 */
export interface Workflow<State, Fact> {
  /** Where the work stands before any fact. */
  readonly start: State;
  /** Where the work stands once `fact` has happened. */
  after(state: State, fact: Fact): State;
  /** What to do now. */
  next(state: State): Step<Fact>;
}

/** What a workflow asks of the hub. */
export type Step<Fact> =
  /** Have a set played, and record it. */
  | { readonly kind: "play"; readonly set: MixedSet; readonly why: string }
  /** Record what has been decided. A decision is a fact, so a later change to the rules rewrites none. */
  | { readonly kind: "record"; readonly facts: readonly Fact[] }
  /** Wait for an agent or the owner. The hub calls nobody: whoever asks for work is told this. */
  | { readonly kind: "ask"; readonly what: string }
  | { readonly kind: "done"; readonly why: string };

/** Settings by name: a whole fighter, or a change laid over one. The contest says what they may hold. */
export type Settings = Readonly<Record<string, Json>>;

/**
 * **A set of plays that tries many changes at once.** Each start is played once, with some of the
 * changes on. Every change is on in half the starts and balanced against the others, so each is
 * read from all of them: eight changes cost what one does.
 */
export interface MixedSet {
  /** The fighter with none of the changes on. */
  readonly fighter: Settings;
  /** The changes by name. With none, the fighter is played as he is. */
  readonly changes: Readonly<Record<string, Settings>>;
  /** The numbers the contest draws its starts from: a level's seed. */
  readonly starts: readonly number[];
}

/** **One start played**: the names of the changes that were on, and each figure read. */
export interface Play {
  readonly start: number;
  readonly on: readonly string[];
  readonly figures: Readonly<Record<string, number>>;
}

/** What a set came to. */
export interface SetPlayed {
  readonly plays: readonly Play[];
  /** The commit it was played on, how long it took, and the log that holds everything seen. */
  readonly commit: string;
  readonly hours: number;
  readonly log: string;
}

/** **What a study can play**: the Crypt, and others as they are added. A study knows a contest by this alone. */
export interface Contest {
  /** The fighter as the game has him, whole. */
  readonly fighter: Settings;
  /** The first start a study may play: those below it are used elsewhere. */
  readonly from: number;
  /** Every figure a play is read for. */
  readonly figures: Readonly<Record<string, Figure>>;
  /** Why `changes` to `fighter` cannot be played together, or null. */
  fault(fighter: Settings, changes: Readonly<Record<string, Settings>>): string | null;
  /** `fighter` with `change` made. */
  changed(fighter: Settings, change: Settings): Settings;
  /** Has `set` played in its turn, as `by` asks, or says why it was not. A start already played the same way is read from its log. */
  play(set: MixedSet, by: string): Promise<SetPlayed | { readonly stopped: string }>;
}

/** What a figure is, and which way is better: null where neither is, so it can say what a change did and judge nothing. */
export interface Figure {
  readonly says: string;
  readonly better: "higher" | "lower" | null;
}

/** **What a study is to improve**, fixed when it is opened. */
export interface Goal {
  /** In words: "Clear the Rootbound Crypt faster". */
  readonly question: string;
  /** The contest's name: "crypt". */
  readonly contest: string;
  /** The one figure that decides, and which way is better. */
  readonly figure: string;
  readonly better: "higher" | "lower";
  /** The smallest gain worth finding, above zero. It sets how many starts a hypothesis needs. */
  readonly worth: number;
  /** Figures that may not get worse, each with which way is better and how much worse is let pass. */
  readonly guards: Readonly<Record<string, { readonly better: "higher" | "lower"; readonly allow: number }>>;
  /** The fighter to improve on. */
  readonly fighter: Settings;
  /** What the figure must read for the goal to be met, or null to improve it until the hours are spent. */
  readonly target: number | null;
  /** The machine hours the study may spend. */
  readonly hours: number;
  /**
   * The first start it plays. Studies of one contest follow one another and none plays a start again,
   * so nothing is confirmed on the plays that suggested it.
   */
  readonly from: number;
}

/** **An idea that can be wrong.** */
export interface Hypothesis {
  readonly id: string;
  /** Who proposed it. */
  readonly by: string;
  /** In a sentence: "He loses time walking to places that have moved". */
  readonly claim: string;
  /** What was read that suggests it: logs, counts, earlier hypotheses. */
  readonly evidence: string;
  /** The settings that test it, laid over the study's best fighter. */
  readonly change: Settings;
  /** What the change does directly: "the seconds spent on such walks fall by 8". Shown not to happen, it is refuted. */
  readonly mechanism: Prediction;
  /** How much better that makes the goal's figure: at least the goal's `worth`, or it is not worth playing. */
  readonly gain: number;
  /** What is different now, where the same change was closed before; else null. */
  readonly revisits: string | null;
}

/** A figure, and how far it is expected to move: below zero, down. */
export interface Prediction {
  readonly figure: string;
  readonly change: number;
}

/** **What became of a hypothesis.** */
export type Outcome =
  /** Better on starts played after it was picked. It joins the study's best fighter; the game's own does not move. */
  | "confirmed"
  /** Shown to bring less than the goal's `worth`, not to do what it said, or to break a guard. */
  | "refuted"
  /** The plays given it could not tell. That is no evidence against the idea. */
  | "unresolved";

/** What a figure moved by with a change on, and its 95% interval. */
export interface Difference {
  readonly value: number;
  readonly low: number;
  readonly high: number;
  /** How many starts it is read from, half of them with the change. */
  readonly starts: number;
}

/** **What happens in a study**, in the order it is recorded. Where it stands is worked out from these alone. */
export type StudyFact =
  | { readonly type: "opened"; readonly goal: Goal }
  | { readonly type: "proposed"; readonly hypothesis: Hypothesis }
  | ({ readonly type: "played" } & SetPlayed)
  /** It reads well enough to be confirmed: from here only starts not yet played count for it. */
  | { readonly type: "picked"; readonly hypothesis: string; readonly gain: Difference }
  | {
      readonly type: "closed";
      readonly hypothesis: string;
      readonly outcome: Outcome;
      readonly why: string;
      /** What it read since it was picked, or since it was proposed where it never was; null where it was not played. */
      readonly gain: Difference | null;
      readonly mechanism: Difference | null;
      /** The study's best fighter from here on. */
      readonly best: Settings;
    }
  /** The study is over: its goal is met, its hours are spent, or it was closed. */
  | { readonly type: "ended"; readonly met: boolean; readonly why: string };
