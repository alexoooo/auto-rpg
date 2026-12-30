import { handSet } from "../../../core/hand-set.ts";
import { act, ask, learnerOf, type Learner } from "../../../core/math/learning/learner.ts";
import type { BodySpec } from "../../../core/bodies/spec/body.ts";
import type { Offer } from "../../engagement.ts";
import type { Chooser, Chosen, Running } from "../contract/chooser.ts";
import type { Offered } from "../contract/predictors.ts";
import type { Option } from "../contract/option.ts";
import type { Situation } from "../contract/situation.ts";
import { BODY_FEATURES, byFacing, featuresOf, stateOnly, stateReader, type ReadsState } from "../predictions/value/state-value.ts";
import { nextDecision, type Appraise } from "./select-set.ts";

/** How long ago an Option's last run is read as ended, at most. */
const RECALLED = handSet({
  name: "RECALLED", sort: "own",
  says: "The longest ago the correction reads an Option's last run as ended, s: one longer ago, or never run, reads as this long.",
  value: 5,
});

/** What the correction reads of the state: a body's of any build, less the Options on offer, which it reads one by one. */
const STATE = byFacing(stateOnly(BODY_FEATURES));

/** No Options on offer: what the state is read with, since `STATE` names none of them. */
const NONE_OFFERED: readonly Offered[] = Object.freeze([]);

/** The targets `option` is priced at: one where it has no choice of them. */
const targetsOf = (option: Option): number => Math.max(1, option.targets.length);

/** What a correction reads and answers, by name: an environment's layout file is checked against it. */
export interface CorrectionLayout {
  readonly inputs: readonly string[];
  readonly outputs: readonly string[];
  /** Seconds between its decisions. */
  readonly interval: number;
}

/**
 * **What the correction of a chooser over `options` reads and answers**, deciding every `interval` s: the state; of each
 * Option at each of its targets, whether it was on offer and its price less the best; of each Option, whether it
 * runs and how long ago its last run ended. It answers one number for each Option at each target.
 */
export function correctionLayout(options: readonly Option[], interval: number): CorrectionLayout {
  const slots = options.flatMap((option) => Array.from({ length: targetsOf(option) }, (_, target) => option.name(target)));
  return {
    inputs: [
      ...STATE,
      ...slots.flatMap((name) => [`${name} on offer`, `${name} price`]),
      ...options.flatMap((option) => [`${option.name(0)} runs`, `${option.name(0)} ended`]),
    ],
    outputs: slots,
    interval,
  };
}

/** The correction's memory, plain data. */
interface Remembered {
  readonly learner: Learner;
  /** When it next asks, s. */
  next: number;
  /** Each Option at each target, as the chooser last priced it: whether on offer (1 or 0), and its price before the correction. */
  readonly offered: number[];
  readonly prices: number[];
  /** Whether each Option ran at the last look (1 or 0), and when its last run ended, s. */
  readonly ran: number[];
  readonly ended: number[];
}

/**
 * **A learned number added to each price** (`Learner`): of each Option at each of its targets, up to `most` life either way,
 * so the chooser takes another than its own prices would have. It asks once a `rethink` period, after the chooser has
 * decided, and its answer is added from the next look until the one after it, so what it adds is one decision
 * old. Answered nought, it leaves every price as it was, and what it reads changes nothing the chooser reads.
 */
export class Correction {
  readonly state: Remembered;
  private readonly options: readonly Option[];
  private readonly most: number;
  private readonly rethink: number;
  private readonly read: ReadsState;
  /** Where each Option's targets begin among the slots. */
  private readonly first: readonly number[];
  /** The situation being priced, and its time: a cache, since the next pricing is at a later time and clears what was kept. */
  private pricing: Situation | null = null;
  private time = NaN;

