import type { KeysOf, Part, PartConfig } from "../parts/parts.ts";
import type { ReadBody } from "../core/bodies/read-body.ts";
import type { AssistReading } from "../core/bodies/assist.ts";
import type { BalanceControl } from "./balance/balance.ts";
import type { BalanceTuning } from "./balance/tuning.ts";
import type { BodySpec } from "../core/bodies/spec/body.ts";
import type { Experiment } from "./body.ts";
import type { WalkEnvelope } from "./balance/walk-envelope.ts";

/**
 * **What makes a balance**: from the body, an experiment's balance tuning and its assist, the
 * control that reads the body's support and carries out balance goal (`BalanceControl`), as
 * `balanceControl` is.
 */
export type BalanceMaker = (built: ReadBody, tuning: BalanceTuning | undefined, assist: AssistReading | null) => BalanceControl;

/**
 * **A kind of balance**: a part of role `balance` that owns its config's type, keys, defaults,
 * faults and fit, and gives what makes the balance of a config (`BalanceMaker`): the one a motor
 * that carries balance holds (`motorControl`).
 */
export interface BalancePart<C extends PartConfig = PartConfig> extends Part<C> {
  readonly role: "balance";
  readonly reference?: import("./support-reference.ts").SupportReference;
  readonly keys: KeysOf<C>;
  /** What makes a balance of `config`. */
  make(config: C): BalanceMaker;
  /** The calibration belonging to this balance, or null when these settings have no reading. */
  envelope(spec: BodySpec, config: C, experiment: Experiment): WalkEnvelope | null;
  /** Whether its steps keep off what lies about the feet, and so are told what does (`Body.footfalls`). */
  footfalls(spec: BodySpec, config: C, experiment: Experiment): boolean;
}

/** **A balance's config**, by registered kind. */
export interface BalanceConfigs {}

declare module "../parts/lookup.ts" {
  interface RoleParts {
    readonly balance: BalancePart;
  }
  interface RoleConfigs {
    readonly balance: BalanceConfigs;
  }
}
