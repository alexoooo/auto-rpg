import type { ForceVelocitySpec } from "../spec/body.ts";
import { derive, si, sourced, type Quantity } from "../../quantity.ts";
import type { HumanFigure } from "./figure.ts";
import type { Sex } from "./tables/de-leva-1996.ts";
import {
  ANDERSON_C4_SHARE, ANDERSON_C5_SHARE, andersonPoints, freyLawColumn, THELEN_CURVATURE, THELEN_ECCENTRIC_CEILING,
  THELEN_ECCENTRIC_SLOPE_RATIO, type AndersonDirection, type FreyLawDirection,
} from "./tables/force-velocity.ts";
import type { Exertion } from "./tables/joint-torques.ts";

/**
 * **How a model's joint torque falls with speed**: each exertion's Hill curve, shortening, and
 * its rise when stretched (`src/core/bodies/muscle/force-velocity.ts` has the forms).
 *
 * Hill's curve f = (1 - w/w0) / (1 + w/(k w0)) is linear in w0 and 1/k at any one point (w, f):
 *
 *     (1 - f) w0 - f w (1/k) = w
 *
 * - **The knee, both ways, and the ankle's dorsiflexion:** Anderson 2007 prints two points on
 *   each curve for each sex, so the two equations give w0 and k.
 * - **The hip, both ways, and the ankle's plantar flexion:** Anderson's two points on the hip's
 *   curves lie all but on a line (C5 is 2.02 to 2.04 times C4, where a line's is 2), so the curve
 *   through them is near straight (k about 13 to 23) and its end, w0, is that line's run past the
 *   speeds measured. Plantar flexion's C5 is 3.6 times its C4, past the 3 of a curve that bends
 *   without limit, so no Hill curve passes through both. A muscle's curve bends: Thelen's curvature
 *   is taken, as for the elbow, and w0 is fitted by least squares on the linear form to the two
 *   points.
 * - **The elbow, both ways:** Frey-Law 2012 prints five speeds for each sex. They fix the curve's
 *   bend near rest but hardly its end: fitted freely, curvatures from 0.05 to 0.8 fit about as
 *   well, with w0 from 80 down to 11 rad/s. Thelen's curvature is taken, and w0 is fitted by least
 *   squares on the linear form, w0 = sum((1 - f)(w + f w / k)) / sum((1 - f)^2).
 * - **Everything else** has no curve read. It takes a measured exertion's, named in `BORROWED`, a
 *   stated assumption.
 * - **Lengthening** is Thelen's everywhere: a ceiling of 1.4 isometric, and a slope at rest twice
 *   the shortening one. It is the stimulated muscle's ceiling; a voluntary one is 1.0-1.3, and
 *   fighters take 1.4.
 *
 * The figure's column is its sex's. Speed is not scaled to size: a geometrically similar body turns
 * its joints at the same rate. What a leg's joints are set to turn at in use over the curve read
 * (`IN_USE`), and every other joint's (`UPPER_SPEED_IN_USE`), multiplies the unloaded speed, and so
 * does the figure's speed, where it has one.
 */
export function jointSpeed(figure: HumanFigure, exertion: Exertion): ForceVelocitySpec {
  const { sex } = figure;
  const measured = measuredFor(exertion);
  const own = shortening(measured, sex);
  const borrowed = (q: Quantity<number>) => measured === exertion ? q
    : derive(q.unit, `${measured}'s, taken for ${exertion}: a stated assumption (BORROWED, src/core/bodies/human/speed.ts)`, [q], (v) => v);
  const curvature = borrowed(own.curvature);
  const read = borrowed(own.unloadedSpeed);
  const inUse = IN_USE[exertion];
  const unloaded = inUse
    ? derive(
      "rad/s",
      "the leg's unloaded speed times its in use over the curve read, and one plus its haste over a human's",
      [read, inUse, si(figure.haste)],
      (w, f, h) => w * f * (1 + h),
    )
    : derive(
      "rad/s",
      "the arm's, trunk's or neck's unloaded speed times its in use over the curve read",
      [read, UPPER_SPEED_IN_USE],
      (w, f) => w * f,
    );
  const unloadedSpeed = figure.speed
    ? derive("rad/s", "the unloaded speed times the figure's speed", [unloaded, figure.speed], (w, s) => w * s) : unloaded;
  return {
    unloadedSpeed, curvature,
    eccentricCeiling: THELEN_ECCENTRIC_CEILING, eccentricSlopeRatio: THELEN_ECCENTRIC_SLOPE_RATIO,
  };
}

