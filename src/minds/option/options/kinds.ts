import type { PartLookup } from "../../../parts/lookup.ts";
import type { BodySpec } from "../../../core/bodies/spec/body.ts";
import { BACK_STEP_PART } from "../../../skills/locomotion/back-step/index.ts";
import type { OptionContext } from "../contract/context.ts";
import type { OptionBody, OptionPart } from "../contract/parts.ts";
import { choice, number, optionalChoice } from "../../../parts/fields.ts";
import { anyBody, type KeysOf, type PartConfig } from "../../../parts/parts.ts";
import { deepFreeze } from "../../../core/state.ts";
import { covers } from "./cover.ts";
import { backStepping } from "./back-step.ts";
import type { Option, Site } from "../contract/option.ts";
import { followOrders, type OrdersConfig } from "./orders.ts";
import { gaitsOf, walkTo } from "./places.ts";
import { GAIT_RULE, GAIT_RULES, type GaitRuleName } from "./gait-rules.ts";
import { selfActing, selfActs } from "./acts.ts";
import { guardOf, hold, holdAt } from "./rest.ts";
import { choosingSkill } from "./selection.ts";
import { handSet } from "../../../core/hand-set.ts";
import type { Nearing } from "../../../skills/intent/action-window.ts";

/** A kind of option with no settings of its own, `kind`, labelled `label`, made by `make`. */
function kind<K extends string>(
  kind: K,
  label: string,
  make: (given: OptionContext) => readonly Option[],
): OptionPart<{ readonly kind: K }> {
  return deepFreeze<OptionPart<{ readonly kind: K }>>({
    role: "option", label, stands: false, fields: [], slots: [], defaults: { kind },
    keys: { kind: true } as KeysOf<{ readonly kind: K }>,
    fits: anyBody, faults: () => [], make: (_config: { readonly kind: K }, given: OptionContext) => make(given),
  });
}

/** Whether a body of `spec` holds a skill to find its way by: one with none is asked no walk. */
const navigates = (parts: PartLookup, spec: BodySpec): boolean => parts.selected("navigation", spec).length > 0;

/**
 * **Following the orders** a person gives (`followOrders`), by the gaits its body's legs go by
 * (`gaitsOf`); it names the skills its body acts by on itself (`selfActs`), which orders may name.
 */
export const ORDERS_OPTION = deepFreeze<OptionPart<OrdersConfig>>({
  role: "option", label: "Follow orders", stands: false,
  fields: [optionalChoice<OrdersConfig, "stops">("stops", "Told to stand, stops", "As its balance slows", () => [["once", "At once"]])],
  slots: [], defaults: { kind: "orders" }, keys: { kind: true, stops: true }, fits: anyBody, faults: () => [],
  make: (config: OrdersConfig, given: OptionContext) => navigates(given.parts, given.spec)
    ? [followOrders(gaitsOf(given.parts, given.legs, given.spec).map(gait => gait.name), given.walk, config.stops)] : [],
  obeys: true,
  skills: (_config: OrdersConfig, spec: BodySpec, parts: PartLookup) => selfActs(spec, parts),
  supplies: (_config: OrdersConfig, parts: PartLookup) => selfActing(parts),
});

/**
 * How a walk picks among its body's gaits for each way (`picks`, `GAIT_RULES`; `GAIT_RULE` unless
 * given), and how it nears its site (`Nearing`, `ARRIVE_FIELD`). Which gaits those are is its legs' to say.
 */
export interface WalkConfig extends Nearing {
  readonly kind: "walk-to";
  readonly picks?: GaitRuleName;
}

/**
 * How a walk slows into its site (`WalkConfig.arrive`, `approachSpot`): to close what is left in a
 * second; so, but no slower than the strike it goes to may start at (`entering`); or braked only as its gait stops at a place
 * moving as its site does (`stopping`).
 */
const ARRIVE_FIELD = optionalChoice<WalkConfig, "arrive">(
  "arrive", "Slows into its site", "To close it in a second",
  () => [["entering", "No slower than its strike may start"], ["stopping", "As its gait stops, at the site's pace"]],
);

/** How much of its way is left when a walk turns to face as its site asks (`WalkConfig.faces`, `Nearing`); the most, all of it. */
const FACES_FIELD = number<WalkConfig, "faces">("faces", "Faces its site within", { least: 0, most: 20, step: .5, unit: "m", preset: 20 });

/** Which way a walk faces as it goes (`WalkConfig.turned`): as its site asks (`FACES_FIELD`), or its way where sooner (`soonest`). */
const TURNED_FIELD = optionalChoice<WalkConfig, "turned">(
  "turned", "Faces on its way", "As its site asks",
  () => [["sooner", "Where it goes, if there sooner so"]],
);

/**
 * **The walk** (`walkTo`): one Option, by the gait of its body's its rule picks for its way. It moves
 * the body to a site (`Sites`) by its navigator's route.
 */
export const WALK_OPTION = deepFreeze<OptionPart<WalkConfig>>({
  role: "option", label: "Walk to a site", stands: false,
  fields: [
    choice<WalkConfig, "picks">("picks", "Picks its gait by",
      () => Object.entries(GAIT_RULES).map(([name, rule]) => [name as GaitRuleName, rule.label] as const), { preset: GAIT_RULE }),
    ARRIVE_FIELD,
    FACES_FIELD,
    TURNED_FIELD,
  ],
  slots: [], defaults: { kind: "walk-to" },
  keys: { kind: true, picks: true, arrive: true, faces: true, turned: true }, fits: anyBody,
  faults: () => [],
  applicable: (_config: WalkConfig, { parts, legs, spec }) => legs === null || gaitsOf(parts, legs, spec).length > 0,
  make: (config: WalkConfig, given: OptionContext) => {
    const [first, ...rest] = gaitsOf(given.parts, given.legs, given.spec);
    return first && navigates(given.parts, given.spec)
      ? [walkTo([first, ...rest], given.sites, given.walk, given.spec, given.falls, config)] : [];
  },
});

