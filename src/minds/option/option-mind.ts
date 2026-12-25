import type { BodyCommand, BodyView } from "../../control/body.ts";
import type { Position } from "../../control/ground-reading.ts";
import type { MotorUnmet } from "../../control/motor.ts";
import type { BodySpec } from "../../core/bodies/spec/body.ts";
import { deepFreeze } from "../../core/state.ts";
import type { Ended } from "../../skills/framework/action.ts";
import { intentOfSet, type Intent } from "../../skills/framework/intent.ts";
import { fieldsOf, maskOf, type LegsField } from "../../skills/framework/skill.ts";
import type { Skills } from "../../skills/framework/skills.ts";
import type { Read } from "../../skills/framework/profile/source.ts";
import { CommandingMind, type Commanding } from "../commanding-mind.ts";
import { sightOf, type ActionCount, type Sight } from "../decider.ts";
import type { Engagement, EngagementDetail } from "../engagement.ts";
import type { CommandLayers } from "../motor-layers.ts";
import type { Prospect } from "../report.ts";
import type { Chooser } from "./contract/chooser.ts";
import type { OptionRecord } from "./contract/context.ts";
import type { Option } from "./contract/option.ts";
import { Asked } from "./situation/asked.ts";
import type { Situation, SituationReader } from "./contract/situation.ts";
import type { Pace } from "./assembly/pace.ts";

/** **What an Option Mind is made of**: each part made once, by its build (`buildOptionMind`). */
interface OptionMindParts {
  /** The command layers on its body. */
  readonly layers: CommandLayers<Decided>;
  /** Its skills, which carry out what its Options ask. */
  readonly skills: Skills;
  /** What reads its situation each decision. */
  readonly reader: SituationReader;
  /** Its Options, in rank order. */
  readonly options: readonly Option[];
  /** What chooses among them. */
  readonly chooser: Chooser;
  /** When it decides again. */
  readonly pace: Pace;
  /** Its Options' record of their tries. */
  readonly record: OptionRecord;
  /** The way it faces where no chosen Option claims its legs. */
  readonly facing: (now: Situation) => number;
}

/**
 * **What an Option Mind decides**: what it asks of its skills, when it is to decide afresh unasked,
 * s (`Chooser.next`), and what it says of itself from when its body carries this out (`Told`).
 */
export interface Decided {
  readonly intent: Intent;
  readonly next: number;
  readonly told: Told;
}

/** What an Option Mind says of the decision its body carries out: what it does and weighed, and what it expects of each foe it priced. */
interface Told {
  readonly engagement: Engagement;
  readonly prospects: readonly Prospect[];
}

/** What it says before its body carries out its first. */
const UNTOLD: Told = deepFreeze({
  engagement: { phase: "hold", kind: "hold", offers: [], focus: null, foe: "clear", details: [], reads: [] }, prospects: [],
});

/**
 * Everything an Option Mind remembers, in two halves: what goes with its body, stepped every step, and what goes with its
 * `decision`, which a decision alone writes and nothing that carries one out reads. A decision reads the body's half and writes
 * nothing of it. A part's memory is that part's own object, held here by reference.
 */
interface OptionMindState extends Commanding {
  /** Its skills' memory. */
  readonly skills: object;
  /** Its pace's: when it last decided, and on what. */
  readonly pace: object;
  /** What it last decided, which stands until it decides again. */
  asked: Decided | null;
  /** When its chooser next decides unasked, s, as the last decision to take effect left it (`Decided.next`): null before the first. */
  next: number | null;
  /** What it says of itself: what the last decision to take effect told (`Decided.told`). */
  told: Told;
  /** What its decisions remember. */
  readonly decision: DecisionState;
}

/** What an Option Mind's decisions remember, one to the next (`OptionMindState.decision`), and how many actions they asked. */
interface DecisionState extends ActionCount {
  /** Its reader's: the foe it keeps to, and what it has learned of reach and of rising. */
  readonly situation: object;
  /** The tries its Options have made and how each ended. */
  readonly record: object;
  /** Its chooser's: what is running, and what the last decision weighed. */
  readonly chooser: object;
  /** What it has asked that its body has not yet been told (`Asked`). */
  readonly asked: object;
  /** Each Option's own, in the Options' order. */
  readonly options: readonly object[];
  /**
   * What it last reported of itself: what it expects of each foe, its details, what it read to
   * price the fight, and what its focus was doing.
   */
  readonly said: { prospects: readonly Prospect[]; details: readonly EngagementDetail[]; reads: readonly Read[]; foe: string };
}

/**
 * The lists an Option Mind last built for its report (`DecisionState.said`'s `details` and
 * `reads`), and what it built each from. A decision that reads the same builds neither again, so
 * the report a screen or another thread compares by identity stays the one object while it says
 * the same. Each list is frozen, so a load never writes into it and puts another list in its slot
 * (`loadState`): a list is kept only while the slot still holds the one built here.
 */
