/**
 * The stance's tuned constants, and the settings an experiment may pass in their place
 * (`StanceTuning`). Each is set for a stance that holds and walks under the shove and walk
 * batteries (`research/skills/locomotion/stance/stance-sweep.mjs`).
 */

/**
 * The time constants, s, all critically damped: the centre of mass's pull across the ground and in
 * height, the pelvis's turn, and a swinging foot's pull onto its path. The swinging foot's is short:
 * the solve gives the foot the acceleration it asks, and a longer constant lags the path where it
 * rises late under a leg stepping back, so the toes meet the ground short of the landing and drag.
 */
const STANCE_SECONDS = { across: 0.3, height: 0.15, turn: 0.15, swing: 0.04 } as const;

/** What an experiment may set in place of the stance's constants. */
export interface StanceTuning {
  readonly seconds?: { readonly across: number; readonly height: number; readonly turn: number; readonly swing: number };
  /** `STANCE_TRACK`. */
  readonly track?: number;
  /** `SOLE_MARGIN`. */
  readonly soleMargin?: number;
  /** The least knee bend the height is held for, rad (`STANCE_KNEE_BEND`). */
  readonly kneeBend?: number;
  /** The ankle's dorsiflexion left unused, rad; null holds the goal's height however far the ankles bend. */
  readonly ankleSpare?: number | null;
  /** `SUPPORT_INSET`. */
  readonly supportInset?: number;
  /** How a stance on both feet steps to catch a push (`STANCE_RECOVERY`); null never steps unasked. */
  readonly recovery?: RecoveryTuning | null;
  /** How a stance walks (`STANCE_GAIT`). */
  readonly gait?: GaitTuning;
  /**
   * Whether a walk carries the centre of mass at its goal's height raised out of a carriage's
   * lowering (`StanceGoal.lowered`: the body's height in its reference pose), less what its steps need
   * (`heightLimits`), and not at a carriage's standing pose under it: a few centimetres under,
   * the knees are bent half a radian over a foot under the hip. None, it does not.
   */
  readonly upright?: boolean;
}

