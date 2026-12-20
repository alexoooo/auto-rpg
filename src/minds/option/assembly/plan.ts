import type { BodySpec } from "../../../core/bodies/spec/body.ts";
import type { ConfigFor, PartLookup } from "../../../parts/lookup.ts";
import { filledOf } from "../../../skills/assembly/filled.ts";
import { guardConfigs } from "../../../skills/assembly/guards.ts";
import type { Predictors } from "../contract/predictors.ts";
import type { ResolvedConfig } from "./config.ts";
import { skillsOf, type OptionSkills } from "./skills.ts";

/**
 * **What an Option Mind of one config is built from on one body** (`optionMindPlan`): everything
 * its config, the body's spec and the parts settle between them, before any body is taken. Its
 * build adds what only a host gives: the body, the clock, the rules and the orders (`buildOptionMind`).
 */
export interface OptionMindPlan {
  /** The config, with its defaults (`resolveConfig`). */
  readonly config: ResolvedConfig;
  /** The motor under its skills: the one an experiment passes in, else the one the body fits (`filledOf`). */
  readonly motor: ConfigFor<"motor">;
  /** The legs under its skills, found as the motor is. */
  readonly legs: ConfigFor<"locomotion">;
  /** The guards its body holds (`guardConfigs`). */
  readonly guards: readonly ConfigFor<"guard">[];
  /** What its Options name of the body's skills (`skillsOf`). */
  readonly skills: OptionSkills;
  /** What it predicts by, read for its body (`PredictionsPart.make`). */
  readonly predictors: Predictors;
}

/** **The plan of an Option Mind of `config` on a body of `spec`** (`OptionMindPlan`), its parts found among `parts`. */
export function optionMindPlan(config: ResolvedConfig, spec: BodySpec, parts: PartLookup): OptionMindPlan {
  const tuned = config.tuning?.parts;
  return {
    config,
    motor: filledOf(parts, spec, "motor", tuned),
    legs: filledOf(parts, spec, "legs", tuned),
    guards: guardConfigs(parts, spec, tuned?.guard),
    skills: skillsOf(parts, spec, config.options),
    predictors: parts.of("predictions", config.predictions).make(config.predictions, spec, config.data ?? null),
  };
}
