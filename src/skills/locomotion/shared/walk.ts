import type { Body } from "../../../control/body.ts";
import { feetOf, standingFooting } from "../../../control/support.ts";
import type { StepTuning } from "../../../control/balance/tuning.ts";
import type { GaitStop } from "../../framework/locomotion-part.ts";
import { locomotion, type CarriageName } from "./locomotion.ts";

/**
 * What a walk on balance is given: how far a step of a turn on the spot turns, rad
 * (`WalkOptions.turnStep`; none, it does not turn standing); the carriage it holds, by name
 * (`CARRIAGES`; the square balance where none); what a stop sets its feet about
 * (`WalkOptions.stands`); and how it stops (`Locomotion.stops`; the balance's unmeasured stop
 * where none).
 */
interface WalkSettings {
  readonly turnStep?: number;
  readonly carriage?: CarriageName;
  readonly stands?: "feet";
  readonly stops?: readonly GaitStop[];
}

/**
 * **The walk on balance** (`locomotion`) of `body`, by the balance's own steps or by `steps`:
 * what the balance walk's variations and the gaits built on it walk by.
 */
export const balanceWalk = (body: Body, settings: WalkSettings, steps?: StepTuning) => locomotion(
  feetOf(body.built.spec),
  body.envelope,
  {
    turnStep: settings.turnStep,
    carriage: settings.carriage,
    stands: settings.stands,
    builtFooting: standingFooting(body.built),
    ...(steps ? { gait: () => steps } : {}),
    ...(settings.stops ? { stops: settings.stops } : {}),
  },
);
