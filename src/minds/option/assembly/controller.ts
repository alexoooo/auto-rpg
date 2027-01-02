import { motorRequirementRefusal } from "../../../control/motor-part.ts";
import { remembered } from "../../../core/remembered.ts";
import { deepFreeze } from "../../../core/state.ts";
import { COUNT, MORE_THAN_NONE, NOT_NEGATIVE, number, optionalChoice, period } from "../../../parts/fields.ts";
import { DATA_VERSIONS } from "../../catalog/versioned.ts";
import { RETHINK } from "../contract/chooser.ts";
import { CONSIDERS } from "../situation/reader.ts";
import { slotList, slotOne, type PartConfig, type Slot } from "../../../parts/parts.ts";
import { partRequirements, whenEmpty } from "../../../parts/tree.ts";
import { FILLED, filledOf, filledRefusal, motorOf } from "../../../skills/assembly/filled.ts";
import { controller } from "../../catalog/controller.ts";
import { buildOptionMind } from "./build.ts";
import { isSettings, optionMindFaults, optionsOf, resolveConfig, strikeless } from "./config.ts";
import type { OptionAssembly, OptionMindConfig, ResolvedConfig } from "./config.ts";
import { describeOptionMind } from "./description.ts";
import { optionMindPlan } from "./plan.ts";
import type { PartLookup } from "../../../parts/lookup.ts";
import type { OptionPart } from "../contract/parts.ts";
import { skillsOf } from "./skills.ts";
import { guardConfigs, initialGuardPosture } from "../../../skills/assembly/guards.ts";

/**
 * **Option Mind's controller**, with `assembly`'s defaults: the part of role `mind` the catalog
 * registers. Each job it names lives in a file of its own: a config and what is wrong with it
 * (`config.ts`), what a config builds, for a screen (`description.ts`), what a mind is built from
 * on one body (`plan.ts`), and the running mind (`build.ts`). What stays here is what the catalog
 * asks of every mind: its slots, whether a body fits it, and the posture its body is built in.
 */
