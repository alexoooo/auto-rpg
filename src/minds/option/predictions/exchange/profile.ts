import { turnAt } from "../../../../control/balance/walk-envelope.ts";
import { walkEnvelope } from "../../../../skills/locomotion/shared/measured.ts";
import { hypot } from "../../../../core/math/real.ts";
import type { BodySpec } from "../../../../core/bodies/spec/body.ts";
import { startVelocity } from "../../../../skills/framework/profile/numbers.ts";
import type { BodySense } from "../../../../core/bodies/senses.ts";
import { foePhase, sensedPosture } from "../../../../skills/perception/threat.ts";
import { turned } from "../../../../skills/perception/carriage-numbers.ts";
import type { Position } from "../../../../control/ground-reading.ts";
import type { ExchangePredictor, Guesses, Placing } from "../../contract/predictors.ts";
import type { Coming, DownCost, Predictions, Seen } from "../../contract/situation.ts";
import { pairPressure, type PairPressure, type PressureModel } from "./pressure-model.ts";
import type { ObservedPressure } from "./observed.ts";
import { UNMEASURED_TURN } from "../by-hand.ts";
import { blowLife } from "../../../../combat/blow-life.ts";
import { bearingAround, offFacing, seenCarriages } from "../../situation/percepts.ts";
import { pressureBy, type PressureFields, ProfilePressure, NO_PRESSURE, weakestOf } from "./pressure.ts";
import { given, notPriced } from "../../../../skills/framework/profile/source.ts";

/** **What a second down is priced by**: the body's posture alone, or the focus's pressure where it lies, as a body standing there. */
export type DownBy = "posture" | "pressure";

/**
 * **What a foe turns to bring to 0** as it turns toward a body: that body's bearing around it (`around`, `bearingAround`), or how
 * far off the way it faces that body is (`facing`, `offFacing`).
 */
export type TurningBy = "around" | "facing";
const TURNING: Readonly<Record<TurningBy, (foe: BodySense, x: number, z: number) => number>> = { around: bearingAround, facing: offFacing };

/** The turn that brings `angle` to 0, or as near as `most` rad go. */
const toZero = (angle: number, most: number): number => angle < 0 ? Math.min(-angle, most) : -Math.min(angle, most);

/**
 * **What the profile predictor is built with** (`ProfileExchange`): what bouts measured a foe's fighting
 * took from a body (`PressureModel`), null to read the rate of its limbs' strikes alone; what a second
 * down is priced by; and what a foe turns by.
 */
interface ProfileTables {
  readonly pressure: PressureModel | ObservedPressure | null;
  readonly down: DownBy;
  readonly turning: TurningBy;
}

/**
 * Each spec's turn standing measured on the body nearest it, rad/s, found once; where it turned none,
 * what it is taken for (`UNMEASURED_TURN`). A cache: a spec never changes.
 */
const TURNS = new WeakMap<BodySpec, number>();

/**
 * **How fast a body of `spec` turns to face**, rad/s: its measured turn walking slowest (`turnAt`,
 * `walkEnvelope`); where it turned none, or its balance was measured on none, what it is taken for (`UNMEASURED_TURN`).
 */
function turnOf(spec: BodySpec): number {
  const known = TURNS.get(spec);
  if (known !== undefined) return known;
  const measured = walkEnvelope(spec);
  const turn = measured ? turnAt(measured, 0) : 0;
  const rate = turn > 0 ? turn : UNMEASURED_TURN;
  TURNS.set(spec, rate);
  return rate;
}

/** This body's phase as a foe's strike meets it (`FoePhase`'s): striking while a blow of its own is under way, else clear. */
const ownPhase = ({ sight }: Seen): string => sight.report.actions.length > 0 ? "striking" : "clear";

/**
 * Where a guess puts the limbs of a body striking one whose posture is `posture` (`Placing`):
 * within their reach of a body standing; null of one lying, which no guess is of.
 */
const placingAt = (posture: string): Placing | null => posture === "standing" ? "reach" : null;

