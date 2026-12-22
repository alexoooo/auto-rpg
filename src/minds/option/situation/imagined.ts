import { SETTLED } from "../../../skills/intent/action-window.ts";
import type { Sight } from "../../decider.ts";
import { bearingAround } from "./percepts.ts";
import { graceAt, inReach } from "./reach-memory.ts";
import type { ExchangePredictor, FoeMovement } from "../contract/predictors.ts";
import type { Coming, Cues, Percepts, Predictions, Pressure, Situation } from "../contract/situation.ts";
import { given } from "../../../skills/framework/profile/source.ts";
import { hypot } from "../../../core/math/real.ts";
import type { BodySense } from "../../../core/bodies/senses.ts";
import type { Leaves } from "../contract/terms.ts";

/** No action under way: a state an Option leaves the body in (`situationAfter`). */
const NO_ACTIONS: Sight["report"]["actions"] = Object.freeze([]);

/** A sight after its actions end, inheriting every other report and sight reading. */
const afterActions = (sight: Sight): Sight => Object.create(sight, {
  report: { value: Object.create(sight.report, { actions: { value: NO_ACTIONS } }) },
});

/** No blow coming, past the one that was (`Coming`). */
const PAST: Coming = Object.freeze({ life: 0, source: given("the blow that was coming has ended") });

/** **Predictions read through others** (`parent`): each its parent's, unless a kind of it below holds another in its place. */
class ThroughPredictions implements Predictions {
  protected readonly parent: Predictions;

  constructor(parent: Predictions) {
    this.parent = parent;
  }

  get danger(): Predictions["danger"] { return this.parent.danger; }
  get pressure(): Predictions["pressure"] { return this.parent.pressure; }
  get down(): Predictions["down"] { return this.parent.down; }
  get turns(): Predictions["turns"] { return this.parent.turns; }
  get blows(): Predictions["blows"] { return this.parent.blows; }
}

/** Predictions past the blow coming: none comes there (`PAST`), and every other prediction is its parent's. */
class PastDanger extends ThroughPredictions {
  override get danger(): Coming { return PAST; }
}

/** Predictions with the body standing otherwise: the focus's pressure on it as read there, and every other prediction its parent's. */
class CarriedPredictions extends ThroughPredictions {
  private readonly stood: Pressure;

  constructor(parent: Predictions, stood: Pressure) {
    super(parent);
    this.stood = stood;
  }

  override get pressure(): Pressure { return this.stood; }
}

/**
 * Predictions for one search: the focus's pressure keeps scratch for the search's repeated
 * questions (`Pressure.cached`), made the first time it is asked, and every other prediction is
 * its parent's.
 */
class SearchPredictions extends ThroughPredictions {
  private kept: Pressure | null = null;

  override get pressure(): Pressure { return this.kept ??= this.parent.pressure.cached(); }
}

/** Predictions past the blow coming, every other prediction `predictions`' own. */
const afterDanger = (predictions: Predictions): Predictions => new PastDanger(predictions);

/**
 * Each overlay of predictions at another own carriage (`predictionsAtCarriage`), by the predictions and
 * the carriage. A cache: neither ever changes.
 */
const CARRIED_PREDICTIONS = new WeakMap<Predictions, WeakMap<object, Predictions>>();

/**
 * **`predictions` with the body standing at `own`**: its focus's pressure on it read there
 * (`Pressure.atCarriage`); made once for the two.
 */
function predictionsAtCarriage(predictions: Predictions, own: NonNullable<Leaves["carriage"]>): Predictions {
  let by = CARRIED_PREDICTIONS.get(predictions);
  if (!by) CARRIED_PREDICTIONS.set(predictions, by = new WeakMap());
  let made = by.get(own);
  if (!made) {
    const pressure = predictions.pressure.atCarriage(own);
    by.set(own, made = pressure === predictions.pressure ? predictions : new CarriedPredictions(predictions, pressure));
  }
  return made;
}

