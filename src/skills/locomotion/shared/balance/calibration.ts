import records from "../../../../../assets/skills/locomotion/balance/calibration.json" with { type: "json" };
import { deepFreeze } from "../../../../core/state.ts";
import type { BalanceTuning } from "../../../../control/balance/tuning.ts";

const calibrations: Readonly<Record<string, { readonly settings: BalanceTuning }>> = deepFreeze(records);

/** The stock motor calibration also identifies recovery records measured with that motor. */
export const balanceCalibration = (body: string): BalanceTuning | undefined => calibrations[body]?.settings;