/**
 * The blow coming where there is none; where the focus's fighting measured in bouts counts it
 * already, for a body on its feet; and where those bouts are read and the body lies, which they do not
 * price (`Coming`).
 */
const NONE_COMING: Coming = Object.freeze({ life: 0, source: given("no blow is coming") });
const COUNTED: Coming = Object.freeze({ life: 0, source: given("the focus's fighting measured in bouts counts the blow coming") });
const UNCOUNTED: Coming = Object.freeze({
  life: 0,
  source: notPriced("the bouts measured price a body on its feet, and nothing else prices the blow coming at one lying"),
});

/**
 * **The exchange as measured profiles predict it** (`ExchangePredictor`), built with its tables
 * (`ProfileTables`). The focus's pressure is its strikes' rate (`ratePressure`): the focus
 * throwing its strikes back to back from wherever it stands, each as it is guessed. Where
 * the model of what bouts measured reads a standing focus's body fighting this one
 * (`measuredAgainst`), the rate is read by that (`ProfilePressure.measured`), the focus doing as it is
 * now (`foePhase`): its moments carry how soon its blows came, so no grace is kept of it (its
 * latency none), and what a blow under way took, so the blow coming is priced at none beside it
 * (`danger`). Time down is that pressure where the body lies, or by its posture alone (`DownBy`):
 * the rate bouts measured, else the focus's peak damage.
 */
export class ProfileExchange implements ExchangePredictor {
  private readonly tables: ProfileTables;
  /** What it guesses where nothing is measured. */
  private readonly guesses: Guesses;

  constructor({ guesses, ...tables }: ProfileTables & { readonly guesses: Guesses }) {
    this.tables = tables;
    this.guesses = guesses;
  }

  danger(seen: Seen): Coming {
    const measured = this.measuredAgainst(seen);
    if (measured && (!("models" in measured.model) || !seen.blow || seen.blow.foe.id === seen.focus?.id)) {
      if (!seen.blow) return NONE_COMING;
      return !seen.sight.view.down || this.tables.down === "pressure" || "down" in measured.model ? COUNTED : UNCOUNTED;
    }
    return seen.blow ? this.coming(seen, seen.blow) : NONE_COMING;
  }

  pressure(seen: Seen): ProfilePressure {
    const focus = seen.focus;
    if (!focus) return NO_PRESSURE;
    const rate = this.ratePressure(seen, focus);
    const pair = this.measuredAgainst(seen);
    if (!pair) return new ProfilePressure(rate, null);
    const reads = [...rate.reads, { what: "fighting, in bouts", source: pair.source }];
    return new ProfilePressure({
      ...rate, latency: 0, reads, source: weakestOf(reads), measured: { pair, doing: foePhase(focus, seen.blow) },
    }, null);
  }

  /**
   * What a second down costs in each posture (`downCostOf`) against the focus, and with none one of
   * its own kind; each found once a posture. Null where the pressure prices a body down.
   */
  down(seen: Seen): ((posture: Position) => DownCost) | null {
    if (this.tables.down === "pressure") return null;
    const foe = seen.focus?.spec ?? seen.spec;
    const costs = new Map<Position, DownCost>();
    return (posture) => {
      let cost = costs.get(posture);
      if (cost === undefined) costs.set(posture, cost = this.downCostOf(seen, foe, posture));
      return cost;
    };
  }

  /**
   * The foe turns at its measured rate (`turnOf`) until it faces the point, and the bearing by what `turning` reads until that is 0
   * (`TURNING`). Turned as far as half a turn, where a bearing jumps from one side to the other, it is held there on the side it came from.
   */
  turned(): Predictions["turned"] {
    const off = TURNING[this.tables.turning];
    return (foe, x, z, seconds) => {
      const most = turnOf(foe.spec) * seconds;
      const around = bearingAround(foe, x, z) + toZero(off(foe, x, z), most);
      const facing = offFacing(foe, x, z);
      return { around: Math.max(-Math.PI, Math.min(Math.PI, around)), facing: facing + toZero(facing, most) };
    };
  }