interface SaidFrom {
  /** The details it built, null before the first. */
  details: readonly EngagementDetail[] | null;
  /** What the legs and the motor had left undone when it built them. */
  unmet: Unmet;
  /** The reads it built, null before the first. */
  reads: readonly Read[] | null;
  /** The focus's body when it built them, null with no focus. */
  focus: BodySpec | null;
  /** The posture the focus was in as sensed, and how late the senses showed it. */
  posture: Position;
  reaction: number | null;
}

/** What the legs and the motor left undone, in numbers: the legs' fields as a mask (`maskOf`), the motor's pushes and its points. */
interface Unmet {
  readonly legs: number;
  readonly pushes: number;
  readonly points: number;
}

/**
 * An Option Mind. Each decision it reads its situation, chooses among its Options by what they
 * are predicted to bring, and asks its skills to carry out what the chosen Options ask.
 */
export class OptionMind extends CommandingMind<Decided> {
  // The parts it is made of. None is replaced after the Mind is built.
  /** Its skills, which carry out what it decides. A screen or a test reads their report. */
  readonly skills: Skills;
  private readonly reader: SituationReader;
  private readonly options: readonly Option[];
  private readonly chooser: Chooser;
  private readonly pace: Pace;
  private readonly facing: (now: Situation) => number;
  /** What its reader and its Options see of the body and its skills, live. */
  private readonly sight: Sight;
  private readonly asked: Asked;

  /**
   * Its memory. Everything it remembers from one step to the next is in here, and is saved and
   * forked with its body. Anything it keeps outside is a cache: dropping it changes no result.
   */
  readonly state: OptionMindState;

  /**
   * The lists it last built for its report, and what it built them from (`SaidFrom`). A cache:
   * the report itself is saved, and built again from the same readings it holds the same values.
   * A Mind that starts with none, or one whose state was loaded, builds it once more and says the same.
   */
  private readonly saidFrom: SaidFrom = { details: null, unmet: NONE_UNMET, reads: null, focus: null, posture: "standing", reaction: null };

  /** What it reports doing, for screens and Commanders: the decision its body carries out. The rules never read it. */
  get engagement(): Engagement { return this.state.told.engagement; }

  /** What it expects of each foe it has priced, as the decision its body carries out left it. */
  get prospects(): readonly Prospect[] { return this.state.told.prospects; }

  constructor(parts: OptionMindParts) {
    super(parts.layers);
    this.skills = parts.skills;
    this.reader = parts.reader;
    this.options = parts.options;
    this.chooser = parts.chooser;
    this.pace = parts.pace;
    this.facing = parts.facing;
    this.asked = new Asked(parts.skills, parts.layers.body);
    const state: OptionMindState = this.state = {
      layers: parts.layers.state, idle: false,
      skills: parts.skills.state, pace: parts.pace.state, asked: null, next: null, told: UNTOLD,
      decision: {
        situation: parts.reader.state, record: parts.record.state, chooser: parts.chooser.state, asked: this.asked.state,
        options: parts.options.map((option) => option.state), issued: 0,
        said: { prospects: [], details: [], reads: [], foe: "clear" },
      },
    };
    const { legs, navigation } = parts.skills;
    this.sight = sightOf(parts.layers.body, { report: this.asked.report, legs, navigation, actions: this.asked.actions }, state.decision);
  }

  protected override regained(view: BodyView): void {
    this.skills.resume(view);
  }

  /** Asked every step it has its body. It chooses anew only when its pace says a decision is due. */
  protected decide(view: BodyView, dt: number): Decided | null {
    const since = this.pace.since(view, dt, lastEnded(this.skills.report.ledger), this.state.next);
    if (since !== null) this.state.asked = this.choose(since);
    return this.state.asked;
  }

  protected carry(view: BodyView, { intent, next, told }: Decided, dt: number): BodyCommand {
    this.state.next = next;
    this.state.told = told;
    return this.skills.command(view, intent, dt);
  }

  protected released(view: BodyView, reason: "idle" | "takeover"): void {
    this.skills.release(view, reason);
  }

  /** Shut down, its skills let go of the body as skills replaced do. */
  shutDown(): void {
    this.skills.release(this.layers.view, "replaced");
  }

  /** One decision, `dt` s after the last: what it knows, what it does, and what that asks of the skills. */
  private choose(dt: number): Decided {
    const { said } = this.state.decision;
    this.asked.begin(this.sight.view);
    const read = this.reader.read(this.sight);
    said.foe = read.phase;
    let priced: readonly Situation[] = NONE;
    const chosen = this.chooser.decide(read, () => priced = this.reader.others());
    if (chosen.fresh) said.prospects = this.prospectsAt(read, priced);
    this.reader.keep(chosen.at);
    // Each chosen Option's step, made one intent: the walk and facing of the one that claims the
    // legs, else no walk, facing as the Mind faces.
    const intent = intentOfSet(chosen.set.map((run) => ({ claims: run.claims, ...run.option.step(chosen.at, dt) })),
      () => ({ move: null, face: this.facing(chosen.at) }));
    this.asked.ask(intent.actions ?? []);
    this.report(chosen.at);
    return { intent, next: this.chooser.next, told: this.told(chosen.at) };
  }

