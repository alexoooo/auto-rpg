import { isRefused } from "../core/refusal.ts";
import type { MindConfig } from "../minds/catalog/config.ts";
import characters from "../../assets/characters/characters.json" with { type: "json" };
import {
  BODY_MODELS, characterNamed, CHARACTERS, modelCharacter, resolveCharacterChecked, type BodyModel,
} from "../core/bodies/models.ts";
import { loadoutKey, readLoadout, withLoadoutChecked, type Loadout } from "../core/bodies/items/carried.ts";
import type { BodyAsked } from "../game/context.ts";
import { catalogOf, type Catalog, type EntryRule } from "../minds/catalog/catalog.ts";
import { toolkitLists } from "./toolkit.ts";
import { ENTRANTS } from "./entrants.ts";
import { PACKAGE_MIND } from "../minds/package/controller.ts";
import { loadPackage } from "./package/files.ts";

/**
 * **The game's catalog**: the toolkit's kinds of mind and parts and an AI from a file, then each entrant's minds, parts and presets
 * (`ENTRANTS`).
 */
export const GAME: Catalog = catalogOf(() => {
  const toolkit = toolkitLists();
  return { ...toolkit, minds: [...toolkit.minds, PACKAGE_MIND], entrants: ENTRANTS, families: { package: loadPackage } };
});

export const {
  controllers: CONTROLLERS, minds: MINDS, loadData, controllerOf, allParts, isKind, skillsFor, partOf, partLookup, treeLookup, treeFaults,
  treeObeys, treeData, kindsFor, replacedAt,
} = GAME;

export { FIGHT_ENTRY, type EntryRule, type Offered } from "../minds/catalog/catalog.ts";

/**
 * **The Mind each body plays unless its fight or run says otherwise**, as its entry gives it (`BODY_MODELS`), by preset id
 * (`MINDS`): `mind`, and in `minds` another with a loadout it names (`loadoutKey`). Every body shares `option-standard`, with
 * nothing chosen for one situation, but three. The armed Warrior leaves his jog to orders (`option-walking`). The empty-handed man
 * plays the Mind that rated highest on the hub (`option-tuned`). The rat plays what was read for it (`option-aggressive`): it
 * values the Warrior's life five times its own and a blow sooner more than one later, so it goes back in to bite him where the
 * shared Mind waits at the edge of his reach.
 */
const PLAYED: Readonly<Record<BodyModel, { readonly mind: string; readonly minds?: Readonly<Record<string, string>> }>> = characters.bodies;

/** Why a body or a character names a Mind or a skill the game has not, or what it holds wrongly; null where none does. */
function namesFault(): string | null {
  const offered = new Set(GAME.skills().flatMap(({ skill, variations }) => variations.map((variation) => `${skill}/${variation}`)));
  const mindFault = (mind: string | undefined) => mind === undefined || Object.hasOwn(MINDS, mind) ? null : `no Mind called ${mind}`;
  // `defaultMind` looks a loadout up as `loadoutKey` writes it, so one written otherwise would never be found.
  const named = (held: string) => {
    const loadout = readLoadout(held);
    return loadout && loadoutKey(loadout) === held;
  };
  for (const model of BODY_MODELS) {
    const { mind, minds = {} } = PLAYED[model];
    const fault = [mind, ...Object.values(minds)].map(mindFault).find((one) => one)
      ?? Object.keys(minds).filter((held) => !named(held)).map((held) => `${held} is not written as a loadout is, left,right`)[0];
    if (fault) return `body ${model}: ${fault}`;
  }
  for (const name of CHARACTERS) {
    const { mind, skills } = characterNamed(name);
    const unknown = skills.find((skill) => !offered.has(skill));
    const fault = mindFault(mind) ?? (unknown === undefined ? null : `no skill called ${unknown}`);
    if (fault) return `character ${name}: ${fault}`;
  }
  return null;
}
const fault = namesFault();
if (fault) throw new Error(`assets/characters/characters.json: ${fault}`);

/**
 * The Mind `character` (`model`'s own unless given) plays holding `loadout` unless its fight or run says otherwise: its own,
 * else its body's (`PLAYED`). An untyped caller that leaves out what the body holds is refused.
 */
export function defaultMind(model: BodyModel, loadout: Loadout, character: string = modelCharacter(model)): MindConfig {
  if (!loadout) throw new Error(`the ${model}'s own mind is asked for without what it holds`);
  const { mind, minds } = PLAYED[model];
  return MINDS[characterNamed(character).mind ?? minds?.[loadoutKey(loadout)] ?? mind]!.config;
}

/**
 * **Why `mind` cannot play the body `body` asks** (`BodyAsked`) in a scenario of entry rules
 * `entry`, a sentence, or null where it can: a body that holds nothing carries no loadout; else
 * the mind must fit the body as it holds it and meet the rules (`stageRefusal`). A mind that works
 * only with one loadout says so in a part's `fits`, and is offered with no other.
 */
export function modelRefusal(
  { model, loadout, attributes, skills, front }: BodyAsked,
  mind: MindConfig,
  entry: readonly EntryRule[],
): string | null {
  const character = resolveCharacterChecked({
    model, ...attributes ? { attributes } : {}, ...skills ? { skills } : {}, ...front ? { front } : {},
  });
  if (isRefused(character)) return character.refused;
  const spec = withLoadoutChecked(character.spec, loadout);
  return isRefused(spec) ? spec.refused : GAME.stageRefusal(spec, mind, entry);
}