export function optionController(assembly: OptionAssembly) {
  /**
   * Each config with its defaults (`resolveConfig`), by the lookup and then the config. A cache: a
   * config is data and a lookup's parts are fixed, so the two always answer alike.
   */
  const resolvedBy = remembered((parts: PartLookup) =>
    remembered((config: OptionMindConfig) => resolveConfig(config, assembly, parts)));
  /** `config` with its defaults among `parts`, made once for the two. */
  const resolvedFor = (config: OptionMindConfig, parts: PartLookup): ResolvedConfig => resolvedBy(parts)(config);
  const defaults: OptionMindConfig = deepFreeze({ kind: "option", chooser: assembly.chooser });
  const slots: readonly Slot[] = Object.freeze([
    slotOne("chooser", "Chooser", "chooser"),
    slotList("options", "Options", "option"),
    slotOne("predictions", "Predictions", "predictions", true),
  ]);
  /** Each Option `config` is built of (`optionsOf`), with its part; one that is no Option's config is passed over, a fault of the tree. */
  const optionParts = (config: OptionMindConfig, parts: PartLookup): readonly (readonly [OptionPart, PartConfig])[] =>
    resolvedFor(config, parts).options.flatMap((option) => {
      const part = parts.find("option", option);
      return part ? [[part, option] as const] : [];
    });
  return controller<OptionMindConfig>({
    role: "mind", label: "Option Mind", slots, defaults,
    // Its clocks, each a time: how soon it notices a change it watches (the least, every
    // control step), how often it searches with none, and how late a decision takes effect; then how many foes besides its focus it
    // weighs switching to, the nearest; and the data version it reads.
    fields: [
      period<OptionMindConfig, "rate">("rate", "Notices changes every", { least: .001, most: 1, step: .001, holds: MORE_THAN_NONE }),
      number<OptionMindConfig, "rethink">("rethink", "Searches every", {
        least: .01,
        most: 1,
        step: .01,
        unit: "s",
        preset: RETHINK,
        holds: MORE_THAN_NONE,
      }),
      number<OptionMindConfig, "delay">("delay", "Acts on a decision after", {
        least: 0,
        most: .5,
        step: .01,
        unit: "s",
        preset: 0,
        holds: NOT_NEGATIVE,
      }),
      number<OptionMindConfig, "considers">("considers", "Weighs switching to the nearest", {
        least: 0,
        most: 8,
        step: 1,
        unit: "foes",
        preset: CONSIDERS,
        holds: COUNT,
      }),
      optionalChoice<OptionMindConfig, "arms">("arms", "Brings his arms into place", "Straight there", () =>
        [["round", "Round his own body, where what he holds would catch on it"]]),
      optionalChoice<OptionMindConfig, "data">("data", "Data", "In place", () =>
        Object.entries(DATA_VERSIONS).map(([version, keys]) => [version, `${version}: ${keys.join(", ")} refitted`])),
    ],
    keys: {
      kind: true, chooser: true, options: true, predictions: true, rate: true, rethink: true, delay: true, considers: true,
      arms: true, data: true, tuning: true,
    },
    dataVersion: (config) => config.data ?? null,
    tuning: ["parts"],
    // The parts an experiment passes in under its skills, each at its place in the config.
    children: config => {
      if (!isSettings(config.tuning?.parts)) return [];
      return Object.entries(config.tuning.parts).flatMap(([place, value]) => Object.hasOwn(FILLED, place)
        ? [{ path: ["tuning", "parts", place], role: FILLED[place as keyof typeof FILLED], config: value }] : []);
    },
    // What it runs that its config does not say: its predictions and its Options where it names
    // none, the navigation its walks go by, and every part that may lie
    // under its skills, of which a body gets the one it fits.
    supplies: (config, parts) => [
      ...whenEmpty(slots, config, { predictions: assembly.predictions }),
      ...(config.options ? [] : optionsOf(config, parts)).map((option) => ({ role: "option" as const, config: option, slot: "options" })),
      ...parts.candidates("navigation").map(one => ({ role: "navigation" as const, config: one })),
      ...Object.values(FILLED).flatMap((role) => parts.candidates(role).map((one) => ({ role, config: one }))),
      ...parts.candidates("leg-adapter").map((one) => ({ role: "leg-adapter" as const, config: one })),
    ],
    faults: (config, parts) => optionMindFaults(resolvedFor(config, parts)),
    fits: (spec, config, parts) => {
      const refused = filledRefusal(parts, spec, config.tuning?.parts);
      if (refused) return refused;
      const resolved = resolvedFor(config, parts);
      const named = skillsOf(parts, spec, resolved.options);
      if (named.faults.length) return named.faults[0]!;
      // Its motor gives what every part it builds requires.
      const built: readonly PartConfig[] = [
        ...resolved.options, ...named.executors, ...named.techniques,
        ...named.actions.flatMap(action => action.aim ? [action.aim] : []),
        ...named.navigation ? [named.navigation] : [],
        ...(["motor", "legs"] as const).map(place => filledOf(parts, spec, place, config.tuning?.parts)),
        ...guardConfigs(parts, spec, config.tuning?.parts?.guard),
      ];
      const required = built.flatMap(part => partRequirements(parts, part, spec));
      return motorRequirementRefusal(motorOf(parts, filledOf(parts, spec, "motor", config.tuning?.parts)), spec, required);
    },
    describe: (spec, config, parts) => describeOptionMind(spec, config, resolvedFor(config, parts), parts),
    // What a fight asks of a mind, each answered by its Options, and by its guard for what it holds.
    // One of no Option that strikes names its body's effectors, as the no-op does: it is made to stand there.
    strikes: (spec, config, parts) => {
      const { options } = resolvedFor(config, parts);
      if (strikeless(options, parts)) return (spec.effectors ?? []).map((effector) => effector.segment);
      return options.flatMap(option => parts.of("option", option).strikes?.(spec, option, parts) ?? []);
    },
    obeys: (config, parts) => optionParts(config, parts).some(([part]) => part.obeys === true),
    supportedEquipment: (spec, config, parts) => {
      const guards = guardConfigs(parts, spec, config.tuning?.parts?.guard);
      return guards.flatMap(guard => parts.of("guard", guard).supportedEquipment?.(spec, guard) ?? []);
    },
    builtIn: (spec, config, parts) => {
      return initialGuardPosture(parts, spec, guardConfigs(parts, spec, config.tuning?.parts?.guard));
    },
    create: (host, config) => buildOptionMind(host, optionMindPlan(resolvedFor(config, host.parts), host.spec, host.parts)),
  });
}
