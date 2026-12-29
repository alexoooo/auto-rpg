import type { AttributeOverrides } from "../core/bodies/character-attributes.ts";
import type { Side } from "../core/bodies/bilateral.ts";
import { withLoadoutChecked, type Loadout } from "../core/bodies/items/carried.ts";
import { characterNamed, resolveCharacterChecked, type BodyModel, type ResolvedCharacter } from "../core/bodies/models.ts";
import type { BodySpec, SkillChoices } from "../core/bodies/spec/body.ts";
import { isRefused, type Refused } from "../core/refusal.ts";
import type { EntryRule } from "../minds/catalog/catalog.ts";
import type { MindConfig } from "../minds/catalog/config.ts";
import type { GameContext } from "./context.ts";
import { characterLoadout } from "./model-loadouts.ts";

/**
 * **Who fights**, wherever a fight is: the character, by its name (`CHARACTERS`), and what this fight changes of it. Plain data.
 * How it looks is kept beside it and not in it, for looks change no fight.
 */
export interface Fighter {
  readonly character: string;
  /** Over its character's own. */
  readonly attributes: AttributeOverrides;
  /** In place of its character's own; null keeps those. */
  readonly skills: SkillChoices | null;
  readonly loadout: Loadout;
  /** The foot it keeps ahead; absent, its character's own or by what it holds (`frontOf`). */
  readonly front?: Side;
  readonly mind: MindConfig;
}

/** What a fighter's body is made of: all of it but its Mind. */
export type FighterBody = Omit<Fighter, "mind">;

/** A fighter's character resolved, and its body, armed. */
export interface MadeBody {
  readonly character: ResolvedCharacter;
  readonly spec: BodySpec;
}

/** The body model `fighter` is built on. */
export const fighterModel = (fighter: FighterBody): BodyModel => characterNamed(fighter.character).model;

/** The character `name` as a fighter with nothing changed, holding `loadout`, its own unless given, under the Mind it plays so. */
export function plainFighter(context: GameContext, name: string, loadout: Loadout = characterLoadout(name)): Fighter {
  const mind = context.defaultMind(characterNamed(name).model, loadout, name);
  return Object.freeze({ character: name, attributes: Object.freeze({}), skills: null, loadout, mind });
}

/** `fighter`'s body, or why there is none. */
export function fighterBody(fighter: FighterBody): MadeBody | Refused {
  const { character: name, attributes, skills, loadout, front } = fighter;
  const character = resolveCharacterChecked({
    model: fighterModel(fighter), character: name, attributes, ...skills ? { skills } : {}, ...front ? { front } : {},
  });
  if (isRefused(character)) return character;
  const spec = withLoadoutChecked(character.spec, loadout);
  return isRefused(spec) ? spec : { character, spec };
}

/** **`fighter`'s body and Mind as a fight of `entry`'s rules admits them**, or why it does not. */
export function admitFighter(context: GameContext, fighter: Fighter, entry: readonly EntryRule[]): MadeBody | Refused {
  const body = fighterBody(fighter);
  if (isRefused(body)) return body;
  const refused = context.catalog.stageRefusal(body.spec, fighter.mind, entry);
  const { left, right } = fighter.loadout;
  return refused === null ? body : { refused: `its Mind cannot play ${body.spec.model} carrying ${left},${right}: ${refused}` };
}
