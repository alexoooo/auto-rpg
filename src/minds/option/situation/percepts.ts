import type { LegsState } from "../../../control/legs-state.ts";
import { atan2, hypot } from "../../../core/math/real.ts";
import { segmentOf, type BodySpec } from "../../../core/bodies/spec/body.ts";
import { headingFrom, restOf } from "../../../core/bodies/read-motion.ts";
import { wrap } from "../../../core/math/turn.ts";
import type { Cover } from "../../../skills/framework/intent.ts";
import { ordersAsked, type Orders } from "../../orders.ts";
import type { Carriages } from "../../../skills/framework/profile/profile.ts";
import type { BodySense } from "../../../core/bodies/senses.ts";
import type { Sight } from "../../decider.ts";
import { foePhase, sensedPosture } from "../../../skills/perception/threat.ts";
import { carriagesOf } from "../../../skills/perception/carriage-numbers.ts";
import { bodyShape } from "../../../skills/perception/body-shape.ts";
import { carriageOf } from "../../../skills/locomotion/move/gaits.ts";
import type { RiseMemory } from "./rise-memory.ts";
import type { ExchangePredictor } from "../contract/predictors.ts";
import type { Bearing, Cues, Percepts, Predictions, ReachMemory, Seen, Situation } from "../contract/situation.ts";

/**
 * **What every percept reads from**, a step's: what a predictor reads (`Seen`), and with it the
 * body's orders, a foe's weapon to ward off, read the first time the step asks for it, and what
 * its reader keeps of its rise and of each foe's reach.
 */
export interface ReaderSeen extends Seen {
  readonly orders: Orders | null;
  /** A foe's weapon to ward off, at the hand that holds it (`READINGS.ward`); null with none. */
  readonly ward: Cover | null;
  readonly risen: RiseMemory;
  /** What its reader keeps of the stretches the body has spent within and out of each foe's reach (`reachMemory`). */
  readonly reach: ReachMemory;
}

/**
 * **A percept**: one named reading of what the body senses, read the first time a step asks for it
 * (`SensedSituation`). Its cue, where it has one, is what of it a chooser watches where its last decision
 * asked for it (`Cues`): a change in the cue is an event, on which the chooser decides at once.
 */
interface Percept<V> {
  read(seen: ReaderSeen): V;
  cue?(value: V): unknown;
}

/** This body's head, and the focus's (its `marks.high`, else its centre). */
const heads = ({ focus, sight }: Seen) => ({
  mine: sight.view.head,
  theirs: focus ? focus.segments.get(focus.spec.marks.high)?.centre ?? focus.centre : null,
});

/** The feet of `ends` the ground bears. */
const bearingOf = (ends: LegsState["ends"]): Bearing => Object.keys(ends).filter((end) => ends[end]!.touching);

/** The way `body`'s `marks.base` faces across the ground, as a vector (its +z); null where it is not sensed. */
function aheadOf(body: BodySense): { readonly x: number; readonly z: number } | null {
  const turn = body.segments.get(body.spec.marks.base)?.rotation;
  return turn ? { x: 2 * (turn.x * turn.z + turn.w * turn.y), z: 1 - 2 * (turn.x * turn.x + turn.y * turn.y) } : null;
}

/**
 * **The bearing of the ground point (`x`, `z`) around `body`**, rad from the way it faces
 * (`aheadOf`), positive to its right; 0 where it is not sensed.
 */
export function bearingAround(body: BodySense, x: number, z: number): number {
  const ahead = aheadOf(body);
  if (!ahead) return 0;
  const to = { x: x - body.centre.x, z: z - body.centre.z };
  return atan2(ahead.z * to.x - ahead.x * to.z, ahead.x * to.x + ahead.z * to.z);
}

/**
 * **The ground point (`x`, `z`) off the way `body` faces**, rad, positive to its right: its `marks.base`'s heading,
 * as a body reads its own (`headingFrom`); 0 where it is not sensed.
 */
export function offFacing(body: BodySense, x: number, z: number): number {
  const base = body.spec.marks.base;
  const turn = body.segments.get(base)?.rotation;
  const spec = segmentOf(body.spec, base);
  return turn && spec ? wrap(atan2(x - body.centre.x, z - body.centre.z) - headingFrom(restOf(spec), turn)) : 0;
}