/** The settings of a walk's steps. */
export interface GaitTuning {
  /** Each step's swing time, s, and its lift, m. */
  readonly seconds: number;
  readonly lift: number;
  /** The soles' middles' distance apart across the heading in a steady walk, m. */
  readonly width: number;
  /** The longest step, from the bearing sole's middle, as a fraction of the leg (thigh and shank). */
  readonly longest: number;
  /**
   * Whether its steps vault over the bearing leg as a person's: each step's reach is read with the
   * hips fallen to where the legs reach the soles straight (`reachedHeight`), as the plan lets them
   * fall as the foot lands, not at the walk's height; a step is then bounded by the hip's range and
   * `longest`. None, the hips are read at the walk's height, and a step lengthens only by crouching.
   */
  readonly vaults?: boolean;
  /**
   * How long a walk's steps are at its pace, as a person's: the leg's length times this times the
   * root of the pace's Froude number (the pace over the root of the leg times gravity), a person's
   * about 1.2 (0.43 m at 0.5 m/s and 0.67 m at 1.2 for a leg of 0.88 m), its steps timed to it
   * (`stepTimes`). None, a step swings in `seconds` at every pace, a slow walk's steps short.
   */
  readonly stepLength?: number;
  /**
   * The longest a step lengthened by `stepLength` swings, s (`stepTimes`): a person walking slowly
   * stands longer on both feet, the swing near 0.4 to 0.5 s at every walking pace, and the rest of a
   * step's time is spent on both. None, the leg's
   * own swing as a pendulum, half its period (0.78 s for a leg of 0.9 m), over which the body, falling
   * ahead on one leg, gains on a slow pace.
   */
  readonly swingMost?: number;
  /**
   * How long, s, the walk asked must have held, and longer, within `steadyWithin` m/s of where it was, with the
   * body going within `steadyWithin` of it, before its steps lengthen by `stepLength` (`steadyGait`):
   * a person steps short and quick while they adjust, and takes a full stride once the walk is
   * steady. 0, from the first tick it is; none, the steps lengthen at once.
   */
  readonly steadyAfter?: number;
  readonly steadyWithin?: number;
  /**
   * The share of the leg's reach (`withinReach`) a walk's steady steps take (`stepsWithin`: the
   * pace the legs can walk at, `fastestPace`, and the height they walk at, `walkHeight`), the rest
   * left for the corrections a step makes when the body misses its plan: each step lands within
   * the whole reach (`walkStep`, `transferStep`). A steady walk at the whole reach lands short as
   * soon as the body lags its plan, the leg being no longer than it is, and the capture point runs
   * past the plan by exp(w T) a step; a step held to the reserve itself, past it, cuts the pace,
   * and the step that catches the body then has no double support. 1 walks at the whole reach.
   */
  readonly reserve: number;
  /**
   * The share of the swing hip's peak torque a step's swing is planned on (`swingSeconds`): a swing
   * the gait's `seconds` would ask more of takes longer. Under 1 for the leg's weight, the knee's
   * bend the plan's straight leg has not, and the strength the hip loses at speed.
   */
  readonly effort: number;
  /**
   * How far the swinging sole keeps from the bearing sole beyond the two soles' half-extents, m:
   * the swing's path bows round that box (`swingBowToRef`), and a recovery's landing is kept off it
   * (`clearOfBearer`).
   */
  readonly clearance: number;
  /** How fast the walk's pace goes toward the one asked, m/s^2: a body does not reach a walk in one step. */
  readonly accel: number;
  /**
   * The most the walk lowers the hips below the goal's height for its steps, m: a longer step lands
   * further from a lower hip (`walkHeight`).
   */
  readonly crouch: number;
  /**
   * How long before a step lands, or a double support hands over, s, the pivot the plan falls
   * about is last chosen to bring the capture point to the step's target (`planAcross`); within
   * it the pivot is held where it was chosen. Chosen for the time the step has left, the pivot's
   * response to the capture point's error grows without bound as the step ends, 1 / (exp(w t) - 1)
   * of it, and flips between the sole's ends; chosen for a longer time than is left instead, it
   * aims past the landing and lands the capture point short, and a stance catching itself steps
   * on (`walkStep` under way reads the pivot as it is held).
   */
  readonly horizon: number;
  /**
   * A double support before each steady step's lift, s (`transferStep`): both soles bear while the
   * weight goes from the trailing foot to the leading one. 0, and a step lifts the tick the last
   * one lands.
   */
  readonly transfer: number;
  /**
   * The pre-swing, in a walk with a double support: through it the foot about to lift, while the
   * body goes its toes' way, rolls onto its front edge and its knee flexes toward `knee`, rad from
   * straight, critically damped at `seconds`, the ankle going where the leg takes it.
   */
  readonly preswing: { readonly knee: number; readonly seconds: number };
  /**
   * Whether a walk starts with the foot whose first landing is the further the walk's way from
   * where it stands (`startingSide`); false or none, with the one on the side the walk goes.
   */
  readonly startsToward?: boolean;
  /**
   * Whether a walk from a stand falls the way it goes before its first lift (`SwingGoal.handover`),
   * its first step planned at the pace the walk will have as it lands; false or none, it shifts
   * onto the bearing sole, and the first step is planned at the walk's pace as it sets off.
   */
  readonly fallsToStart?: boolean;
}

/** The settings of a step taken to catch a push. */
export interface RecoveryTuning {
  /** How far the capture point is outside the region the stance holds (`SUPPORT_INSET`) that sets a step off, m. */
  readonly margin: number;
  /** The swing's time, s, and its lift, m. */
  readonly seconds: number;
  readonly lift: number;
  /** The swing's time, s, of a catch whose landing the leg cannot reach in `seconds`; none, every catch swings over `seconds`. */
  readonly fast?: number;
  /** How far past the capture point the foot lands, as a fraction of its distance from the bearing sole's middle. */
  readonly reach: number;
  /** The longest catch, from the bearing sole's middle, as a fraction of the leg; none, a walk's longest step (`GaitTuning.longest`). */
  readonly longest?: number;
  /**
   * How much of what the body's assist holds is counted before it steps, 0 to 1: its capture point
   * may be that share of the assist's reach (`assistReach`) outside what the soles hold, and the
   * assist holds the body there with no step. 0 steps as a body with no assist does.
   */
  readonly assisted: number;
}