  /** A blow by the rules (`blowLife`). */
  blows({ focus, spec, rules }: Seen): (limb: string, segment: string, closing: number) => number {
    return (limb, segment, closing) => focus ? blowLife(rules, spec, limb, focus.spec, closing, segment) : 0;
  }

  /** The foe carried on its velocity for `seconds` s and stopped there. */
  later(foe: BodySense, seconds: number): BodySense {
    const v = foe.velocity;
    if (!(seconds > 0) || (v.x === 0 && v.z === 0)) return foe;
    const c = foe.centre;
    const centre = { x: c.x + v.x * seconds, y: c.y, z: c.z + v.z * seconds };
    return Object.create(foe, { centre: { value: centre }, velocity: { value: { x: 0, y: 0, z: 0 } } }) as BodySense;
  }

  /** What bouts measured of a focus not down by its own body's rule fighting this one (`pairPressure`); null where it reads neither. */
  private measuredAgainst(seen: Seen): PairPressure | null {
    const focus = seen.focus;
    const pressure = this.tables.pressure;
    return pressure && focus && !focus.down ? pairPressure(pressure)(focus.spec)(seen.spec) : null;
  }

  /**
   * **What makes the pressure `focus` puts on the body by its strikes' rate** (`PressureFields`):
   * those of its limbs, guessed at the focus's posture (`sensedPosture`), the body struck as standing.
   */
  private ratePressure(seen: Seen, focus: BodySense): PressureFields {
    const spec = seen.spec;
    const fields = pressureBy(seen, {
      phase: ownPhase(seen),
      striker: focus.spec,
      struck: spec,
      placing: placingAt(sensedPosture(focus)),
      guesses: this.guesses,
    });
    return { ...fields, carriages: turned(seenCarriages(spec, seen.sight.view, focus)) };
  }

  /**
   * **The own life `blow` is expected to take** (`Coming`): what its guess (`Guesses.blow`) takes at the
   * striker's range, the two bodies' velocities (`startVelocity`) and this body's phase, to its reach (a blow
   * predicted to reach the head is in reach).
   */
  private coming(seen: Seen, blow: NonNullable<Seen["blow"]>): Coming {
    const { spec, sight } = seen;
    const centre = sight.view.legs.centre;
    const foe = blow.foe;
    const range = hypot(foe.centre.x - centre.x, foe.centre.z - centre.z);
    const phase = ownPhase(seen);
    const own = sight.view.legs.velocity;
    const velocity = startVelocity(
      { x: foe.centre.x - centre.x, z: foe.centre.z - centre.z },
      { x: own.x - foe.velocity.x, z: own.z - foe.velocity.z },
    );
    const reading = this.guesses.blow(seen, blow, range);
    const carriages = turned(seenCarriages(spec, sight.view, foe));
    const asked = { range: Math.min(range, reading.reach(phase)), phase, velocity, carriages };
    return { life: Math.max(0, reading.expect(asked, spec)?.dealt ?? 0), source: reading.source(spec) };
  }

  /**
   * **What a second costs the body down in `posture`**, own life, against a foe of `foe` as it is
   * (`sensedPosture`; standing with no focus), as the foe's pressure reads it: the blows of the foe
   * over it (`PressureFields.peak`: its limbs' strikes guessed over a body lying, in the phase down; a foe
   * lying deals none, `placingAt`). What a second on its feet brings is priced by the Options that
   * begin there, as the search reaches them.
   */
  private downCostOf(seen: Seen, foe: BodySpec, posture: Position): DownCost {
    const pair = this.measuredAgainst(seen);
    if (pair?.model.down) {
      const exposure = pair.model.down[posture] ?? pair.model.down.any;
      if (exposure) return { rate: exposure.rate, source: pair.source };
    }
    const foeAt = seen.focus ? sensedPosture(seen.focus) : "standing";
    const over = pressureBy(seen, {
      phase: "down",
      striker: foe,
      struck: seen.spec,
      placing: placingAt(foeAt) && "over",
      guesses: this.guesses,
    });
    return { rate: over.peak, source: over.source };
  }
}