/**
 * How late the senses show the focus, s: their reaction time (`Senses.reaction`), which a body
 * carried for less is also read at, as each profile's fights began; where they name none, the
 * senses' time less the focus's. Null with no focus, or one sensed without its time.
 */
const reactionOf = ({ focus, sight }: Seen): number | null =>
  focus?.time === undefined ? null : sight.view.senses.reaction ?? sight.view.senses.time - focus.time;

/**
 * **How the body and `other` stand toward each other, each in its carriage** (`carriagesOf`,
 * `carriageOf`): what the Mind reads a profile at. Read so, a body walking in its own carriage is
 * asked at the carriage it stands at, and a stride's swing of the feet asks nothing new.
 */
export function seenCarriages(spec: BodySpec, view: Sight["view"], other: BodySense): Carriages {
  const { own, target } = carriagesOf(spec, view, other);
  return { ...(own ? { own: carriageOf(spec, own) } : {}), ...(target ? { target: carriageOf(other.spec, target) } : {}) };
}

/** How two bodies stand with no focus: neither read. */
const NO_CARRIAGES: Carriages = Object.freeze({});

/**
 * **How each percept is read** (`Percepts`, which says what each is), by its name, in the order a
 * situation keeps them; with its cue, where a chooser watches it (`Percept.cue`).
 */
const PERCEPTS = Object.freeze<{ readonly [K in keyof Percepts]: Percept<Percepts[K]> }>({
  down: { read: (seen) => seen.sight.view.down, cue: (down) => down },
  posture: { read: ({ sight }) => sight.view.ground?.position ?? (sight.view.down ? "between" : "standing"), cue: (posture) => posture },
  rising: { read: (seen) => seen.risen.state.rising },
  ground: { read: ({ risen, sight }) => risen.state.rising ? sight.view.ground : null },
  tumbled: { read: (seen) => seen.risen.state.tumbled },
  regained: { read: (seen) => seen.risen.state.regained },
  where: { read: ({ sight }) => ({ x: sight.view.legs.centre.x, z: sight.view.legs.centre.z, face: sight.report.legs.heading }) },
  reached: { read: (seen) => seen.reach },
  orders: { read: (seen) => seen.orders, cue: ordersAsked },
  focus: { read: (seen) => seen.focus, cue: (focus) => focus?.id ?? null },
  apart: { read: ({ focus, sight }) => {
    if (!focus) return Infinity;
    const centre = sight.view.legs.centre;
    return hypot(focus.centre.x - centre.x, focus.centre.z - centre.z);
  } },
  incoming: { read: (seen) => seen.blow?.cover ?? null, cue: (incoming) => incoming !== null },
  ward: { read: (seen) => seen.ward },
  range: { read: (seen) => {
    const { mine, theirs } = heads(seen);
    return theirs ? hypot(theirs.x - mine.x, theirs.z - mine.z) : Infinity;
  } },
  around: { read: ({ focus, sight }) => focus ? bearingAround(focus, sight.view.legs.centre.x, sight.view.legs.centre.z) : 0 },
  facing: { read: ({ focus, sight }) => focus ? offFacing(focus, sight.view.legs.centre.x, sight.view.legs.centre.z) : 0 },
  reaction: { read: reactionOf },
  lead: { read: ({ focus, sight }) => focus ? sight.view.senses.life - focus.life : 0 },
  lateness: { read: ({ sight }) => {
    const { begins, ends, time } = sight.view.senses;
    return begins === undefined || ends === undefined || !(ends > begins) ? 0 : Math.min(1, Math.max(0, (time - begins) / (ends - begins)));
  } },
  stride: { read: ({ sight }) => sight.view.legs.phase },
  bearing: { read: ({ sight }) => bearingOf(sight.view.legs.ends) },
  velocity: { read: ({ sight }) => ({ x: sight.view.legs.velocity.x, z: sight.view.legs.velocity.z }) },
  legsUnmet: { read: ({ sight }) => sight.report.legs.unmet },
  motorUnmet: { read: ({ sight }) => sight.view.unmet },
  phase: { read: ({ focus, blow }) => foePhase(focus, blow) },
  foePosture: { read: ({ focus }) => focus ? sensedPosture(focus) : "standing" },
  carriages: { read: ({ focus, spec, sight }) => focus ? seenCarriages(spec, sight.view, focus) : NO_CARRIAGES },
  foeShape: { read: ({ focus, sight }) => focus ? bodyShape(focus, sight.view.legs.centre.x, sight.view.legs.centre.z) : null },
  contact: { read: ({ focus, blow }) => focus && blow?.foe.id === focus.id ? blow.seconds : Infinity },
});