/** What an imagined situation holds of a percept it reads as its parent does. */
const AS_BEFORE = Symbol("as before");
type AsBefore = typeof AS_BEFORE;

/**
 * **A situation read through another** (`parent`): its own sight, predictions and grace, each
 * percept it holds another value of (`situationAfter`), and every other percept as its parent reads it.
 * A percept it holds is not asked of the situation now, so it is not counted for a chooser
 * (`Cues`); one its parent reads is.
 */
class ImaginedSituation implements Situation {
  readonly sight: Sight;
  readonly time: number;
  readonly predictions: Predictions;
  readonly cues: Cues;
  grace: number | undefined;
  struck: string | null | undefined;
  private readonly parent: Situation;
  private downThere: Percepts["down"] | AsBefore = AS_BEFORE;
  private postureThere: Percepts["posture"] | AsBefore = AS_BEFORE;
  private groundThere: Percepts["ground"] | AsBefore = AS_BEFORE;
  private whereThere: Percepts["where"] | AsBefore = AS_BEFORE;
  private focusThere: Percepts["focus"] | AsBefore = AS_BEFORE;
  private apartThere: Percepts["apart"] | AsBefore = AS_BEFORE;
  private incomingThere: Percepts["incoming"] | AsBefore = AS_BEFORE;
  private rangeThere: Percepts["range"] | AsBefore = AS_BEFORE;
  private aroundThere: Percepts["around"] | AsBefore = AS_BEFORE;
  private strideThere: Percepts["stride"] | AsBefore = AS_BEFORE;
  private velocityThere: Percepts["velocity"] | AsBefore = AS_BEFORE;
  private phaseThere: Percepts["phase"] | AsBefore = AS_BEFORE;
  private carriagesThere: Percepts["carriages"] | AsBefore = AS_BEFORE;

  private constructor(parent: Situation, sight: Sight, predictions: Predictions) {
    this.sight = sight;
    this.time = parent.time;
    this.predictions = predictions;
    this.cues = parent.cues;
    this.grace = parent.grace;
    this.struck = parent.struck;
    this.parent = parent;
  }

  /** `at` read with `predictions` in place of its own: every percept, its sight and its grace `at`'s. */
  static withPredictions(at: Situation, predictions: Predictions): Situation {
    return new ImaginedSituation(at, at.sight, predictions);
  }

  /**
   * A placement with the sight and predictions after the actions and blow coming end, and the focus
   * as it is there (`focus`; `at`'s own where it has not moved). A search calls it for every state
   * it makes, so it takes its arguments by place and no argument object is made.
   */
  static after(
    at: Situation, leaves: Leaves, seconds: number, sight: Sight, predictions: Predictions, focus: BodySense | null,
  ): Situation {
    const where = leaves.where;
    // Standing otherwise, the body reads the two pressures at its carriage there.
    const there = new ImaginedSituation(at, sight, leaves.carriage ? predictionsAtCarriage(predictions, leaves.carriage) : predictions);
    there.struck = leaves.struck ?? null;
    there.groundThere = null;
    there.incomingThere = null;
    if (leaves.carriage) there.carriagesThere = { ...at.carriages, own: leaves.carriage };
    if (focus !== at.focus) there.focusThere = focus;
    if (where) there.whereThere = where;
    const from = where ?? (focus !== at.focus ? at.where : undefined);
    if (from && focus) {
      const apart = hypot(from.x - focus.centre.x, from.z - focus.centre.z);
      there.apartThere = apart;
      there.rangeThere = apart + at.range - at.apart;
      there.aroundThere = leaves.around ?? bearingAround(focus, from.x, from.z);
    } else if (!where && leaves.around !== undefined) there.aroundThere = leaves.around;
    if (leaves.posture) {
      there.postureThere = leaves.posture;
      there.downThere = leaves.posture !== "standing";
    }
    if (leaves.phase) there.phaseThere = leaves.phase;
    if (leaves.velocity) {
      there.velocityThere = leaves.velocity;
      if (hypot(leaves.velocity.x, leaves.velocity.z) <= SETTLED) there.strideThere = "stand";
    }
    const latency = at.predictions.pressure.latency;
    const was = graceAt(at);
    const within = inReach(there);
    there.grace = leaves.grace ?? (within !== inReach(at) ? was : within ? Math.max(0, was - seconds) : Math.min(latency, was + seconds));
    return there;
  }

