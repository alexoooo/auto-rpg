import type { Body } from "../../../control/body.ts";
import { standingFooting } from "../../../control/support.ts";
import type { GaitTuning } from "../../../control/stance/stance-tuning.ts";
import type { GaitStop } from "../../framework/locomotion-part.ts";
import { stanceFeetOf, stanceSegmentsOf } from "./stance-feet.ts";
import { carriageOn, locomotion, type Carriage, type TurnStartup } from "./locomotion.ts";
import { armSwing, type ArmSwing } from "./arm-swing.ts";
import { ARMS_HANGING } from "../../framework/guard.ts";
import type { Pose } from "../../../core/bodies/spec/pose.ts";

/**
 * What a walk in the stance is given: a heading-speed ceiling, rad/s, and one while setting off
 * (`TurnStartup`); the carriage it holds (`Carriage`, on its body's legs; the square stance where none); and how it
 * stops (`Locomotion.stops`; the stance's unmeasured stop where none); and how far its arms swing,
 * hanging, while its steps are a person's (`armSwing`'s gain; none, they stay in the guard).
 */
export interface StanceWalkSettings {
  readonly turnLimit?: number;
  readonly turnStartup?: TurnStartup;
  readonly turnStep?: number;
  readonly carriage?: Carriage;
  readonly stops?: readonly GaitStop[];
  readonly arms?: number;
}

/**
 * **The walk in the stance** (`locomotion`) of `body`, by the stance's own steps or by `steps`:
 * what the stance walk's variations and the gaits built on it walk by.
 */
export const stanceWalk = (body: Body, settings: StanceWalkSettings, steps?: GaitTuning) => locomotion(
  stanceFeetOf(body.built.spec),
  body.envelope,
  {
    turnLimit: settings.turnLimit,
    turnStartup: settings.turnStartup,
    turnStep: settings.turnStep,
    carriage: settings.carriage && carriageOn(settings.carriage, body.built.spec),
    segments: stanceSegmentsOf(body.built.spec),
    builtFooting: standingFooting(body.built),
    ...(steps ? { gait: () => steps } : {}),
    ...(settings.stops ? { stops: settings.stops } : {}),
    ...(settings.arms === undefined ? {} : { arms: hanging(armSwing(body.built.spec, settings.arms)) }),
  },
);

/**
 * The arms hanging as they swing at a walk (`ARMS_HANGING`), each upper arm held out of the trunk's
 * way at -0.3 rad of abduction from the reference pose. At the hanging's -0.5, and at -0.4, the
 * man's trunk stopped the upper arm short (at -0.30 to -0.44), and the hip swinging past pressed the
 * forearm straight, its elbow at its stop beyond the bend asked. At -0.3 the elbow holds that bend
 * within 6 degrees.
 */
const SWINGING: Pose = Object.freeze({ ...ARMS_HANGING, "shoulder.left abduction": -0.3, "shoulder.right abduction": -0.3 });

/**
 * `swing` with the rest of each arm hanging (`SWINGING`), as a person's arms swing at a walk, not
 * held up in the guard.
 */
const hanging = (swing: ArmSwing): ArmSwing => (view, heading, swinging) => ({ ...SWINGING, ...swing(view, heading, swinging) });