/** The percepts' names, in their order. */
const PERCEIVED = Object.freeze(Object.keys(PERCEPTS) as (keyof Percepts)[]);

/** The percepts' names that have a cue, in their order. */
const CUED = Object.freeze(PERCEIVED.filter((name) => PERCEPTS[name].cue !== undefined));

/** The bit a cued percept is counted by (`AskedCues.bits`): its place in `CUED`. */
function bitOf(name: keyof Percepts): number {
  const place = CUED.indexOf(name);
  if (place < 0) throw new Error(`${name} has no cue to count`);
  return 1 << place;
}

/** The bit of each cued percept, by its name: what a situation counts it by as it is asked for (`SensedSituation`). */
const ASKED = Object.freeze({
  down: bitOf("down"), posture: bitOf("posture"), orders: bitOf("orders"), focus: bitOf("focus"), incoming: bitOf("incoming"),
});
if (Object.keys(ASKED).length !== CUED.length) throw new Error("a cued percept is not counted as it is asked for");

/** What a percept or prediction holds before it is first asked for. */
const UNREAD = Symbol("unread");
type Unread = typeof UNREAD;

/**
 * **What a chooser watches of a reader's situations** (`Cues`): which cued percepts were asked
 * for since it last cleared them, of any situation the reader made.
 */
class AskedCues implements Cues {
  /** The cued percepts asked for since `clear`, a bit each, by their place in `CUED`. */
  bits = 0;

  event(now: Situation, watched: readonly string[]): string {
    const was = this.bits;
    const cueOf = (name: string): unknown => (PERCEPTS[name as keyof Percepts] as Percept<unknown>).cue!(now[name as keyof Percepts]);
    const text = JSON.stringify(watched.map(cueOf));
    this.bits = was;
    return text;
  }

  clear(): void { this.bits = 0; }

  asked(): string[] { return CUED.filter((_, c) => (this.bits & 1 << c) !== 0); }
}

/**
 * **The predictions at one situation** (`Predictions`): each read by its Mind's exchange
 * predictor from what the situation reads from (`ReaderSeen`), the first time it is asked, and
 * kept.
 */
class SensedPredictions implements Predictions {
  private readonly exchange: ExchangePredictor;
  private readonly seen: ReaderSeen;
  private dangerRead: Predictions["danger"] | Unread = UNREAD;
  private pressureRead: Predictions["pressure"] | Unread = UNREAD;
  private downRead: Predictions["down"] | Unread = UNREAD;
  private turnedRead: Predictions["turned"] | Unread = UNREAD;
  private blowsRead: Predictions["blows"] | Unread = UNREAD;

  constructor(exchange: ExchangePredictor, seen: ReaderSeen) {
    this.exchange = exchange;
    this.seen = seen;
  }

  get danger(): Predictions["danger"] {
    return this.dangerRead === UNREAD ? this.dangerRead = this.exchange.danger(this.seen) : this.dangerRead;
  }

  get pressure(): Predictions["pressure"] {
    return this.pressureRead === UNREAD ? this.pressureRead = this.exchange.pressure(this.seen) : this.pressureRead;
  }

  get down(): Predictions["down"] {
    return this.downRead === UNREAD ? this.downRead = this.exchange.down(this.seen) : this.downRead;
  }

  get turned(): Predictions["turned"] {
    return this.turnedRead === UNREAD ? this.turnedRead = this.exchange.turned(this.seen) : this.turnedRead;
  }

  get blows(): Predictions["blows"] {
    return this.blowsRead === UNREAD ? this.blowsRead = this.exchange.blows(this.seen) : this.blowsRead;
  }
}

/**
 * **The situation one step's sight reads at a focus** (`Situation`): each percept (`PERCEPTS`)
 * read from what the step saw (`ReaderSeen`) the first time it is asked, and kept, so a situation
 * kept past its step reads its own step. A cued percept asked for is counted for its chooser
 * (`AskedCues`), each time it is asked.
 */