  get down(): Percepts["down"] { return this.downThere === AS_BEFORE ? this.parent.down : this.downThere; }
  get posture(): Percepts["posture"] { return this.postureThere === AS_BEFORE ? this.parent.posture : this.postureThere; }
  get rising(): Percepts["rising"] { return this.parent.rising; }
  get ground(): Percepts["ground"] { return this.groundThere === AS_BEFORE ? this.parent.ground : this.groundThere; }
  get tumbled(): Percepts["tumbled"] { return this.parent.tumbled; }
  get regained(): Percepts["regained"] { return this.parent.regained; }
  get where(): Percepts["where"] { return this.whereThere === AS_BEFORE ? this.parent.where : this.whereThere; }
  get reached(): Percepts["reached"] { return this.parent.reached; }
  get orders(): Percepts["orders"] { return this.parent.orders; }
  get focus(): Percepts["focus"] { return this.focusThere === AS_BEFORE ? this.parent.focus : this.focusThere; }
  get apart(): Percepts["apart"] { return this.apartThere === AS_BEFORE ? this.parent.apart : this.apartThere; }
  get incoming(): Percepts["incoming"] { return this.incomingThere === AS_BEFORE ? this.parent.incoming : this.incomingThere; }
  get ward(): Percepts["ward"] { return this.parent.ward; }
  get range(): Percepts["range"] { return this.rangeThere === AS_BEFORE ? this.parent.range : this.rangeThere; }
  get around(): Percepts["around"] { return this.aroundThere === AS_BEFORE ? this.parent.around : this.aroundThere; }
  get reaction(): Percepts["reaction"] { return this.parent.reaction; }
  get lead(): Percepts["lead"] { return this.parent.lead; }
  get lateness(): Percepts["lateness"] { return this.parent.lateness; }
  get stride(): Percepts["stride"] { return this.strideThere === AS_BEFORE ? this.parent.stride : this.strideThere; }
  get bearing(): Percepts["bearing"] { return this.parent.bearing; }
  get velocity(): Percepts["velocity"] { return this.velocityThere === AS_BEFORE ? this.parent.velocity : this.velocityThere; }
  get legsUnmet(): Percepts["legsUnmet"] { return this.parent.legsUnmet; }
  get motorUnmet(): Percepts["motorUnmet"] { return this.parent.motorUnmet; }
  get phase(): Percepts["phase"] { return this.phaseThere === AS_BEFORE ? this.parent.phase : this.phaseThere; }
  get foePosture(): Percepts["foePosture"] { return this.parent.foePosture; }
  get carriages(): Percepts["carriages"] { return this.carriagesThere === AS_BEFORE ? this.parent.carriages : this.carriagesThere; }
  get foeShape(): Percepts["foeShape"] { return this.parent.foeShape; }
  get contact(): Percepts["contact"] { return this.parent.contact; }
}

/**
 * **`root` as one search reads it**: its focus's pressure keeps scratch for the search's repeated
 * questions (`Pressure.cached`), made the first time it is asked; every percept and every other
 * prediction is `root`'s own. The scratch ends with the search.
 */
export function searchRoot(root: Situation): Situation {
  return ImaginedSituation.withPredictions(root, new SearchPredictions(root.predictions));
}

