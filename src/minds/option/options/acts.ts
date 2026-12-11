import type { BodySpec } from "../../../core/bodies/spec/body.ts";
import type { PartLookup } from "../../../parts/lookup.ts";
import type { NamedSkills } from "../contract/parts.ts";
import type { Supplied } from "../../../parts/parts.ts";

/**
 * **The executors among `parts` that aim at nothing** (`ExecutorPart.aims`), as an Option that may
 * name them supplies them (`Part.supplies`).
 */
export const selfActing = (parts: PartLookup): readonly Supplied[] => parts.candidates("executor")
  .filter((config) => !parts.of("executor", config).aims).map((config) => ({ role: "executor" as const, config }));

/**
 * **The skills a body of `spec` acts by on itself**: each executor among `parts` that aims at
 * nothing (`ExecutorPart.aims`, a back step), of `kinds` where given, that fits the body, as its
 * skills hold it, named as its kind; and its action, named so, on those of its effectors the body
 * has. What an Option that asks such an action names (`OptionPart.skills`); empty where the body
 * holds none.
 */
export function selfActs(
  spec: BodySpec, parts: PartLookup, kinds?: readonly string[],
): Required<Pick<NamedSkills, "executors" | "actions">> {
  const has = (limb: string) => (spec.effectors ?? []).some((effector) => effector.segment === limb);
  const acts = parts.candidates("executor").flatMap((config) => {
    const part = parts.of("executor", config);
    const effectors = part.effectors.filter(has);
    return !part.aims && (kinds === undefined || kinds.includes(config.kind)) && effectors.length > 0
      && part.fits(spec, config, parts) === null ? [{ config, effectors }] : [];
  });
  return {
    executors: acts.map(({ config }) => ({ ...config, name: config.kind })),
    actions: acts.map(({ config, effectors }) => ({ name: config.kind, executor: config.kind, effectors })),
  };
}