class SensedSituation implements Situation {
  readonly sight: Sight;
  readonly time: number;
  readonly predictions: Predictions;
  readonly cues: AskedCues;
  /** None at the state now (`Situation.grace`). */
  readonly grace = undefined;
  private readonly seen: ReaderSeen;
  private downRead: Percepts["down"] | Unread = UNREAD;
  private postureRead: Percepts["posture"] | Unread = UNREAD;
  private risingRead: Percepts["rising"] | Unread = UNREAD;
  private groundRead: Percepts["ground"] | Unread = UNREAD;
  private tumbledRead: Percepts["tumbled"] | Unread = UNREAD;
  private regainedRead: Percepts["regained"] | Unread = UNREAD;
  private whereRead: Percepts["where"] | Unread = UNREAD;
  private reachedRead: Percepts["reached"] | Unread = UNREAD;
  private ordersRead: Percepts["orders"] | Unread = UNREAD;
  private focusRead: Percepts["focus"] | Unread = UNREAD;
  private apartRead: Percepts["apart"] | Unread = UNREAD;
  private incomingRead: Percepts["incoming"] | Unread = UNREAD;
  private wardRead: Percepts["ward"] | Unread = UNREAD;
  private rangeRead: Percepts["range"] | Unread = UNREAD;
  private aroundRead: Percepts["around"] | Unread = UNREAD;
  private facingRead: Percepts["facing"] | Unread = UNREAD;
  private reactionRead: Percepts["reaction"] | Unread = UNREAD;
  private leadRead: Percepts["lead"] | Unread = UNREAD;
  private latenessRead: Percepts["lateness"] | Unread = UNREAD;
  private strideRead: Percepts["stride"] | Unread = UNREAD;
  private bearingRead: Percepts["bearing"] | Unread = UNREAD;
  private velocityRead: Percepts["velocity"] | Unread = UNREAD;
  private legsUnmetRead: Percepts["legsUnmet"] | Unread = UNREAD;
  private motorUnmetRead: Percepts["motorUnmet"] | Unread = UNREAD;
  private phaseRead: Percepts["phase"] | Unread = UNREAD;
  private foePostureRead: Percepts["foePosture"] | Unread = UNREAD;
  private carriagesRead: Percepts["carriages"] | Unread = UNREAD;
  private foeShapeRead: Percepts["foeShape"] | Unread = UNREAD;
  private contactRead: Percepts["contact"] | Unread = UNREAD;

  constructor(seen: ReaderSeen, exchange: ExchangePredictor, cues: AskedCues) {
    this.sight = seen.sight;
    this.time = seen.sight.view.time;
    this.predictions = new SensedPredictions(exchange, seen);
    this.cues = cues;
    this.seen = seen;
  }

  get down(): Percepts["down"] {
    this.cues.bits |= ASKED.down;
    return this.downRead === UNREAD ? this.downRead = PERCEPTS.down.read(this.seen) : this.downRead;
  }

  get posture(): Percepts["posture"] {
    this.cues.bits |= ASKED.posture;
    return this.postureRead === UNREAD ? this.postureRead = PERCEPTS.posture.read(this.seen) : this.postureRead;
  }

  get rising(): Percepts["rising"] {
    return this.risingRead === UNREAD ? this.risingRead = PERCEPTS.rising.read(this.seen) : this.risingRead;
  }

  get ground(): Percepts["ground"] {
    return this.groundRead === UNREAD ? this.groundRead = PERCEPTS.ground.read(this.seen) : this.groundRead;
  }

  get tumbled(): Percepts["tumbled"] {
    return this.tumbledRead === UNREAD ? this.tumbledRead = PERCEPTS.tumbled.read(this.seen) : this.tumbledRead;
  }

  get regained(): Percepts["regained"] {
    return this.regainedRead === UNREAD ? this.regainedRead = PERCEPTS.regained.read(this.seen) : this.regainedRead;
  }

  get where(): Percepts["where"] {
    return this.whereRead === UNREAD ? this.whereRead = PERCEPTS.where.read(this.seen) : this.whereRead;
  }

  get reached(): Percepts["reached"] {
    return this.reachedRead === UNREAD ? this.reachedRead = PERCEPTS.reached.read(this.seen) : this.reachedRead;
  }

  get orders(): Percepts["orders"] {
    this.cues.bits |= ASKED.orders;
    return this.ordersRead === UNREAD ? this.ordersRead = PERCEPTS.orders.read(this.seen) : this.ordersRead;
  }

  get focus(): Percepts["focus"] {
    this.cues.bits |= ASKED.focus;
    return this.focusRead === UNREAD ? this.focusRead = PERCEPTS.focus.read(this.seen) : this.focusRead;
  }