/**
 * **The state `leaves` leaves the body in** (`Leaves`), from `at`, read through it: where it stands
 * (`where`), and from there its range centre to centre and head to head to the focus, the head as
 * far from the centre as at `at`, and its bearing around the focus, unless `leaves` names it; its
 * posture, down where it is not standing, and its velocity, its carriage standing where that leaves
 * it still (`stride`, `still`). A state an Option leaves is later than
 * the blow coming and the body's own blows under way: no blow comes there (`incoming`,
 * `Predictions.danger`), none of its own is under way there (`SkillReport.actions`), and no ground
 * reading is read there (`ground`). Its grace (`Situation.grace`) is what `leaves` reckons; else
 * `at`'s: spent over the Option's `seconds` where both are within the focus's reach (one stretch in
 * reach counts the focus's latency once), restored over them where both are out of it (never past
 * the latency), and as it was where the body crosses the reach's edge, the crossing's time unknown.
 * The foe and every other percept are as `at` reads them.
 */
export function situationAfter(at: Situation, leaves: Leaves, seconds: number): Situation {
  return ImaginedSituation.after(at, leaves, seconds, afterActions(at.sight), afterDanger(at.predictions), at.focus);
}

/** A focus placed where it is: no motion over the ground. */
const STILL = Object.freeze({ x: 0, y: 0, z: 0 });

/** **A focus placed along a measured path** (`placing`): the path, where the focus began it, and the seconds along it. */
interface Along {
  readonly path: (seconds: number) => { readonly x: number; readonly z: number };
  readonly from: BodySense["centre"];
  readonly seconds: number;
}

/**
 * Placements within one search, sharing read-only sights and predictions after their actions and
 * incoming blow end. Each overlay maps to itself, so descendants keep the same overlay; geometry,
 * posture and grace still belong to each situation. The scratch ends with the search. The focus
 * is where `foeMovement` measured it, where given and it reads the state: along the path it reads from the
 * first state of a line that places the focus so (`FoeMovement.from`), the line's seconds so far
 * along it. Else it is where `exchange` predicts it after an Option's seconds, at most `carry`
 * (`ExchangePredictor.later`): along a line it moves over the first step alone, at most `carry` s;
 * none, as it stands now. Either way it is still where it is placed.
 */
export function placing(exchange: ExchangePredictor, carry: number, foeMovement: FoeMovement | null = null): typeof situationAfter {
  const sights = new WeakMap<Sight, Sight>();
  const predictions = new WeakMap<Predictions, Predictions>();
  /** Each focus placed along a measured path (`Along`). */
  const along = new WeakMap<BodySense, Along>();
  /** The focus of `at` `seconds` s on: along its measured path where `foeMovement` reads one, else as `exchange` carries it. */
  const later = (at: Situation, focus: BodySense, seconds: number): BodySense => {
    const was = along.get(focus);
    const path = was?.path ?? foeMovement?.from(at);
    if (!path) return exchange.later(focus, Math.min(seconds, carry));
    const from = was?.from ?? focus.centre;
    const so = (was?.seconds ?? 0) + seconds;
    const moved = path(so);
    const centre = { x: from.x + moved.x, y: from.y, z: from.z + moved.z };
    const next = Object.create(focus, { centre: { value: centre }, velocity: { value: STILL } }) as BodySense;
    along.set(next, { path, from, seconds: so });
    return next;
  };
  return (at, leaves, seconds) => {
    let sight = sights.get(at.sight);
    let predicted = predictions.get(at.predictions);
    if (!sight) {
      sight = afterActions(at.sight);
      sights.set(at.sight, sight);
      sights.set(sight, sight);
    }
    if (!predicted) {
      predicted = afterDanger(at.predictions);
      predictions.set(at.predictions, predicted);
      predictions.set(predicted, predicted);
    }
    return ImaginedSituation.after(at, leaves, seconds, sight, predicted, at.focus && later(at, at.focus, seconds));
  };
}