  /** What it says of the decision just made at `now`. */
  private told(now: Situation): Told {
    const { foe, details, reads, prospects } = this.state.decision.said;
    const first = this.chooser.running[0];
    const phase = first ? first.option.name(first.target) : "hold";
    return { engagement: { phase, kind: first?.option.kind ?? "hold", offers: this.chooser.offers,
      focus: now.focus?.id ?? null, foe, details, reads }, prospects };
  }

  /**
   * Brings its report up to the decision at `now`: what the legs and the motor left undone
   * (`details`), and what it reads to price the fight (`reads`). Each is built again only where
   * what it is built from has changed, or the list in the report is not the one built last (`SaidFrom`).
   */
  private report(now: Situation): void {
    const { said } = this.state.decision;
    const from = this.saidFrom;
    const unmet = unmetOf(this.sight.report.legs.unmet.fields, this.sight.view.unmet);
    if (said.details !== from.details || unmet.legs !== from.unmet.legs
      || unmet.pushes !== from.unmet.pushes || unmet.points !== from.unmet.points) {
      from.unmet = unmet;
      from.details = Object.freeze([unmetDetail(unmet)]);
      said.details = from.details;
    }
    const focus = now.focus?.spec ?? null;
    const posture = now.foePosture;
    const reaction = now.reaction;
    if (said.reads !== from.reads || focus !== from.focus || posture !== from.posture || !Object.is(reaction, from.reaction)) {
      from.focus = focus;
      from.posture = posture;
      from.reaction = reaction;
      from.reads = Object.freeze(readsAt(this.options, now));
      said.reads = from.reads;
    }
  }

  /** Its prospects with what it expects of the focus at `read`, and of each other foe it priced (`priced`). */
  private prospectsAt(read: Situation, priced: readonly Situation[]): readonly Prospect[] {
    let prospects = prospect(this.state.decision.said.prospects, this.options, read);
    for (const other of priced) prospects = prospect(prospects, this.options, other);
    return prospects;
  }

}

/** No other foe's situation read. */
const NONE: readonly Situation[] = Object.freeze([]);

/** Nothing left undone. */
const NONE_UNMET: Unmet = Object.freeze({ legs: 0, pushes: 0, points: 0 });

/** The last action `ledger` says ended (`Ended.sequence`), 0 for none. */
const lastEnded = (ledger: readonly Ended[]): number => ledger.length ? ledger[ledger.length - 1]!.sequence : 0;

/**
 * **What a decision at `now` reads to price the fight** (`Engagement.reads`): what each of
 * `options` that reads a profile reads (`Option.reads`), then what the focus's pressure reads
 * (`Pressure.reads`), each of those named as the foe's. Every one is found by the focus's body,
 * the posture the focus is in and how late the senses show it, and by nothing else of `now`
 * (`Option.reads`, `Pressure.reads`). They are reported, so a change is a new list.
 */
function readsAt(options: readonly Option[], now: Situation): readonly Read[] {
  const reads: Read[] = [];
  for (const option of options) if (option.reads) for (const read of option.reads(now)) reads.push(read);
  for (const read of now.predictions.pressure.reads) reads.push({ what: `the foe's ${read.what}`, source: read.source });
  return reads;
}

/**
 * **`prospects` with what `now` expects of its focus** (`Prospect`), at reach: the most its
 * `options` are expected to deal the focus a second within their reach (`Option.rate`), and
 * the most the focus's are expected to take of it (`Pressure.peak` of `pressure`), in place of what
 * was kept of that foe; as they were with no focus or where nothing changed. They are reported, so
 * a change is a new array, never a write into this one.
 */
function prospect(prospects: readonly Prospect[], options: readonly Option[], now: Situation): readonly Prospect[] {
  if (!now.focus) return prospects;
  let dealt = 0;
  for (const option of options) if (option.rate) dealt = Math.max(dealt, option.rate(now));
  const foe = now.focus.id;
  const taken = now.predictions.pressure.peak;
  const at = prospects.findIndex((one) => one.foe === foe);
  const kept = prospects[at];
  if (kept && Object.is(kept.dealt, dealt) && Object.is(kept.taken, taken)) return prospects;
  const next = [...prospects];
  const one = { foe, dealt, taken };
  if (kept) next[at] = one; else next.push(one);
  return next;
}

/** What the legs left undone of `fields` and what `motor` left undone, in numbers (`Unmet`). */
function unmetOf(fields: readonly LegsField[], motor: MotorUnmet): Unmet {
  let pushes = 0;
  for (const pushed of motor.pushes) pushes += pushed;
  return { legs: maskOf(fields), pushes, points: motor.points };
}

/** What the legs and the motor left undone (`unmet`), as an engagement's detail. */
function unmetDetail({ legs, pushes, points }: Unmet): EngagementDetail {
  const parts: string[] = [];
  if (legs) parts.push(`legs: ${fieldsOf(legs).join(", ")}`);
  if (pushes) parts.push(`${pushes} ${pushes === 1 ? "push" : "pushes"}`);
  if (points) parts.push(`${points} ${points === 1 ? "point" : "points"}`);
  return { label: "Unmet", value: parts.length ? parts.join("; ") : "none" };
}