/**
 * The least knee bend, rad from straight, the stance holds its height for, and the bend a knee past
 * straight is brought back to (`fixedSolve`). A straight knee is a singular leg: past it the leg's
 * Jacobian shortens the leg by extending the knee further, into its stop.
 */
const STANCE_KNEE_BEND = 0.2;

/**
 * The ankle dorsiflexion, rad, the stance's height leaves unused. With the feet flat and the pelvis
 * upright, a lower stance tips the shanks forward until the ankle's range (`humanoidSpec`) ends it;
 * asked lower, the stance sinks only as far as the ankles reach less this spare, where held to the
 * height asked it would press its ankles on their stops. A lower
 * stance needs the hip to hinge, which the stance does not do.
 */
const STANCE_ANKLE_SPARE = 0.01;

/**
 * A stance on both feet steps to catch a push (`recoveryStep`) once its capture point is `margin` m
 * outside the region its soles hold (`SUPPORT_INSET`), and `assisted` of what its assist holds
 * past that (`assistReach`), swinging the foot over `seconds` lifted `lift` m, and landing it
 * where the capture point will be (`reach` past it, none); a landing the leg cannot reach by then, over `fast`
 * s; no catch longer than `longest` of the leg, a lunge past a walk's longest step. The margin
 * keeps a place held at the edge of that region from setting steps off as the capture point
 * wanders over it.
 */
const STANCE_RECOVERY: RecoveryTuning = { margin: 0.01, seconds: 0.3, lift: 0.05, reach: 0, assisted: 1, fast: 0.2, longest: 1.2 };

/**
 * A walk's steps: each swings over `seconds`, or longer if its hip needs it within `effort` of its
 * strength, lifted `lift` m, the soles `width` m apart across the heading, none longer than `longest`
 * of the leg nor past the hip's range, the pace going toward the one asked at `accel` and no faster
 * than the legs can step.
 * A double support of `transfer` s precedes each steady step's lift, through which the trailing
 * foot rolls onto its toes and its knee flexes toward `preswing.knee`, the 35 degrees of a
 * person's knee at toe-off (Simoneau, "Kinesiology of Walking", in Neumann, "Kinesiology of the
 * Musculoskeletal System", 2nd ed., 2010, ch. 15): a leg that lifts still extending asks its hip
 * for more than its strength in a fast walk. The swing's path bows `clearance` clear of the bearing
 * sole, so a swinging foot does not meet the bearing foot at mid-swing and is not thrown up and short.
 */
export const STANCE_GAIT: GaitTuning = Object.freeze({
  seconds: 0.3,
  lift: 0.05,
  width: 0.2,
  longest: 0.8,
  reserve: 0.9,
  effort: 0.5,
  clearance: 0.03,
  accel: 2,
  crouch: 0.1,
  horizon: 0.1,
  transfer: 0.08,
  preswing: Object.freeze({ knee: 0.61, seconds: 0.04 }),
});

