import { readLoadout } from "../../../core/bodies/items/carried.ts";
import { modelCharacter, modelLabel, type BodyModel } from "../../../core/bodies/models.ts";
import type { Refused } from "../../../core/refusal.ts";
import { appearanceFor } from "../../../game/appearance/appearance.ts";
import { readAttributes } from "../../../game/attribute-link.ts";
import { ENCOUNTER_MODELS } from "../../../game/dungeon/encounters.ts";
import type { DungeonBattle } from "../../../game/dungeon/map.ts";
import { HERO_ID, MOST_COMPANIONS, partyIds } from "../../../game/dungeon/run.ts";
import { modelLoadout } from "../../../game/model-loadouts.ts";
import { readSkills } from "../../../game/skill-link.ts";
import { FIGHT_ENTRY, MINDS } from "../../catalog.ts";
import { enemySlot, type CryptRoster } from "../../crypt-roster.ts";
import { defaultControl, readMind, writeMind } from "../setup.ts";
import { playerPanel, type PlayerPanel } from "../ui/player-panel.ts";
import { PlayerSetup } from "../ui/player-setup.ts";

export const HEROES: readonly BodyModel[] = ["man", "woman"];
const PARTY = partyIds(MOST_COMPANIONS);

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
  show(hero: BodyModel, companions: readonly BodyModel[]): void {
    this.party = [hero, ...companions].map((model, i) => this.slot(PARTY[i]!, i === 0 ? "Hero" : `Companion ${i}`, model));
    const models = this.battle ? [this.battle.enemy.model] : ENCOUNTER_MODELS;
    const enemies = models.map(model => this.slot(enemySlot(model), "Enemies", model));
    const leader = this.party[0]!;
    if (leader.player.model() !== hero) {
      leader.player.pickCharacter(modelCharacter(hero));
      this.name(leader);
      this.selected = HERO_ID;
    }
    this.active = [...this.party, ...enemies];
    this.buttons.replaceChildren(...this.active.map(slot => slot.button));
    this.holder.replaceChildren(this.buttons, ...this.active.map(slot => slot.panel.choices));
    this.choose(this.active.find(slot => slot.id === this.selected) ?? leader);
  }

  private get companions(): BodyModel[] {
    return this.party.slice(1).map(slot => slot.player.model());
  }

  private name(slot: Slot): void {
    slot.button.textContent = `${slot.panel.label} · ${modelLabel(slot.player.model())}`;
  }

  private choose(chosen: Slot): void {
    this.selected = chosen.id;
    for (const slot of this.active) {
      slot.button.setAttribute("aria-pressed", String(slot === chosen));
      slot.panel.choices.hidden = slot !== chosen;
    }
  }

  private slot(id: string, label: string, model: BodyModel): Slot {
    const prior = this.slots.get(id);
    if (prior) return prior;
    const query = this.query;
    const party = PARTY.includes(id);
    const panel = playerPanel(label, (party ? HEROES : [model]).map(modelCharacter), modelCharacter(model));
    // The hero already has a character picker above the roster.
    if (id === HERO_ID) panel.characterField.hidden = true;
    const loadout = readLoadout(query.get(`${id}.loadout`) ?? "") ?? this.battle?.loadout ?? modelLoadout(model);
    const linked = query.get(`${id}.control`);
    const control = linked && Object.hasOwn(MINDS, linked) ? linked : defaultControl(model, loadout);
    const player = new PlayerSetup(panel, {
      appearance: appearanceFor(model, query.get(`${id}.appearance`)),
      attributes: readAttributes(query, id),
      skills: readSkills(query, id),
      loadout, control,
      mind: readMind(query.get(`${id}.mind`), MINDS) ?? MINDS[control]!.config,
    }, {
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
    const players = Object.fromEntries(this.active.map(({ id, player }) => {
      const character = player.characterConfig(player.character);
      return [id, {
        attributes: character.attributes, skills: character.skills ?? null, loadout: player.loadout(),
        mind: player.mind, appearance: player.appearance,
      }];
    }));
    return { hero: this.party[0]!.player.model(), companions: this.companions, players };
  }

  write(query: URLSearchParams): void {
    query.set("hero", this.party[0]!.player.model());
    query.set("companions", this.companions.join(","));
    for (const id of [...PARTY, ...ENCOUNTER_MODELS.map(enemySlot)]) {
      if (this.active.some(slot => slot.id === id)) continue;
      for (const key of [...query.keys()]) if (key.startsWith(`${id}.`)) query.delete(key);
    }
    for (const { id, player } of this.active) {
      player.write(query, id);
      query.set(`${id}.control`, player.control);
      if (player.appearance === "default") query.delete(`${id}.appearance`);
      else query.set(`${id}.appearance`, player.appearance);
      const mind = writeMind(player.mind);
      if (mind === writeMind(MINDS[player.control]!.config)) query.delete(`${id}.mind`);
      else query.set(`${id}.mind`, mind);
    }
  }
}