/** How near a place the body holds there, m, unless its config says. */
const HELD_WITHIN = handSet({
  name: "HELD_WITHIN", sort: "own",
  says: "How near a place a body holding at it counts as there, m, unless the hold's config says.",
  value: .3,
});

/** **A place on the ground** to hold at: where it is, m, and how near its centre the body holds there. */
interface PlaceConfig {
  readonly kind: "hold-at-place";
  readonly x: number;
  readonly z: number;
  readonly within: number
}

/** What is wrong with a place's config: a coordinate not finite, or a reach not above nothing. */
const placeFaults = (config: PlaceConfig): readonly string[] => [
  ...Number.isFinite(config.x) && Number.isFinite(config.z) ? [] : ["x, z: a place, m"],
  ...Number.isFinite(config.within) && config.within > 0 ? [] : ["within: a distance above nothing, m"]];

/** **Holding at a place on the ground** (`holdAt`), whatever the focus: a rest option at the place its config names, which is its site. */
export const HOLD_AT_OPTION = deepFreeze<OptionPart<PlaceConfig>>({
  role: "option", label: "Hold at a place", offered: false, stands: false, fields: [], slots: [],
  defaults: { kind: "hold-at-place", x: 0, z: 0, within: HELD_WITHIN },
  keys: { kind: true, x: true, z: true, within: true }, fits: anyBody, faults: placeFaults,
  make: (config: PlaceConfig, given: OptionContext) => [holdAt(config.x, config.z, config.within, given.walk, given.falls)],
});

/** **The cover** of the head by the hand on the side a blow closes from (`covers`). */
export const COVER_OPTION = kind("covers", "Cover", given => given.guards.flatMap(config => {
  const part = given.parts.of("guard", config);
  return covers(given.spec, part.covers?.(given.spec, config) ?? [], given.falls).map(option => choosingSkill(option, config, "guard"));
}));

/** The back step's skill as its Option names it (`selfActs`): none where its body does not hold it. */
const backStepSkills = (spec: BodySpec, parts: PartLookup) => selfActs(spec, parts, [BACK_STEP_PART.defaults.kind]);

/** **The back step** (`backStepping`), where its body holds its skill and its steps' profiles measured it, on its action's first foot. */
export const BACK_STEP_OPTION = deepFreeze({
  ...kind("steps-back", "Back step", given => {
    const effector = backStepSkills(given.spec, given.parts).actions[0]?.effectors[0];
    return effector === undefined ? [] : backStepping(given, effector);
  }),
  skills: (_config: unknown, spec: BodySpec, parts: PartLookup) => backStepSkills(spec, parts),
  supplies: () => [{ role: "executor" as const, config: BACK_STEP_PART.defaults }],
});

/** **Hold the position** (`hold`), a rest option. */
export const HOLD_OPTION = deepFreeze({
  ...kind("hold-position", "Hold the position", (given) => [hold(given.walk, given.falls)]),
  stands: true,
});

/** Each enabled guard as its own rest option, explicitly selected by the mind. */
export const GUARD_OPTION = deepFreeze({ ...kind("hands-at-guard", "Hands at guard", given => given.guards.map(config =>
  choosingSkill(guardOf(given.spec, given.parts.of("guard", config).covers?.(given.spec, config) ?? [], given.falls), config, "guard"))),
  stands: true });

/**
 * Construction and editors use the same static Option admission, independent of a fight's state: a
 * config that stands for several (`OptionPart.each`) applies where one of them does.
 */
export function optionApplies(config: PartConfig, body: OptionBody): boolean {
  const { spec, parts, options } = body;
  const part = parts.of("option", config);
  return (part.each?.(config, parts) ?? [config]).some((one) => part.fits(spec, one, parts) === null
    && part.skills?.(one, spec, parts, options) !== null && (part.applicable?.(one, body) ?? true));
}

/**
 * The Options `configs` name, each kind's as `given.parts` finds it, made from `given`, in their
 * order; then the sites they name (`Sites`), each name once.
 */
export function makeOptions(configs: readonly PartConfig[], given: Omit<OptionContext, "sites" | "options">): readonly Option[] {
  const all: Site[] = [];
  const names: string[] = [];
  const made: Option[] = [];
  const body = { ...given, options: configs, sites: { all, names } };
  for (const config of configs) if (optionApplies(config, body)) made.push(...given.parts.of("option", config).make(config, body));
  for (const option of made) for (const site of option.sites ?? []) {
    if (names.includes(site.name)) throw new Error(`two sites are named ${site.name}`);
    all.push(site);
    names.push(site.name);
  }
  Object.freeze(all);
  Object.freeze(names);
  return made;
}

declare module "../contract/parts.ts" {
  interface OptionConfigs {
    readonly orders: OrdersConfig;
    readonly "walk-to": WalkConfig;
    readonly "hold-at-place": PlaceConfig;
    readonly covers: { readonly kind: "covers" };
    readonly "steps-back": { readonly kind: "steps-back" };
    readonly "hold-position": { readonly kind: "hold-position" };
    readonly "hands-at-guard": { readonly kind: "hands-at-guard" };
  }
}
