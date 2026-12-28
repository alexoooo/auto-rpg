import { characterNamed, CHARACTERS, modelCharacter, type BodyModel } from "../../../core/bodies/models.ts";
import type { Refused } from "../../../core/refusal.ts";
import type { Appearance } from "../../../game/appearance/appearance.ts";
import { HEROES } from "../../../game/dungeon/actors.ts";
import { ENCOUNTER_MODELS } from "../../../game/dungeon/encounters.ts";
import type { DungeonBattle, DungeonMap } from "../../../game/dungeon/map.ts";
import { HERO_ID, MOST_COMPANIONS, partyIds, runParticipants, spawnModel, type RunFighters } from "../../../game/dungeon/run.ts";
import type { Fighter } from "../../../game/fighter.ts";
import { linkedCharacter, namesFighter } from "../../../game/fighter-link.ts";
import { characterLoadout } from "../../../game/model-loadouts.ts";
import { FIGHT_ENTRY } from "../../catalog.ts";
import { readFighter } from "../setup.ts";
import { playerPanel, type PlayerPanel } from "../ui/player-panel.ts";
import { PlayerSetup } from "../ui/player-setup.ts";

const PARTY = partyIds(MOST_COMPANIONS);

/** The slot of the enemies that are bodies of `model`: they share one fighter. */
const enemySlot = (model: BodyModel): string => `enemy.${model}`;

/** The characters a party can be of: those on its bodies (`HEROES`). */
export const HERO_CHARACTERS: readonly string[] =
  Object.freeze(CHARACTERS.filter((name) => HEROES.includes(characterNamed(name).model)));

/** The characters `query` names for the companions, one after another from the first; one that is none of a party's is a Warrior. */
export function linkedCompanions(query: URLSearchParams): string[] {
  const ids = PARTY.slice(1);
  const end = ids.findIndex((id) => !namesFighter(query, id));
  return ids.slice(0, end < 0 ? ids.length : end).map((id) => partyCharacter(query, id));
}

/** The character of a party `query` names for `id`, else the first. */
export function partyCharacter(query: URLSearchParams, id: string): string {
  const named = linkedCharacter(query, id, HERO_CHARACTERS[0]!);
  return HERO_CHARACTERS.includes(named) ? named : HERO_CHARACTERS[0]!;
}

/** A fighter as the start panel made it, and its look beside it. */
interface Fielding {
  readonly fighter: Fighter;
  readonly appearance: Appearance;
}

/** **What the start panel chose**, for every level it starts: its party, and the fighter each body that waits in a level is. */
export interface CryptRoster {
  readonly party: readonly Fielding[];
  readonly enemies: ReadonlyMap<BodyModel, Fielding>;
}

/** Whom `roster` fields on `map`, and each one's look by its id. */
export function rosterOn(
  map: DungeonMap, { party, enemies }: CryptRoster,
): { fighters: RunFighters; looks: ReadonlyMap<string, Appearance> } {
  const waiting = map.spawns.map((_, i) => enemies.get(spawnModel(map, i))!);
  const fighters = { party: party.map(({ fighter }) => fighter), enemies: waiting.map(({ fighter }) => fighter) };
  const fielded = [...party, ...waiting];
  return { fighters, looks: new Map(runParticipants(fighters).map(({ id }, i) => [id, fielded[i]!.appearance])) };
}

interface Slot {
  readonly id: string;
  readonly button: HTMLButtonElement;
  readonly panel: PlayerPanel;
  readonly player: PlayerSetup;
}

/** A player for each party slot and encounter model. A companion keeps its edits while out of the party. */
export class RunPlayers {
  private readonly slots = new Map<string, Slot>();
  private readonly query: URLSearchParams;
  readonly battle: DungeonBattle | null;
  /** Why each Mind the address carries that could not be read could not. */
  readonly unread: string[] = [];
  private readonly holder: HTMLElement;
  private readonly buttons = document.createElement("div");
  private party: Slot[] = [];
  private active: Slot[] = [];
  private selected = HERO_ID;

