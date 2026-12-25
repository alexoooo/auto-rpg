import { hypot } from "../../../core/math/real.ts";
import type { Rulebook } from "../../../combat/rulebook.ts";
import type { BodySpec } from "../../../core/bodies/spec/body.ts";
import { namesFoe, type Orders } from "../../orders.ts";
import type { BodySense } from "../../../core/bodies/senses.ts";
import type { Sight } from "../../decider.ts";
import { READINGS, threatReader } from "../../../skills/perception/threat.ts";
import type { ReachMemory, Situation, SituationReader } from "../contract/situation.ts";
import type { PartLookup } from "../../../parts/lookup.ts";
import type { PartConfig } from "../../../parts/parts.ts";
import { Perceiver, type ReaderSeen } from "./percepts.ts";
import { reachMemory } from "./reach-memory.ts";
import type { ExchangePredictor } from "../contract/predictors.ts";
import type { OptionRecord } from "../contract/context.ts";
import { optionRecord } from "./record.ts";
import { handSet } from "../../../core/hand-set.ts";
import { riseMemory, type RiseMemory } from "./rise-memory.ts";

/**
 * What a situation reader reads with: the body's `spec`, the world's rate `hz`, the fight's `rules`
 * (`BodyHost.rules`), what reads each prediction (`exchange`), its orders read
 * through `ordersOf`, its Options' record of their tries (`record`; absent, none), whose ending a try its rise memory
 * reads (`riseMemory`) with the ground techniques (`techniques`) found by the lookup (`parts`).
 */
interface Reading {
  /** How many foes besides its focus it offers a chooser to weigh switching to, the nearest (`OptionMindConfig.considers`, `CONSIDERS`). */
  readonly considers: number;
  readonly spec: BodySpec;
  readonly hz: number;
  /** How often its mind looks for a change it watches, Hz (`OptionMindConfig.rate`, the world's where it names none). */
  readonly rate: number;
  /** The steps its body's command waits (`Body.delay`), at which a profile is read. */
  readonly delay: number;
  readonly rules: Rulebook;
  /** What the body and its foe are expected to do to each other (`ExchangePredictor`). */
  readonly exchange: ExchangePredictor;
  readonly ordersOf: (sight: Sight) => Orders | null;
  readonly record?: OptionRecord;
  readonly parts: PartLookup;
  readonly techniques: readonly PartConfig[];
}

/**
 * How many foes besides its focus an Option Mind weighs switching to at each decision, the nearest
 * (`OptionMindConfig.considers`), unless its config says. Each one costs a full search, so a
 * fixed number keeps a crowded fight's searches growing with its fighters, not with their square.
 */
export const CONSIDERS = handSet({
  name: "CONSIDERS", sort: "preference", field: "considers",
  says: "How many foes besides its focus an Option Mind weighs switching to, the nearest.",
  value: 2,
});

/** What a lazy input of a step's `ReaderSeen` holds before it is first asked for. */
const UNREAD = Symbol("unread");

/**
 * **One step's sight read for every foe**: its orders, and the blow predicted to reach the head
 * and a foe's weapon to ward off, each read the first time the step asks for it (`UNREAD` until
 * then): what the situations at each foe share.
 */
interface Sensed {
  readonly sight: Sight;
  readonly orders: Orders | null;
  blow: ReaderSeen["blow"] | typeof UNREAD;
  ward: ReaderSeen["ward"] | typeof UNREAD;
}

/**
 * **What every `ReaderSeen` a reader makes shares**: the body and the fight as the reader was made
 * with them, what it keeps of the body's rise and of each foe's reach, and how it reads a step's
 * lazy inputs.
 */
interface Shared {
  readonly spec: BodySpec;
  readonly hz: number;
  readonly rate: number;
  readonly delay: number;
  readonly rules: Rulebook;
  readonly risen: RiseMemory;
  readonly reach: ReachMemory;
  /** The blow predicted to reach the head in `step`'s sight, read the first time the step asks for it. */
  blowOf(step: Sensed): ReaderSeen["blow"];
  /** A foe's weapon to ward off in `step`'s sight, read the first time the step asks for it. */
  wardOf(step: Sensed): ReaderSeen["ward"];
}

/**
 * **What a situation reads from** (`ReaderSeen`) as the reader makes it: its step's (`Sensed`) at
 * its focus, the rest its reader's (`Shared`).
 */
class SeenAt implements ReaderSeen {
  readonly focus: BodySense | null;
  private readonly reader: Shared;
  private readonly step: Sensed;

  constructor(reader: Shared, step: Sensed, focus: BodySense | null) {
    this.focus = focus;
    this.reader = reader;
    this.step = step;
  }

