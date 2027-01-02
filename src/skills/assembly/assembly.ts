import { windowSpotFinder } from "../intent/action-window.ts";
import type { Aims } from "../framework/aim-part.ts";
import { SERVO_SECONDS, type Body, type LayerOptions } from "../../control/body.ts";
import { skillSet } from "../framework/arbiter.ts";
import type { Skills } from "../framework/skills.ts";
import type { Ended } from "../framework/action.ts";
import type { ActionBinding, ExecutorBinding } from "../framework/action-instances.ts";
import type { Clock } from "../../core/world/clock.ts";
import type { SkillParts } from "../config.ts";
import type { Rulebook } from "../../combat/rulebook.ts";
import { configuredExecutors } from "./action-config.ts";
import type { PartLookup } from "../../parts/lookup.ts";
import type { PartConfig } from "../../parts/parts.ts";
import { legsOf, motorOf } from "./filled.ts";
import { guardRepertoire } from "./guards.ts";
import { waysRound } from "../reach/way-round.ts";
import { navigatorOf } from "../framework/navigation.ts";
import { stockClearance } from "../locomotion/shared/navigation/clear-step.ts";

/**
 * The options of the command layers (`CommandLayers`) a body's skills run on: all action instances
 * share its effectors' touch (`LayerOptions.feedback`) and body-local ledger; its motor `motor`, as
 * `parts` finds it.
 */
export function motorLayerOptions(motor: PartConfig, parts: PartLookup): LayerOptions {
  return { servoSeconds: SERVO_SECONDS, feedback: true, motor: motorOf(parts, motor) };
}

/** Executors a mind makes itself beside those its config names, and their actions (`makeSkills`). */
interface MoreSkills {
  readonly executors: readonly ExecutorBinding[];
  readonly actions: readonly ActionBinding[];
}

/** No executor beyond the config's. */
const NO_MORE: MoreSkills = Object.freeze({ executors: Object.freeze([]), actions: Object.freeze([]) });

/**
 * The skills `config` names, each part the one `parts` finds, a mind's own included, and `more`
 * beside them, in a fight played by `rules`; action aims are `aims` (the body's one, `configuredAims`) and read these skills'
 * ledger of actions ended.
 */
export function makeSkills(
  made: Body,
  clock: Clock,
  parts: PartLookup,
  config: SkillParts,
  aims: Aims,
  rules: Rulebook,
  more: MoreSkills = NO_MORE,
): Skills {
  const guard = guardRepertoire(parts, made.built, config.guards);
  const legs = legsOf(parts, made, config.legs);
  const navigation = config.navigation && navigatorOf(parts, made.built.spec, config.navigation);
  const clearance = navigation ?? stockClearance(made.built.spec);
  // Read each time an action aims, which is after the skills are made.
  const ledger = (): readonly Ended[] => skills.report.ledger;
  const skills: Skills = skillSet(made, {
    legs,
    gaits: parts.of("locomotion", config.legs).gaits?.(config.legs, made.built.spec, parts) ?? [],
    navigation,
    planner: config.navigation,
    clearance,
    guard,
    ways: config.arms === "round" ? waysRound(made.built) : [],
    spot: windowSpotFinder(clearance),
    aims,
    executors: [
      ...configuredExecutors(parts, made, clock, guard.posture, config.executors, config.actions, ledger, aims, rules),
      ...more.executors,
    ],
    actions: [...config.actions, ...more.actions],
  });
  return skills;
}