  constructor(holder: HTMLElement, query: URLSearchParams, battle: DungeonBattle | null) {
    this.holder = holder;
    this.query = query;
    this.battle = battle;
    this.buttons.className = "roster";
  }

  /** The portraits choose the hero. Each companion starts on the next hero in turn unless the link chose it. */
  show(hero: string, companions: readonly string[]): void {
    this.party = [hero, ...companions].map((character, i) =>
      this.slot(PARTY[i]!, i === 0 ? "Hero" : `Companion ${i}`, character, HERO_CHARACTERS));
    const models = this.battle ? [this.battle.enemy.model] : ENCOUNTER_MODELS;
    const enemies = models.map(model => this.slot(enemySlot(model), "Enemies", modelCharacter(model),
      CHARACTERS.filter((name) => characterNamed(name).model === model)));
    const leader = this.party[0]!;
    if (leader.player.character !== hero) {
      leader.player.pickCharacter(hero);
      this.name(leader);
      this.selected = HERO_ID;
    }
    this.active = [...this.party, ...enemies];
    this.buttons.replaceChildren(...this.active.map(slot => slot.button));
    this.holder.replaceChildren(this.buttons, ...this.active.map(slot => slot.panel.choices));
    this.choose(this.active.find(slot => slot.id === this.selected) ?? leader);
  }

  private name(slot: Slot): void {
    slot.button.textContent = `${slot.panel.label} · ${characterNamed(slot.player.character).label}`;
  }

  private choose(chosen: Slot): void {
    this.selected = chosen.id;
    for (const slot of this.active) {
      slot.button.setAttribute("aria-pressed", String(slot === chosen));
      slot.panel.choices.hidden = slot !== chosen;
    }
  }

  /** The slot `id`, made when first asked: `character` unless the address names another of `offered`. */
  private slot(id: string, label: string, character: string, offered: readonly string[]): Slot {
    const prior = this.slots.get(id);
    if (prior) return prior;
    const party = PARTY.includes(id);
    // A character the slot does not offer is not read at all, its hands and Mind with it.
    const query = offered.includes(linkedCharacter(this.query, id, character)) ? this.query : new URLSearchParams();
    const linked = readFighter(query, id, { character, loadout: (name) => this.battle?.loadout ?? characterLoadout(name) });
    if (linked.unread) this.unread.push(linked.unread);
    const panel = playerPanel(label, offered, linked.character);
    // The hero already has a character picker above the roster.
    if (id === HERO_ID) panel.characterField.hidden = true;
    const player = new PlayerSetup(panel, linked, {
      entry: FIGHT_ENTRY, leads: () => party, warm: null, preview: null,
      base: !party && this.battle ? this.battle.enemy.attributes : {},
    });
    const button = document.createElement("button");
    const slot = { id, button, panel, player };
    panel.choices.id = `player-${id}`;
    button.type = "button";
    button.setAttribute("aria-controls", panel.choices.id);
    button.addEventListener("click", () => this.choose(slot));
    panel.select.addEventListener("change", () => this.name(slot));
    this.name(slot);
    this.slots.set(id, slot);
    return slot;
  }

  read(): CryptRoster | Refused {
    for (const slot of this.active) {
      const faults = slot.player.problems(slot.player.character);
      if (faults.length) {
        this.choose(slot);
        return { refused: `${slot.button.textContent}: ${faults.join("; ")}` };
      }
    }
    const fielding = ({ player }: Slot): Fielding => ({ fighter: player.fighter(), appearance: player.appearance });
    const enemies = this.active.filter((slot) => !this.party.includes(slot));
    return { party: this.party.map(fielding), enemies: new Map(enemies.map((slot) => [slot.player.model(), fielding(slot)])) };
  }

  write(query: URLSearchParams): void {
    for (const id of [...PARTY, ...ENCOUNTER_MODELS.map(enemySlot)]) {
      if (this.active.some(slot => slot.id === id)) continue;
      for (const key of [...query.keys()]) if (key.startsWith(`${id}.`)) query.delete(key);
    }
    for (const { id, player } of this.active) player.write(query, id);
  }
}