  get sight(): Sight { return this.step.sight; }
  get orders(): Orders | null { return this.step.orders; }
  get spec(): BodySpec { return this.reader.spec; }
  get hz(): number { return this.reader.hz; }
  get rate(): number { return this.reader.rate; }
  get delay(): number { return this.reader.delay; }
  get rules(): Rulebook { return this.reader.rules; }
  get risen(): RiseMemory { return this.reader.risen; }
  get reach(): ReachMemory { return this.reader.reach; }
  get blow(): ReaderSeen["blow"] { return this.reader.blowOf(this.step); }
  get ward(): ReaderSeen["ward"] { return this.reader.wardOf(this.step); }
}

/**
 * **A body's situation reader** (`SituationReader`) with `reading` (`Reading`): each percept (`PERCEPTS`)
 * and prediction read the first time it is asked, at a focus (`Perceiver`), and a foe's blow and
 * weapon to ward off (`Seen.blow`, `ReaderSeen.ward`) the first time a step asks for either at any focus.
 * The foes it may focus on are those its orders name, else every foe in the fight; it reads at
 * the one it kept (`keep`) while that one is in the fight, else the nearest, and at the nearest
 * `considers` others as it is asked (`others`, in the senses' order), so a chooser prices its
 * options at each of them and keeps the situation it chose. Its memory is the kept focus's id, what
 * it keeps of the body's rise (`riseMemory`), read as each step is, and of each foe's reach
 * (`reachMemory`), counted as a decision reads it.
 */
export function situationReader(reading: Reading): SituationReader {
  const { spec, hz, rate, delay, rules, ordersOf, considers } = reading;
  const risen = riseMemory(reading.record ?? optionRecord(), reading.parts, reading.techniques);
  const reach = reachMemory();
  const threats = threatReader();
  const state = { focus: null as string | null, risen: risen.state, reach: reach.state };
  const perceiving = new Perceiver(reading.exchange);
  const shared: Shared = {
    spec, hz, rate, delay, rules, risen, reach,
    blowOf: (step) => step.blow === UNREAD ? step.blow = threats.blowOf(step.sight.view, READINGS.predicted) : step.blow,
    wardOf: (step) => step.ward === UNREAD ? step.ward = threats.threatOf(step.sight.view, READINGS.ward) : step.ward,
  };
  /** Whether `other` is a foe in the fight that `orders` let the body focus on. */
  const candidate = (sight: Sight, orders: Orders | null, other: BodySense): boolean =>
    !other.out && other.side !== sight.view.senses.side && (orders?.foes === undefined || namesFoe(orders, other.id));
  const focusOf = (sight: Sight, orders: Orders | null): BodySense | null => {
    const { senses, balance } = sight.view;
    let near: BodySense | null = null;
    let distance = Infinity;
    for (const other of senses.others) {
      if (!candidate(sight, orders, other)) continue;
      if (other.id === state.focus) return other;
      const apart = hypot(other.centre.x - balance.centre.x, other.centre.z - balance.centre.z);
      if (apart < distance) {
        near = other;
        distance = apart;
      }
    }
    return near;
  };
  /** The situation `step` reads at `focus`. */
  const at = (step: Sensed, focus: BodySense | null): Situation => perceiving.at(new SeenAt(shared, step, focus));
  /** The last `read`'s step and focus. */
  let last: Sensed | null = null;
  let lastFocus: BodySense | null = null;
  return {
    state,
    // The situation at the focus (`focusOf`), its rise memory read first.
    read(sight: Sight): Situation {
      risen.read(sight);
      const orders = ordersOf(sight);
      last = { sight, orders, blow: UNREAD, ward: UNREAD };
      lastFocus = focusOf(sight, orders);
      return at(last, lastFocus);
    },
    others(): readonly Situation[] {
      if (!last || considers < 1) return NONE;
      const { sight, orders } = last;
      const centre = sight.view.legs.centre;
      let foes = sight.view.senses.others.filter((other) => other !== lastFocus && candidate(sight, orders, other));
      if (!foes.length) return NONE;
      if (foes.length > considers) {
        // The nearest `considers`, the earlier first on a tie, kept in the senses' order.
        const apart = (other: BodySense) => hypot(other.centre.x - centre.x, other.centre.z - centre.z);
        const ranked = foes.map((other, i) => ({ other, i, d: apart(other) })).sort((a, b) => a.d - b.d || a.i - b.i);
        const near = new Set(ranked.slice(0, considers).map(({ other }) => other));
        foes = foes.filter((other) => near.has(other));
      }
      return foes.map((other) => at(last!, other));
    },
    keep(now: Situation): void { state.focus = now.focus?.id ?? null; },
  };
}

/** No other situation. */
const NONE: readonly Situation[] = Object.freeze([]);
