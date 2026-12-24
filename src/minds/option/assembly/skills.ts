import type { ActionConfig, ExecutorEntry } from "../../../skills/config.ts";
import type { BodySpec } from "../../../core/bodies/spec/body.ts";
import type { ConfigFor, PartLookup } from "../../../parts/lookup.ts";
import type { PartConfig } from "../../../parts/parts.ts";
import { recordingKey } from "../../../core/world/recording.ts";

/**
 * **The skills a body builds of its Options** (`skillsOf`): its executors and their actions, its
 * ground techniques and its navigation, each once.
 */
export interface OptionSkills {
  readonly executors: readonly ExecutorEntry[];
  readonly actions: readonly ActionConfig[];
  readonly techniques: readonly ConfigFor<"technique">[];
  /** What its walks find their way by; null where the body holds none. */
  readonly navigation: ConfigFor<"navigation"> | null;
  readonly faults: readonly string[];
}

/**
 * **The skills a body of `spec` builds of `options`**: what each names of them on that body
 * (`OptionPart.skills`), each executor, action and technique once by its name or kind, in the
 * Options' order, two settings of one a fault, and the navigation it holds. An Option whose skills the body
 * does not fit names none.
 */
export function skillsOf(parts: PartLookup, spec: BodySpec, options: readonly PartConfig[]): OptionSkills {
  const executors: ExecutorEntry[] = [];
  const actions: ActionConfig[] = [];
  const techniques: ConfigFor<"technique">[] = [];
  const faults: string[] = [];
  const add = <T extends { readonly name?: string; readonly kind?: string }>(values: T[], next: T, key: string, label: string): void => {
    const had = values.find(value => (value.name ?? value.kind) === key);
    if (had && recordingKey(had) !== recordingKey(next)) faults.push(`options: conflicting ${label} ${key}`);
    else if (!had) values.push(next);
  };
  for (const option of options) {
    const named = parts.of("option", option).skills?.(option, spec, parts, options);
    if (!named) continue;
    for (const executor of named.executors ?? []) add(executors, executor, executor.name, "executor");
    for (const action of named.actions ?? []) add(actions, action, action.name, "action");
    if (named.technique) add(techniques, named.technique, named.technique.kind, "technique");
  }
  return { executors, actions, techniques, navigation: parts.selected("navigation", spec)[0] ?? null, faults };
}