/**
 * How much faster a leg's joints turn in use than the curves read: set so the run reaches 3 to
 * 4 m/s, the value it is fastest and surest at.
 */
const LEG_SPEED_IN_USE = sourced(1.98, "1", "run-body", "a leg joint's unloaded speed in use over the curve read");
/**
 * How much faster the arm's, the trunk's and the neck's joints turn in use than the curves read:
 * 2.5 times the curve's unloaded speed, set so a straight punch reaches the Strike bar. The
 * curves read stop at 5.2 rad/s (Frey-Law's fastest), where a person's straight punch opens the
 * elbow at 22 to 41.
 */
const UPPER_SPEED_IN_USE = sourced(2.5, "1", "punch-body", "an arm's, trunk's or neck's joint's unloaded speed in use over the curve read");
const IN_USE: Readonly<Partial<Record<Exertion, Quantity<number>>>> = Object.freeze(Object.fromEntries(([
  "hipFlexion", "hipExtension", "hipAbduction", "hipAdduction", "hipExternalRotation", "hipInternalRotation",
  "kneeExtension", "kneeFlexion", "ankleDorsiflexion", "anklePlantarflexion", "footInversion", "footEversion",
] as const).map((exertion) => [exertion, LEG_SPEED_IN_USE])));

type Measured = AndersonDirection | FreyLawDirection;

function measuredFor(exertion: Exertion): Measured {
  switch (exertion) {
    case "hipExtension": case "hipFlexion": case "kneeExtension": case "kneeFlexion": case "ankleDorsiflexion":
    case "anklePlantarflexion": case "elbowFlexion": case "elbowExtension":
      return exertion;
    default:
      return BORROWED[exertion];
  }
}

function shortening(direction: Measured, sex: Sex): Pick<ForceVelocitySpec, "unloadedSpeed" | "curvature"> {
  switch (direction) {
    case "kneeExtension": case "kneeFlexion": case "ankleDorsiflexion":
      return throughTwoPoints(direction, sex);
    case "hipExtension": case "hipFlexion": case "anklePlantarflexion":
      return atCurvatureThroughTwoPoints(direction, sex);
    case "elbowFlexion": case "elbowExtension":
      return fittedAtCurvature(direction, sex);
    default: {
      const never: never = direction;
      throw new Error(`no curve for ${String(never)}`);
    }
  }
}

/** Hill's curve through Anderson's two points, solving the linear form for w0 and 1/k. */
function throughTwoPoints(direction: AndersonDirection, sex: Sex): Pick<ForceVelocitySpec, "unloadedSpeed" | "curvature"> {
  const { threeQuarters, half } = andersonPoints(direction, sex);
  const inputs = [threeQuarters, si(ANDERSON_C4_SHARE), half, si(ANDERSON_C5_SHARE)] as const;
  return {
    unloadedSpeed: derive("rad/s", "Hill's curve through two points of it: the unloaded speed", inputs,
      (w1, f1, w2, f2) => {
        const det = (1 - f1) * (-f2 * w2) - (1 - f2) * (-f1 * w1);
        return (w1 * (-f2 * w2) - w2 * (-f1 * w1)) / det;
      }),
    curvature: derive("1", "Hill's curve through two points of it: the curvature", inputs,
      (w1, f1, w2, f2) => {
        const det = (1 - f1) * (-f2 * w2) - (1 - f2) * (-f1 * w1);
        return det / ((1 - f1) * w2 - (1 - f2) * w1);
      }),
  };
}

