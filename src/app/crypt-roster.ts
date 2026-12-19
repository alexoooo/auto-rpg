import type { AttributeOverrides } from "../core/bodies/character-attributes.ts";
import type { Loadout } from "../core/bodies/items/carried.ts";
import type { BodyModel } from "../core/bodies/models.ts";
import type { SkillChoices } from "../core/bodies/spec/body.ts";
import type { Appearance } from "../game/appearance/appearance.ts";
import type { Participant } from "../game/dungeon/run.ts";
import type { MindConfig } from "../minds/catalog/config.ts";

/** A snapshot of the start panel, shared by the scene and its worker through retries and new levels. */
export interface CryptRoster {
  readonly hero: BodyModel;
  readonly companions: readonly BodyModel[];
  readonly players: Readonly<Record<string, CryptPlayer>>;
}

interface CryptPlayer {
  readonly attributes: AttributeOverrides;
  readonly skills: SkillChoices | null;
  readonly loadout: Loadout;
  readonly mind: MindConfig;
  readonly appearance: Appearance;
}

/** Each party member has a slot. Enemies of one model share a template. */
export const enemySlot = (model: BodyModel): string => `enemy.${model}`;

export function cryptPlayers({ hero, companions, players }: CryptRoster) {
  const player = (who: Participant) => players[who.side === "party" ? who.id : enemySlot(who.model)]!;
  return {
    hero, companions,
    attributes: (who: Participant) => player(who).attributes,
    skills: (who: Participant) => player(who).skills,
    loadout: (who: Participant) => player(who).loadout,
    mind: (who: Participant) => player(who).mind,
    appearance: (who: Participant) => player(who).appearance,
  };
}
