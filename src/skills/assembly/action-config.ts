import type { ExecutorPart } from "../framework/executor-part.ts";
import type { Body, BodyView } from "../../control/body.ts";
import type { Pose } from "../../core/bodies/spec/pose.ts";
import type { BodySpec } from "../../core/bodies/spec/body.ts";
import type { Clock } from "../../core/world/clock.ts";
import type { Ended, Strikable, TargetRef } from "../framework/action.ts";
import type { ExecutorBinding } from "../framework/action-instances.ts";
import type { Aim, AimAsking, Aims } from "../framework/aim-part.ts";
import type { ActionConfig, ExecutorEntry } from "../config.ts";
import type { PartLookup } from "../../parts/lookup.ts";
import { chosenVariation } from "../framework/variations.ts";
import type { Rulebook } from "../../combat/rulebook.ts";

/**
 * **`action`'s aim** on a body of `spec` in a fight played by `rules`, made by its aim's part
 * (`AimPart.make`) to be asked as `asking` says; null for an action that names no aim.
 */
function aimOf(parts: PartLookup, spec: BodySpec, action: ActionConfig, asking: AimAsking, rules: Rulebook): Aim | null {
  return action.aim ? parts.of("aim", action.aim).make(spec, action.aim, asking, rules) : null;
}

/**
 * **Each aiming action's aim**, by the action's name (`aimOf`), in a fight played by `rules`: what its executor and its mind ask
 * where it strikes, asked by its executor's own work until a question says otherwise (`keepingNothing`).
 */
export function configuredAims(parts: PartLookup, spec: BodySpec, actions: readonly ActionConfig[], rules: Rulebook): Aims {
  const asking: AimAsking = { keeps: true };
  return { asking, of: new Map(actions.flatMap((action) => {
    const aim = aimOf(parts, spec, action, asking, rules);
    return aim ? [[action.name, aim] as const] : [];
  })) };
}

/**
 * **The executors `executors` made on `body`**, each carrying out its actions of `actions`, each
 * action aimed by its own aim, `aims`' (the body's one, `configuredAims`), reading the body's
 * `ledger`, in a fight played by `rules`.
 */
export function configuredExecutors(
  parts: PartLookup,
  body: Body,
  clock: Clock,
  guard: Pose,
  executors: readonly ExecutorEntry[],
  actions: readonly ActionConfig[],
  ledger: () => readonly Ended[],
  aims: Aims,
  rules: Rulebook,
): readonly ExecutorBinding[] {
  const making = {
    body,
    clock,
    guard,
    rules,
    aim: (view: BodyView, target: TargetRef, action: string, effector: string, strikable?: Strikable) =>
      aims.of.get(action)?.(view, target, effector, ledger(), strikable) ?? null,
  };
  return executors.map(config => {
    const part: ExecutorPart = parts.of("executor", config);
    const variation = part.variations === undefined ? undefined : chosenVariation(body.built.spec, config.kind, config);
    return {
      name: config.name,
      kind: config.kind,
      ...variation === undefined ? {} : { variation },
      executor: part.make(making, config, actions.filter(action => action.executor === config.name)),
    };
  });
}
