import { BALANCE_PART } from "../../skills/locomotion/balance/index.ts";
import { wholeBodyMotor, wholeBodyMotorPart } from "../../control/whole-body-motor.ts";

export const WHOLE_BODY_MOTOR = wholeBodyMotorPart(BALANCE_PART.defaults);

/** Stock standing probes select the same calibrated balance as game composition. */
export const stockMotor = () => wholeBodyMotor(BALANCE_PART, BALANCE_PART.defaults);
