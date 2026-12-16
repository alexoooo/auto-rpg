import { isRefused } from "../core/refusal.ts";
import type { BodySpec } from "../core/bodies/spec/body.ts";
import type { MindConfig } from "../minds/catalog/config.ts";
import { modelHoldingChecked, type BodyModel } from "../core/bodies/models.ts";
import type { Loadout } from "../core/bodies/items/carried.ts";
import type { BodyAsked } from "../game/context.ts";
import { catalogOf, type Catalog, type EntryRule } from "../minds/catalog/catalog.ts";
import { toolkitLists } from "./toolkit.ts";
import { ENTRANTS } from "./entrants.ts";

/** **The game's catalog**: the toolkit's kinds of mind and parts, then each entrant's minds, parts and presets (`ENTRANTS`). */
export const GAME: Catalog = catalogOf(() => {
  const toolkit = toolkitLists();
  return { ...toolkit, entrants: ENTRANTS };
});

export const {
  controllers: CONTROLLERS, minds: MINDS, loadData, controllerOf, allParts, isKind, skillsFor, partOf, partLookup, treeLookup, treeFaults,
  treeObeys, treeData, kindsFor, replacedAt,
} = GAME;

export { FIGHT_ENTRY, type EntryRule, type Offered } from "../minds/catalog/catalog.ts";

/**
 * **The mind each model plays unless its fight or run says otherwise**, by preset id (`MINDS`): the
 * settings every body shares (`option-standard`), with nothing chosen for one situation. The rat
 * adds to them what was read for it (`option-aggressive`): it values the Warrior's life five times
 * its own and a blow sooner more than one later, so it goes back in to bite him where the tail's
 * Mind waits at the edge of his reach.
 */
const DEFAULT_MINDS: Readonly<Record<BodyModel, string>> = Object.freeze({
  man: "option-standard", woman: "option-standard", skeleton: "option-standard", reptile: "option-standard", rat: "option-aggressive",
});

/**
 * **The mind a body plays where it is not its model's**, by the body's name (`bodyName`): the
 * empty-handed man adds to the shared settings the mean backup, aggression and initiative read on
 * him (`option-tuned`).
 */
const DEFAULT_BODIES: Readonly<Record<string, string>> = Object.freeze({ man: "option-tuned" });

/** Presets offered in the Arena for compatible fighters, including each body's default. */
export const GAME_MINDS: ReadonlySet<string> = new Set([
  ...Object.values(DEFAULT_MINDS), ...Object.values(DEFAULT_BODIES), "option-imitator", "option-outcomes", "noop",
  "option-observed", "reflex",
]);

/** **A body as `DEFAULT_BODIES` names it**: its model, and what it holds by name ("man", "man holding sword"). */
const bodyName = (spec: BodySpec): string =>
  spec.held?.length ? `${spec.model} holding ${spec.held.map((carried) => carried.item.name).sort().join(" and ")}` : spec.model;

/**
 * The mind a body of `model` holding `loadout` plays unless its fight or run says otherwise: its
 * body's (`DEFAULT_BODIES`), else its model's (`DEFAULT_MINDS`).
 */
export function defaultMind(model: BodyModel, loadout: Loadout): MindConfig {
  const spec = modelHoldingChecked(model, loadout);
  const body = isRefused(spec) ? null : bodyName(spec);
  return MINDS[body !== null && Object.hasOwn(DEFAULT_BODIES, body) ? DEFAULT_BODIES[body]! : DEFAULT_MINDS[model]]!.config;
}

/**
 * **Why `mind` cannot play the body `body` asks** (`BodyAsked`) in a scenario of entry rules
 * `entry`, a sentence, or null where it can: a body that holds nothing carries no loadout; else
 * the mind must fit the body as it holds it and meet the rules (`stageRefusal`). A mind that works
 * only with one loadout says so in a part's `fits`, and is offered with no other.
 */
export function modelRefusal(
  { model, loadout, attributes, skills }: BodyAsked,
  mind: MindConfig,
  entry: readonly EntryRule[],
): string | null {
  const spec = modelHoldingChecked(model, loadout, attributes, skills);
  return isRefused(spec) ? spec.refused : GAME.stageRefusal(spec, mind, entry);
}
