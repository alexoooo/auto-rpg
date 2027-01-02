import type { Refused } from "../../../core/refusal.ts";
import type { Loadout } from "../../../core/bodies/items/carried.ts";
import { characterNamed } from "../../../core/bodies/models.ts";
import type { PickedGarment } from "../../../game/appearance/models.ts";
import { HERO_CHARACTERS } from "../../../game/dungeon/actors.ts";
import type { DungeonBattle } from "../../../game/dungeon/map.ts";
import { HERO_ID } from "../../../game/dungeon/run.ts";
import type { Fighter } from "../../../game/fighter.ts";
import { linkedCharacter } from "../../../game/fighter-link.ts";
import { characterLoadout } from "../../../game/model-loadouts.ts";
import { FIGHT_ENTRY } from "../../catalog.ts";
import { readFighter } from "../setup.ts";
import { playerPanel } from "../ui/player-panel.ts";
import { PlayerSetup } from "../ui/player-setup.ts";

/** The hero `query` names, else the first. */
export function linkedHero(query: URLSearchParams): string {
  const named = linkedCharacter(query, HERO_ID, HERO_CHARACTERS[0]!);
  return HERO_CHARACTERS.includes(named) ? named : HERO_CHARACTERS[0]!;
}

/** The hero as the setup made it, and the garment picked for it beside it. */
export interface Hero {
  readonly fighter: Fighter;
  readonly garment: PickedGarment;
}

/** **The hero's choices**, under the pictures that choose its character. Who else is in a level is the level's to say. */
export class HeroSetup {
  /** Its panel. */
  readonly element: HTMLElement;
  /** Why the Mind the address carries could not be read; null where it could. */
  readonly unread: string | null;
  private readonly player: PlayerSetup;

  /** The hero `query` names, who starts a level of `battle` with what the battle gives its fighters. */
  constructor(query: URLSearchParams, battle: DungeonBattle | null, signal: AbortSignal) {
    const character = linkedHero(query);
    // A character that is no hero is not read at all, its hands and Mind with it.
    const named = linkedCharacter(query, HERO_ID, character) === character ? query : new URLSearchParams();
    const linked = readFighter(named, HERO_ID, { character, loadout: (name) => battle?.loadout ?? characterLoadout(name) });
    this.unread = linked.unread;
    const panel = playerPanel("Hero", HERO_CHARACTERS, character);
    // The pictures choose the character.
    panel.characterField.hidden = true;
    this.element = panel.choices;
    this.player = new PlayerSetup(panel, linked, { entry: FIGHT_ENTRY, signal, leads: () => true, warm: null, preview: null, base: {} });
  }

  /** Makes the hero `character`. */
  pick(character: string): void {
    if (this.player.character !== character) this.player.pickCharacter(character);
  }

  /** Puts `loadout` in the hero's hands. */
  arm(loadout: Loadout): void {
    this.player.hold(loadout);
  }

  read(): Hero | Refused {
    const { player } = this;
    const faults = player.problems(player.character);
    if (faults.length) return { refused: `${characterNamed(player.character).label}: ${faults.join("; ")}` };
    return { fighter: player.fighter(), garment: player.garment() };
  }

  write(query: URLSearchParams): void {
    this.player.write(query, HERO_ID);
  }
}
