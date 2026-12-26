import type { PartLookup } from "../parts/lookup.ts";
import type { KeysOf, Part, PartConfig, Requirement } from "../parts/parts.ts";
import { SUPPORT_REFERENCE } from "./support-reference.ts";

export const MOTOR_BALANCE = "motor-balance";
export const MOTOR_SUPPORT = "motor-support";
const MOTOR_PATHS = "motor-paths";
declare module "../parts/parts.ts" {
  interface Requirements {
    readonly [MOTOR_BALANCE]: true;
    readonly [MOTOR_SUPPORT]: true;
    readonly [MOTOR_PATHS]: true
  }
}
import type { MotorBody, MotorControl, MotorGoal, MotorOptions } from "./motor.ts";
import type { BodySpec } from "../core/bodies/spec/body.ts";
import type { Experiment } from "./body.ts";
import type { WalkEnvelope } from "./balance/walk-envelope.ts";

/**
 * **What makes a motor control** for a body (`MotorBody`) from its options (`MotorOptions`). It
 * says the goals its motors carry out before one is made.
 */
export interface MotorMaker {
  /** The goals a motor it makes carries out (`MotorControl.carries`). */
  readonly carries: readonly MotorGoal[];
  readonly reference?: import("./support-reference.ts").SupportReference;
  make(body: MotorBody, options: MotorOptions): MotorControl;
  /** The calibration this implementation supplies for the body and research settings. */
  envelope(spec: BodySpec, experiment: Experiment): WalkEnvelope | null;
  /** Whether the body's steps are told what lies about its feet (`Body.footfalls`). */
  footfalls(spec: BodySpec, experiment: Experiment): boolean;
}

/** The goal a motor carries to meet each requirement skills make of a motor. */
const REQUIRED_GOAL: Readonly<Partial<Record<Requirement, MotorGoal>>> = Object.freeze({
  [MOTOR_BALANCE]: "balance",
  [MOTOR_SUPPORT]: "support",
  [MOTOR_PATHS]: "paths",
});

/** Whether `motor`'s motors carry the goal `requirement` names. A requirement that names no goal is not met. */
function meets(motor: MotorMaker, requirement: Requirement): boolean {
  const goal = REQUIRED_GOAL[requirement];
  return goal !== undefined && motor.carries.includes(goal);
}

/** Admit the capabilities consumed by configured skills before constructing a motor. */
export function motorRequirementRefusal(motor: MotorMaker, spec: BodySpec, requirements: readonly Requirement[]): string | null {
  for (const requirement of requirements) {
    if (requirement === SUPPORT_REFERENCE) {
      if (!motor.reference) return "the selected skills require a motor support reference";
      const refusal = motor.reference.fits(spec);
      if (refusal) return refusal;
    } else if (!meets(motor, requirement)) return `the selected skills require ${requirement}`;
  }
  return null;
}

/**
 * **A kind of motor control**: a part of role `motor` that owns its config's type, keys, defaults,
 * faults and fit, and gives what makes the motor control of a config (`MotorMaker`) for each
 * holder that drives the body. A kind that needs other goals brings their
 * vocabulary with it.
 */
export interface MotorPart<C extends PartConfig = PartConfig> extends Part<C> {
  readonly role: "motor";
  readonly keys: KeysOf<C>;
  /** What makes a motor control of `config`, the parts it names (its balance) as `parts` finds them. */
  make(config: C, parts: PartLookup): MotorMaker;
}

/** **A motor's config**, by registered kind. */
export interface MotorConfigs {}

declare module "../parts/lookup.ts" {
  interface RoleParts {
    readonly motor: MotorPart;
  }
  interface RoleConfigs {
    readonly motor: MotorConfigs;
  }
}