/** A complete stride has finite geometry, positive timing, and bounded strength and reach reserves. */
export function validGaitTuning(value: unknown): value is GaitTuning {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const gait = value as GaitTuning;
  const keys = ["seconds", "lift", "width", "longest", "reserve", "effort", "clearance", "accel", "crouch", "horizon", "transfer"] as const;
  const optional = [
    "preswing", "startsToward", "fallsToStart", "stepLength", "swingMost", "vaults", "steadyAfter", "steadyWithin",
  ] as const;
  if (Object.keys(gait).some(key => ![...keys, ...optional].some(known => known === key))) return false;
  if (!keys.every(key => Number.isFinite(gait[key]))) return false;
  return gait.seconds > 0 && gait.longest > 0 && gait.accel > 0 && gait.horizon > 0
    && gait.lift >= 0 && gait.width >= 0 && gait.clearance >= 0 && gait.crouch >= 0
    && gait.reserve > 0 && gait.reserve <= 1 && gait.effort > 0 && gait.effort <= 1
    && gait.transfer >= 0
    && (gait.preswing !== null && typeof gait.preswing === "object" && !Array.isArray(gait.preswing)
      && Object.keys(gait.preswing).every(key => key === "knee" || key === "seconds")
      && Number.isFinite(gait.preswing.knee) && gait.preswing.knee >= 0
      && Number.isFinite(gait.preswing.seconds) && gait.preswing.seconds > 0)
    && (gait.startsToward === undefined || typeof gait.startsToward === "boolean")
    && (gait.fallsToStart === undefined || typeof gait.fallsToStart === "boolean")
    && (gait.stepLength === undefined || Number.isFinite(gait.stepLength) && gait.stepLength > 0)
    && (gait.swingMost === undefined || Number.isFinite(gait.swingMost) && gait.swingMost > 0)
    && (gait.vaults === undefined || typeof gait.vaults === "boolean")
    && (gait.steadyAfter === undefined) === (gait.steadyWithin === undefined)
    && (gait.steadyAfter === undefined
      || Number.isFinite(gait.steadyAfter) && gait.steadyAfter >= 0 && Number.isFinite(gait.steadyWithin) && gait.steadyWithin! > 0);
}

/**
 * The time constant, s, critically damped, at which the centre of mass's errors from its plan are
 * taken up, and a bearing foot's motion damped out.
 */
const STANCE_TRACK = 0.2;

/**
 * The fraction of a bearing sole's half-length and half-width its centre of pressure is kept from the
 * sole's edges by (`shareGroundWrench`). A centre of pressure on the edge leaves the sole nothing to
 * turn on but the edge, and the feet slide.
 */
export const SOLE_MARGIN = 0.1;

/**
 * The damping of the leg's least-squares Jacobian solve (`fixedSolve`): a numeric setting, not
 * anatomy. A straight knee is a singular leg -- no motion of its freedoms lengthens it -- and
 * without damping a root asked to rise over a straight knee asks the leg for unbounded accelerations.
 */
export const LEG_DAMPING = 0.02;

/**
 * The fraction a sole's edges are drawn in by to give the region a capture point is kept in: for
 * the stance, each edge toward the ankle, what the ankle holds that way bounding the region
 * further (`holdOf`, `FootState.hold`); for a reader of bare soles (`withinSupport`'s default: the
 * rising, a kick's bearing foot, the recovery's readiness), the outline of their corners (their
 * convex hull, across the ground) toward its middle. A centre of pressure at the sole's edge only
 * holds the capture point there, the sole about to roll; drawn in, the ankle has the rest to
 * bring it back.
 */
export const SUPPORT_INSET = 0.5;

/** The stance's settings as it reads them: each one `StanceTuning`'s, or the constant it stands in for. */
export interface ResolvedStance {
  readonly seconds: NonNullable<StanceTuning["seconds"]>;
  readonly bend: number;
  /** Null where the tuning turns the limit, or the step, off. */
  readonly spare: number | null;
  readonly recovery: RecoveryTuning | null;
  readonly gait: GaitTuning;
  readonly track: number;
  readonly soleMargin: number;
  readonly upright: boolean;
}

export function resolveStance(tuning: StanceTuning): ResolvedStance {
  return {
    seconds: tuning.seconds ?? STANCE_SECONDS,
    bend: tuning.kneeBend ?? STANCE_KNEE_BEND,
    spare: tuning.ankleSpare === undefined ? STANCE_ANKLE_SPARE : tuning.ankleSpare,
    recovery: tuning.recovery === undefined ? STANCE_RECOVERY : tuning.recovery,
    gait: tuning.gait ?? STANCE_GAIT,
    track: tuning.track ?? STANCE_TRACK,
    soleMargin: tuning.soleMargin ?? SOLE_MARGIN,
    upright: tuning.upright ?? false,
  };
}
