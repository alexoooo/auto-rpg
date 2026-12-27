/**
 * **What the hub works with.** A workflow turns what has happened (facts) into what to do next (a
 * step). The hub carries out the step, records what came of it as a fact, and asks again.
 *
 * A study is the workflow that improves one figure of the game: a goal, the hypotheses about how to
 * reach it, and the plays that test them.
 *
 * Everything here is plain data. It is written to the record and sent to the page as it stands.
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
  next(state: State): Step;
}

/** What a workflow asks of the hub. */
export type Step =
  /** Play these trials and record their readings. A trial already played on the same code is not played again. */
  | { readonly kind: "play"; readonly trials: readonly Trial[]; readonly why: string }
  /** Wait for an agent or the owner. The hub calls nobody: whoever asks for work is told this. */
  | { readonly kind: "ask"; readonly what: string }
  | { readonly kind: "done"; readonly why: string };

/** **A variant of the game**: code, and the configuration played on it. Two settings of one commit are two variants. */
export interface Variant {
  /** A commit of main. */
  readonly commit: string;
  /** What the evaluation seats, such as a Mind's config or a whole fighter. */
  readonly subject: Json;
}

/** **What is played**: one of the game's evaluations (`src/evaluation/evaluations.ts`). */
export interface Contest {
  readonly evaluation: string;
  readonly protocol: string;
  /** Who a fight is against, the same for every variant. Empty where the evaluation has its own foes, as the Crypt does. */
  readonly against: readonly Json[];
}

/** **One play**: a variant from one start. */
export interface Trial {
  readonly contest: Contest;
  readonly variant: Variant;
  /** The number the evaluation draws the start from: a level's seed, or a fight's opponent, gap and side. */
  readonly start: number;
}

/** **What a play read**: each figure by its name, null where the play has no such reading. */
export interface Reading {
  readonly trial: Trial;
  readonly figures: Readonly<Record<string, number | null>>;
  /** Why the play failed, or null. A failed play counts for no variant and is reported. */
  readonly fault: string | null;
}

/** **What a study is to improve**, fixed when it is opened. */
export interface Goal {
  /** In words: "Clear the Rootbound Crypt faster". */
  readonly question: string;
  readonly contest: Contest;
  /** The figure that decides. The evaluation says which way is better. */
  readonly figure: string;
  /** The smallest change of that figure worth finding. It sets how many starts a comparison needs. */
  readonly worth: number;
  /** Figures that may not get worse, each with how much worse is let pass. */
  readonly guards: Readonly<Record<string, number>>;
  /** The variant to beat first. */
  readonly baseline: Variant;
  /** What the figure must read on fresh starts for the goal to be met, or null to improve it until the hours are spent. */
  readonly target: number | null;
  /** The machine hours the study may spend. */
  readonly hours: number;
}

/** **An idea that can be wrong.** */
export interface Hypothesis {
  readonly id: string;
  /** Who proposed it. */
  readonly by: string;
  /** In a sentence: "He loses time walking to places that have moved". */
  readonly claim: string;
  /** The readings that suggest it. */
  readonly evidence: readonly string[];
  /** What was changed to test it. */
  readonly variant: Variant;
  /**
   * What the change does directly: "seconds spent on such walks fall by 3". It is read first. A
   * change that does not do this is refuted on a few starts, whatever the goal's figure reads.
   */
  readonly mechanism: Prediction;
  /** What that brings the goal's figure. At least the goal's `worth`, or it is not worth playing. */
  readonly gain: number;
  /** A closed hypothesis this one goes back to, and what is different now. Null where it is new. */
  readonly revisits: { readonly hypothesis: string; readonly because: string } | null;
}

/** A figure, and how far it is expected to move from the baseline's: below zero, down. */
export interface Prediction {
  readonly figure: string;
  readonly change: number;
}

/** **What became of a hypothesis.** */
export type Outcome =
  /** Better than the baseline on fresh starts, with no guard broken. */
  | "confirmed"
  /** Shown to do harm, or to bring less than the goal's `worth`. */
  | "refuted"
  /** The plays given it could not tell. It is no evidence against the idea. */
  | "unresolved";

/** An estimate of a difference from the baseline, with its 95% interval. */
export interface Difference {
  readonly value: number;
  readonly low: number;
  readonly high: number;
  /** How many starts both sides were read on. */
  readonly starts: number;
}

/** **What happens in a study**, in the order it is recorded. Its state is worked out from these alone. */
export type StudyFact =
  | { readonly type: "opened"; readonly goal: Goal }
  | { readonly type: "proposed"; readonly hypothesis: Hypothesis }
  | { readonly type: "played"; readonly readings: readonly Reading[]; readonly hours: number }
  | {
      readonly type: "closed";
      readonly hypothesis: string;
      readonly outcome: Outcome;
      /** What it was read against. A later baseline may be a reason to revisit it. */
      readonly baseline: Variant;
      readonly mechanism: Difference | null;
      readonly gain: Difference | null;
    }
  /** The study is over: its goal is met, or its hours or its ideas have run out. */
  | { readonly type: "ended"; readonly met: boolean; readonly why: string };