  constructor({ options, body, most, rethink }: {
    readonly options: readonly Option[]; readonly body: BodySpec; readonly most: number; readonly rethink: number;
  }) {
    const layout = correctionLayout(options, rethink);
    this.options = options;
    this.most = most;
    this.rethink = rethink;
    this.read = stateReader(body);
    let slots = 0;
    this.first = options.map((option) => {
      const at = slots;
      slots += targetsOf(option);
      return at;
    });
    this.state = {
      learner: learnerOf(layout.inputs.length, rethink, { running: true, trained: false }),
      next: -Infinity,
      offered: new Array<number>(slots).fill(0), prices: new Array<number>(slots).fill(0),
      ran: options.map(() => 0), ended: options.map(() => -Infinity),
    };
  }

  /** `appraise` with what was last answered added to each price. */
  correcting(appraise: Appraise): Appraise {
    return (option, i, now, target, claims) => {
      const { learner, offered, prices } = this.state;
      // Another situation priced at the same time (another foe) clears the last one's: what is kept is the one chosen at.
      if (now !== this.pricing || now.time !== this.time) {
        this.pricing = now;
        this.time = now.time;
        offered.fill(0);
        prices.fill(0);
      }
      const offer = appraise(option, i, now, target, claims);
      if (!offer) return null;
      const slot = this.first[i]! + target;
      offered[slot] = 1;
      prices[slot] = offer.worth;
      return { ...offer, worth: offer.worth + this.most * (learner.outputs[slot] ?? 0) };
    };
  }

  /** The answer to its last request is taken before the chooser decides. */
  answered(): void {
    act(this.state.learner);
  }

  /** After the chooser decided at `now`, `chosen`: what ran is kept, and once a period the next request is written. */
  after(now: Situation, chosen: Chosen): void {
    const state = this.state;
    for (let i = 0; i < this.options.length; i++) {
      const runs = chosen.set.some((run) => run.option === this.options[i]);
      if (state.ran[i] && !runs) state.ended[i] = now.time;
      state.ran[i] = runs ? 1 : 0;
    }
    if (now.time < state.next) return;
    state.next = nextDecision(this.rethink, now.time);
    // Called once a decision, not once a step, so each call is a decision.
    if (ask(state.learner, state.learner.interval)) this.write(state.learner.inputs, chosen.at);
  }

  /** What it reads at `at`, in `correctionLayout`'s order. */
  private write(into: number[], at: Situation): void {
    const { offered, prices, ran, ended } = this.state;
    // The grace is not among what it reads, and asking it would count the reach's memory (`graceAt`).
    const reading = this.read(at, 0, NONE_OFFERED);
    const state = reading ? featuresOf(reading, STATE) : null;
    let k = 0;
    for (let i = 0; i < STATE.length; i++) into[k++] = state ? state[i]! : 0;
    let best = -Infinity;
    for (let slot = 0; slot < offered.length; slot++) if (offered[slot]) best = Math.max(best, prices[slot]!);
    for (let slot = 0; slot < offered.length; slot++) {
      into[k++] = offered[slot]!;
      into[k++] = offered[slot] ? prices[slot]! - best : 0;
    }
    for (let i = 0; i < ran.length; i++) {
      into[k++] = ran[i]!;
      into[k++] = ran[i] ? 0 : Math.min(RECALLED, at.time - ended[i]!);
    }
  }
}

/** **A chooser whose prices a correction adds to** (`Correction`): `inner`, made over the correction's prices, its memory in `inner`'s. */
export class CorrectedChooser implements Chooser {
  private readonly inner: Chooser;
  private readonly correction: Correction;

  constructor(inner: Chooser, correction: Correction) {
    this.inner = inner;
    this.correction = correction;
  }

  get state(): object { return this.inner.state; }
  get next(): number { return this.inner.next; }
  get running(): readonly Running[] { return this.inner.running; }
  get offers(): readonly Offer[] { return this.inner.offers; }

  decide(now: Situation, others?: () => readonly Situation[]): Chosen {
    this.correction.answered();
    const chosen = this.inner.decide(now, others);
    this.correction.after(now, chosen);
    return chosen;
  }
}