  get apart(): Percepts["apart"] {
    return this.apartRead === UNREAD ? this.apartRead = PERCEPTS.apart.read(this.seen) : this.apartRead;
  }

  get incoming(): Percepts["incoming"] {
    this.cues.bits |= ASKED.incoming;
    return this.incomingRead === UNREAD ? this.incomingRead = PERCEPTS.incoming.read(this.seen) : this.incomingRead;
  }

  get ward(): Percepts["ward"] {
    return this.wardRead === UNREAD ? this.wardRead = PERCEPTS.ward.read(this.seen) : this.wardRead;
  }

  get range(): Percepts["range"] {
    return this.rangeRead === UNREAD ? this.rangeRead = PERCEPTS.range.read(this.seen) : this.rangeRead;
  }

  get around(): Percepts["around"] {
    return this.aroundRead === UNREAD ? this.aroundRead = PERCEPTS.around.read(this.seen) : this.aroundRead;
  }

  get facing(): Percepts["facing"] {
    return this.facingRead === UNREAD ? this.facingRead = PERCEPTS.facing.read(this.seen) : this.facingRead;
  }

  get reaction(): Percepts["reaction"] {
    return this.reactionRead === UNREAD ? this.reactionRead = PERCEPTS.reaction.read(this.seen) : this.reactionRead;
  }

  get lead(): Percepts["lead"] {
    return this.leadRead === UNREAD ? this.leadRead = PERCEPTS.lead.read(this.seen) : this.leadRead;
  }

  get lateness(): Percepts["lateness"] {
    return this.latenessRead === UNREAD ? this.latenessRead = PERCEPTS.lateness.read(this.seen) : this.latenessRead;
  }

  get stride(): Percepts["stride"] {
    return this.strideRead === UNREAD ? this.strideRead = PERCEPTS.stride.read(this.seen) : this.strideRead;
  }

  get bearing(): Percepts["bearing"] {
    return this.bearingRead === UNREAD ? this.bearingRead = PERCEPTS.bearing.read(this.seen) : this.bearingRead;
  }

  get velocity(): Percepts["velocity"] {
    return this.velocityRead === UNREAD ? this.velocityRead = PERCEPTS.velocity.read(this.seen) : this.velocityRead;
  }

  get legsUnmet(): Percepts["legsUnmet"] {
    return this.legsUnmetRead === UNREAD ? this.legsUnmetRead = PERCEPTS.legsUnmet.read(this.seen) : this.legsUnmetRead;
  }

  get motorUnmet(): Percepts["motorUnmet"] {
    return this.motorUnmetRead === UNREAD ? this.motorUnmetRead = PERCEPTS.motorUnmet.read(this.seen) : this.motorUnmetRead;
  }

  get phase(): Percepts["phase"] {
    return this.phaseRead === UNREAD ? this.phaseRead = PERCEPTS.phase.read(this.seen) : this.phaseRead;
  }

  get foePosture(): Percepts["foePosture"] {
    return this.foePostureRead === UNREAD ? this.foePostureRead = PERCEPTS.foePosture.read(this.seen) : this.foePostureRead;
  }

  get carriages(): Percepts["carriages"] {
    return this.carriagesRead === UNREAD ? this.carriagesRead = PERCEPTS.carriages.read(this.seen) : this.carriagesRead;
  }

  get foeShape(): Percepts["foeShape"] {
    return this.foeShapeRead === UNREAD ? this.foeShapeRead = PERCEPTS.foeShape.read(this.seen) : this.foeShapeRead;
  }

  get contact(): Percepts["contact"] {
    return this.contactRead === UNREAD ? this.contactRead = PERCEPTS.contact.read(this.seen) : this.contactRead;
  }
}

/**
 * **A body's situations** (`Situation`), each read from a step's `ReaderSeen` (`at`), its
 * predictions by `exchange`. Which cued percepts any of its situations was asked for is counted
 * for a chooser in one place (`Situation.cues`).
 */
export class Perceiver {
  private readonly exchange: ExchangePredictor;
  private readonly cues = new AskedCues();

  constructor(exchange: ExchangePredictor) {
    this.exchange = exchange;
  }

  /** **The situation `seen` reads**, its percepts and predictions read as they are asked. */
  at(seen: ReaderSeen): Situation {
    return new SensedSituation(seen, this.exchange, this.cues);
  }
}