/** Hill's curve of Thelen's curvature, its unloaded speed fitted to Anderson's two points by least squares. */
function atCurvatureThroughTwoPoints(direction: AndersonDirection, sex: Sex): Pick<ForceVelocitySpec, "unloadedSpeed" | "curvature"> {
  const { threeQuarters, half } = andersonPoints(direction, sex);
  const inputs = [THELEN_CURVATURE, threeQuarters, si(ANDERSON_C4_SHARE), half, si(ANDERSON_C5_SHARE)] as const;
  return {
    unloadedSpeed: derive("rad/s", "Hill's curve of a given curvature: its unloaded speed, fitted by least squares on "
      + "the linear form to points of it, each a speed and its share of isometric", inputs,
    (k, w1, f1, w2, f2) => ((1 - f1) * (w1 + f1 * w1 / k) + (1 - f2) * (w2 + f2 * w2 / k)) / ((1 - f1) * (1 - f1) + (1 - f2) * (1 - f2))),
    curvature: THELEN_CURVATURE,
  };
}

/** Hill's curve of Thelen's curvature, its unloaded speed fitted to Frey-Law's column by least squares. */
function fittedAtCurvature(direction: FreyLawDirection, sex: Sex): Pick<ForceVelocitySpec, "unloadedSpeed" | "curvature"> {
  const column = freyLawColumn(direction, sex);
  const inputs = [THELEN_CURVATURE, ...column.flatMap(({ speed, torque }) => [si(speed), torque])];
  return {
    unloadedSpeed: derive("rad/s", "Hill's curve of a given curvature: its unloaded speed, fitted by least squares on "
      + "the linear form to a column of torques at speeds, the first isometric", inputs,
    (k: number, ...pairs: number[]) => {
      const isometric = pairs[1];
      let num = 0;
      let den = 0;
      for (let i = 2; i < pairs.length; i += 2) {
        const w = pairs[i];
        const f = pairs[i + 1] / isometric;
        num += (1 - f) * (w + f * w / k);
        den += (1 - f) * (1 - f);
      }
      return num / den;
    }),
    curvature: THELEN_CURVATURE,
  };
}

/**
 * Which measured exertion's curve each unmeasured one takes (a stated assumption): the rest of
 * the arm the elbow flexors', whose fibre length over moment arm is like theirs (Holzbaur 2005);
 * the hip's other freedoms, the trunk and the neck the hip flexors'; the foot's the dorsiflexors'.
 */
const BORROWED: Readonly<Record<Exclude<Exertion, Measured>, Measured>> = Object.freeze({
  shoulderFlexion: "elbowFlexion", shoulderExtension: "elbowFlexion", shoulderAbduction: "elbowFlexion",
  shoulderAdduction: "elbowFlexion", shoulderExternalRotation: "elbowFlexion", shoulderInternalRotation: "elbowFlexion",
  forearmSupination: "elbowFlexion", forearmPronation: "elbowFlexion",
  wristFlexion: "elbowFlexion", wristExtension: "elbowFlexion", wristUlnarDeviation: "elbowFlexion",
  wristRadialDeviation: "elbowFlexion",
  hipAbduction: "hipFlexion", hipAdduction: "hipFlexion", hipExternalRotation: "hipFlexion", hipInternalRotation: "hipFlexion",
  footInversion: "ankleDorsiflexion", footEversion: "ankleDorsiflexion",
  trunkFlexion: "hipFlexion", trunkExtension: "hipFlexion", trunkLateralFlexionRight: "hipFlexion",
  trunkLateralFlexionLeft: "hipFlexion", trunkRotationRight: "hipFlexion", trunkRotationLeft: "hipFlexion",
  neckFlexion: "hipFlexion", neckExtension: "hipFlexion", neckLateralFlexion: "hipFlexion", neckRotation: "hipFlexion",
});
