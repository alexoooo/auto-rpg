import type { Body } from "../../../control/body.ts";
import { standingFooting } from "../../../control/support.ts";
import type { GaitTuning } from "../../../control/stance/stance-tuning.ts";
import type { GaitStop } from "../../framework/locomotion-part.ts";
import { stanceFeetOf, stanceSegmentsOf } from "./stance-feet.ts";
import { locomotion, type Carriage } from "./locomotion.ts";

/**
 * What a walk in the stance is given: how far a step of a turn on the spot turns, rad
 * (`WalkOptions.turnStep`; none, it does not turn standing); the carriage it holds (`Carriage`;
 * the square stance where none); and how it stops (`Locomotion.stops`; the stance's unmeasured stop
 * where none).
 */
interface StanceWalkSettings {
  readonly turnStep?: number;
  readonly carriage?: Carriage;
  readonly stops?: readonly GaitStop[];
}

/**
 * **The walk in the stance** (`locomotion`) of `body`, by the stance's own steps or by `steps`:
 * what the stance walk's variations and the gaits built on it walk by.
 */
export const stanceWalk = (body: Body, settings: StanceWalkSettings, steps?: GaitTuning) => locomotion(
  stanceFeetOf(body.built.spec),
  body.envelope,
  {
    turnStep: settings.turnStep,
    carriage: settings.carriage,
    segments: stanceSegmentsOf(body.built.spec),
    builtFooting: standingFooting(body.built),
    ...(steps ? { gait: () => steps } : {}),
    ...(settings.stops ? { stops: settings.stops } : {}),
  },
);
