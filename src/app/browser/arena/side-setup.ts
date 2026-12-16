/**
 * **One side's setup in the Arena** (`SideSetup`): the pickers on its card (character, appearance,
 * what each hand holds, controller) and its panel under the ring (attributes, skills, the mind's
 * notes and its tree), with what they have chosen. The page reads a side's choices as a bout
 * begins, and shows them again when it comes back to the setup.
 */
import type { AttributeOverrides } from "../../../core/bodies/character-attributes.ts";
import { CARRIED, carriedName, withLoadout, type Loadout } from "../../../core/bodies/items/carried.ts";
import {
  characterNamed, modelHolding, modelHolds, modelLabel, resolveCharacterChecked, type BodyModel, type CharacterConfig,
} from "../../../core/bodies/models.ts";
import type { BodySpec, SkillChoices } from "../../../core/bodies/spec/body.ts";
import type { DataKey } from "../../../core/data/store.ts";
import { isRefused } from "../../../core/refusal.ts";
import { appearanceFor, appearancesFor, type Appearance } from "../../../game/appearance/appearance.ts";
import { SIDES } from "../../../game/arena/duel.ts";
import type { ArenaSeat as Side } from "../../../game/arena/seat.ts";
import type { EntryRule } from "../../../minds/catalog/catalog.ts";
import type { MindConfig } from "../../../minds/catalog/config.ts";
import { GAME_MINDS, MINDS, partOf, skillsFor, treeData, treeObeys } from "../../catalog.ts";
import { frontierFor } from "../../frontier.ts";
import { contenderPortrait } from "../render/character-preview.ts";
import { CONTROLS, controlCharacter, controlName, controlsFor, defaultControl } from "../setup.ts";
import { attributeEditor } from "../ui/attribute-editor.ts";
import { mindEditor } from "../ui/mind-editor.ts";
import { notesOf, type NoteLevel } from "../ui/mind-notes.ts";
import { skillEditor } from "../ui/skill-editor.ts";
import type { Contender } from "./contenders.ts";

/** What a hand may hold, by name, as the pickers show it. */
const loadoutName = (loadout: Loadout): string => `Left: ${carriedName(loadout.left)}, right: ${carriedName(loadout.right)}`;

/** A note's level as a person reads it, for a character and loadout. */
function levelName(level: NoteLevel, model: BodyModel, loadout: Loadout): string {
  switch (level) {
    case "body-loadout": return `${modelLabel(model)}, ${loadoutName(loadout).toLowerCase()}`;
    case "body": return modelLabel(model);
    case "loadout": return loadoutName(loadout);
    case "mind": return "Any";
    default: {
      const never: never = level;
      throw new Error(`unknown note level ${never}`);
    }
  }
}

/** A field of the card: a label with `name` and nothing in it yet. */
function field(name: string): HTMLLabelElement {
  const made = document.createElement("label");
  made.className = "field";
  made.textContent = name;
  return made;
}

/** An option of a picker. */
function option(value: string, textContent: string): HTMLOptionElement {
  return Object.assign(document.createElement("option"), { value, textContent });
}

/** What a side's setup opens with: what the link chose for it. */
interface SideChoices {
  readonly appearance: Appearance;
  readonly attributes: AttributeOverrides;
  /** Its skills. Undefined is its character's own (`Character.skills`). */
  readonly skills: SkillChoices | undefined;
  /** Its controller: a mind preset's id. */
  readonly control: string;
  readonly loadout: Loadout;
  /** Its mind as the link carries it. */
  readonly mind: MindConfig;
}

/** What a side's setup asks of the page. */
export interface SideHost {
  /** Ends the listeners of the page. */
  readonly signal: AbortSignal;
  /** The entry rule the minds are checked by: a trial's own, or a fight's. */
  readonly entry: readonly EntryRule[];
  /** Whether the person leads `side`, as the page's Control picker stands. */
  leads(side: Side): boolean;
  /** Asks the world's worker for a mind's data ahead of the bout. */
  warm(side: Side, keys: readonly DataKey[]): void;
  /** Says that a portrait could not be drawn. */
  previewFailed(error: unknown): void;
  /** Says that a skin did not load, so its body is drawn as its plain shapes. */
  artMissed(): void;
}

export class SideSetup {
  readonly side: Side;
  /** The side's appearance, its attributes as last read from their panel, and its skills where its panel chose them. */
  appearance: Appearance;
  attributes: AttributeOverrides;
  skills: SkillChoices | undefined;

  private readonly host: SideHost;
  private readonly contender: Contender;
  private readonly showPortrait;
  private readonly appearanceField = field("");
  private readonly appearancePicker = document.createElement("select");
  private readonly attributePanel;
  /** The controller's field and its picker. */
  private readonly controller = field("Controller");
  private readonly controlPicker = document.createElement("select");
  /** What each hand holds, and the row the two pickers stand in. */
  private readonly hands: Record<Side, HTMLSelectElement>;
  private readonly equipment = document.createElement("div");
  /** The mind's tree (`mindEditor`), its preset's until changed, folded under "Mind". */
  private readonly settings = document.createElement("details");
  private readonly editor;
  /** Said under the pickers where the person leads a side whose mind takes no orders (`treeObeys`): its mind plays it as its own. */
  private readonly warning = document.createElement("p");
  /** The chosen mind's notes for this side's character and loadout (`notesOf`), the most particular first. */
  private readonly notes = document.createElement("p");
  private readonly skillPanel;
  /** The attributes' base the panel shows, as text: the chosen mind's character (`controlCharacter`). */
  private shownBase = "{}";
  /** Whether the minds have not been listed yet: the first listing keeps the link's mind, listed or not. */
  private fromLink = true;
  /** Whether the setup is built. Until then no portrait is drawn: the page draws each side's once it has opened. */
  private opened = false;

  constructor(side: Side, contender: Contender, chosen: SideChoices, host: SideHost) {
    this.side = side;
    this.host = host;
    this.contender = contender;
    // A character picked on the card before the setup was built starts from its own looks and skills.
    this.appearance = contender.changed ? "default" : chosen.appearance;
    this.skills = contender.changed ? undefined : chosen.skills;
    this.attributes = chosen.attributes;
    const { select, choices, picks } = contender;
    this.showPortrait = contenderPortrait(contender.portrait, host.signal, host.artMissed);

    const appearanceName = document.createElement("span");
    appearanceName.className = "field-name";
    appearanceName.textContent = "Appearance";
    this.appearancePicker.setAttribute("aria-label", `${side === "left" ? "Left" : "Right"} appearance`);
    this.refreshAppearance();
    this.appearanceField.append(appearanceName, this.appearancePicker);
    picks.append(this.appearanceField);

    this.attributePanel = attributeEditor({ model: this.model(), attributes: this.attributes }, {
      change: (draft, resolved) => {
        this.attributes = draft;
        if (resolved) {
          this.refresh();
          void this.drawPreview();
        }
      },
    });

    this.controlPicker.setAttribute("aria-label", `${side} controller`);
    for (const [value, name] of Object.entries(CONTROLS)) this.controlPicker.append(option(value, name));
    this.controlPicker.value = chosen.control;
    this.controller.append(this.controlPicker);
    this.equipment.className = "contender-equipment";
    picks.append(this.equipment, this.controller);
    this.hands = { left: this.handPicker("left", chosen.loadout), right: this.handPicker("right", chosen.loadout) };

    const summary = document.createElement("summary");
    this.settings.className = "settings";
    summary.textContent = "Mind";
    this.warning.className = "mind-notes";
    this.notes.className = "mind-notes";
    // What the body could choose, including variations it has not selected.
    this.skillPanel = skillEditor(select.value, this.skills, () => skillsFor(this.editorSpec()), {
      change: (next) => {
        this.skills = next;
        this.refresh();
      },
    });
    this.editor = mindEditor(chosen.mind, {
      spec: this.editorSpec(),
      entry: host.entry,
      onFault: "the bout is not played until it is fixed",
      onChange: () => this.nameControl(),
    });
    this.settings.append(summary, this.notes, this.editor.element);
    choices.append(this.attributePanel.element, this.skillPanel.element, this.warning, this.settings);
    this.showSettings(this.editor.config);

    this.controlPicker.addEventListener("change", () => this.controlPicked());
    for (const hand of SIDES) {
      this.hands[hand].addEventListener("change", () => {
        this.hands[hand].blur();
        this.refresh();
      });
    }
    this.refresh();
    select.addEventListener("change", () => this.characterPicked(), { signal: host.signal });
    this.appearancePicker.addEventListener("change", () => this.appearancePicked(), { signal: host.signal });
    this.opened = true;
  }

  /** The character picked. */
  get character(): string {
    return this.contender.select.value;
  }

  /** The controller picked: a mind preset's id. */
  get control(): string {
    return this.controlPicker.value;
  }

  /** The side's mind as its panel shows it, and why it cannot be played, if it cannot. */
  get mind(): MindConfig {
    return this.editor.config;
  }

  get faults(): readonly string[] {
    return this.editor.faults;
  }

  /** The body the picked character is built on. */
  model(): BodyModel {
    return characterNamed(this.character).model;
  }

  /** What the hands hold, as their pickers stand. */
  loadout(): Loadout {
    return { left: this.hands.left.value as typeof CARRIED[number], right: this.hands.right.value as typeof CARRIED[number] };
  }

  /** What the hands hold as a link writes it: the left hand's, then the right's. */
  loadoutParam(): string {
    return SIDES.map((hand) => this.hands[hand].value).join(",");
  }

  /**
   * The side's character config: `character`, its attributes over those of `control`'s
   * character, and its skills where its panel chose them.
   */
  characterConfig(character: string, control: string): CharacterConfig {
    return {
      model: characterNamed(character).model,
      character,
      attributes: controlCharacter(control, this.attributes),
      ...(this.skills ? { skills: this.skills } : {}),
    };
  }

  /** Reads the attributes' panel into `attributes`. False where the panel's draft is not valid, which the panel says. */
  takeDraft(): boolean {
    const draft = this.attributePanel.read();
    if (!draft) return false;
    this.attributes = draft;
    return true;
  }

  /** The attributes as their panel stands, or null where its draft is not valid. */
  draft(): AttributeOverrides | null {
    return this.attributePanel.read();
  }

  /** Shows `character` with the side's choices as they stand: the setup after a bout. */
  show(character: string): void {
    this.contender.select.value = character;
    this.refresh();
    this.attributePanel.set({ model: characterNamed(character).model, attributes: this.attributes });
    this.skillPanel.set(character, this.skills);
    if (this.attributePanel.read() !== null) void this.drawPreview();
  }

  /** Draws the side's portrait: its character with its attributes, in its appearance. */
  drawPreview(): Promise<void> {
    if (!this.opened) return Promise.resolve();
    const character = { model: this.model(), attributes: controlCharacter(this.control, this.attributes) };
    return this.showPortrait(this.character, character, this.appearance).catch(this.host.previewFailed);
  }

  /**
   * Names the chosen preset as the mind now stands (`controlName`): custom once it is changed, a
   * frontier fighter by its own name till then. With it, the worker is asked for the mind's data,
   * and the warning and the notes are brought up to date.
   */
  nameControl(): void {
    const model = this.model();
    const holds = this.loadout();
    this.host.warm(this.side, this.editor.faults.length ? [] : treeData(this.editor.config));
    for (const one of this.controlPicker.options) {
      const named = one.selected ? controlName(one.value, this.editor.config) : CONTROLS[one.value]!;
      one.textContent = named === CONTROLS[one.value] ? one.dataset.label ?? named : named;
    }
    const takesNone = this.host.leads(this.side) && !treeObeys(this.editor.config);
    this.warning.textContent = takesNone ? "Takes no orders: it fights on its own while you lead its side" : "";
    this.warning.hidden = this.warning.textContent === "";
    const all = notesOf(this.control, model, holds).map(({ level, note }) => `${levelName(level, model, holds)}: ${note}`);
    this.notes.replaceChildren(...all.map((textContent) => Object.assign(document.createElement("span"), { textContent })));
    this.notes.hidden = all.length === 0;
  }

  /**
   * Lists the side's choices again for its character and what it holds: its appearances, its
   * hands, the minds it can carry out (`controlsFor`), the frontier's fighters where the hub has
   * them, and its mind's tree.
   */
  refresh(): void {
    this.refreshAppearance();
    this.contender.paint();
    const model = this.model();
    const holds = modelHolds(model);
    this.equipment.hidden = !holds;
    for (const hand of SIDES) {
      const picker = this.hands[hand];
      for (const one of picker.options) one.disabled = !holds && one.value !== "empty";
      if (!holds) picker.value = "empty";
    }
    const loadout = this.loadout();
    const previous = this.control;
    let choices: readonly string[];
    try {
      choices = controlsFor(model, loadout, this.attributes);
    } catch {
      choices = controlsFor(model, loadout);
    }
    // The menu lists the game's own minds (`GAME_MINDS`), and the one the link chose if it is another,
    // listed or not: its panel says why the body cannot play it, and the bout is not played.
    const listed = choices.filter((value) => GAME_MINDS.has(value) || value === previous);
    if (this.fromLink && !listed.includes(previous) && Object.hasOwn(MINDS, previous)) listed.push(previous);
    this.fromLink = false;
    this.controlPicker.replaceChildren(...listed.map((value) => option(value, CONTROLS[value]!)));
    this.controller.hidden = listed.length < 2;
    const fallback = defaultControl(model, loadout);
    const preferred = listed.includes(fallback) ? fallback : listed[0]!;
    this.controlPicker.value = listed.includes(previous) ? previous : preferred;
    this.offerFrontier();
    this.showSettings(this.control !== previous ? MINDS[this.control]!.config : this.editor.config);
  }

  /** The picker of what `hand` holds, in the equipment's row, showing `loadout`'s. */
  private handPicker(hand: Side, loadout: Loadout): HTMLSelectElement {
    const label = field(`${hand === "left" ? "Left" : "Right"} hand`);
    const picker = document.createElement("select");
    picker.setAttribute("aria-label", `${this.side} fighter's ${hand} hand`);
    for (const value of CARRIED) picker.append(option(value, carriedName(value)));
    picker.value = loadout[hand];
    label.append(picker);
    this.equipment.append(label);
    return picker;
  }

  /** Lists the character's appearances, the side's shown; the field is hidden where there is one only. */
  private refreshAppearance(): void {
    const model = this.model();
    const choices = appearancesFor(model);
    this.appearancePicker.replaceChildren(...choices.map((row) => option(row.id, row.name)));
    this.appearancePicker.value = appearanceFor(model, this.appearance);
    this.appearanceField.hidden = choices.length < 2;
  }

  /** The body the mind's tree and the skills' offers are shown for: the side's character holding what its hands hold. */
  private editorSpec(): BodySpec {
    const resolved = resolveCharacterChecked(this.characterConfig(this.character, this.control));
    return isRefused(resolved) ? modelHolding(this.model(), this.loadout()) : withLoadout(resolved.spec, this.loadout());
  }

  /** Shows the chosen mind's character as the attributes' base (`controlCharacter`): a person's draft goes over it. */
  private based(): void {
    const base = MINDS[this.control]!.character ?? {};
    const key = JSON.stringify(base);
    if (key === this.shownBase) return;
    this.shownBase = key;
    this.attributePanel.setBase(base);
    if (this.attributePanel.read() !== null) void this.drawPreview();
  }

  /** Shows `config` as the side's mind: its tree, with the attributes' base, the skills' offers and the controller's name. */
  private showSettings(config: MindConfig): void {
    this.based();
    this.skillPanel.refresh();
    this.editor.set(config, this.editorSpec());
    this.settings.hidden = partOf(config).fields.length === 0 && partOf(config).slots.length === 0;
    this.nameControl();
  }

  /**
   * List the hub's rated fighters first (`frontierFor`), followed by compatible presets the
   * frontier does not offer and the side's current configuration if it differs.
   */
  private offerFrontier(): void {
    const front = frontierFor(this.model(), this.loadout());
    if (front.length === 0) return;
    const preset = this.control;
    const key = (list: readonly string[]) => JSON.stringify([...list].sort());
    const offers = skillsFor(this.editorSpec());
    const offered = new Set(offers.flatMap((offer) => offer.variations.map((variation) => `${offer.skill}/${variation}`)));
    const skillsKey = key((this.skills ?? characterNamed(this.character).skills).filter((skill) => offered.has(skill)));
    const labelled = (value: string, label: string, fighter?: string) => {
      const element = option(value, label);
      element.dataset.label = label;
      if (fighter) element.dataset.fighter = fighter;
      return element;
    };
    const options = front.map((one) => {
      return labelled(one.configuration.mind, `${one.label} · ${one.rating} · ${one.compute.toFixed(1)}× no-op`, one.fighter);
    });
    const attributes = key(Object.entries(this.attributes).map(String));
    const at = front.findIndex(({ configuration: c }) => {
      return c.mind === preset && key(c.skills) === skillsKey && key(Object.entries(c.attributes).map(String)) === attributes;
    });
    for (const entry of Array.from(this.controlPicker.options)) {
      if (!entry.dataset.fighter && entry.value !== preset && !options.some(one => one.value === entry.value))
        options.push(labelled(entry.value, CONTROLS[entry.value]!));
    }
    if (at < 0) options.push(labelled(preset, CONTROLS[preset]!));
    this.controlPicker.replaceChildren(...options);
    this.controlPicker.selectedIndex = at < 0 ? options.length - 1 : at;
    this.controller.hidden = false;
  }

  /** Another controller is picked: its preset's tree is shown. A frontier fighter picked brings its skills and attributes with its mind. */
  private controlPicked(): void {
    this.controlPicker.blur();
    const picked = this.controlPicker.selectedOptions[0]?.dataset.fighter;
    const fighter = frontierFor(this.model(), this.loadout()).find((one) => one.fighter === picked);
    if (fighter) {
      this.skills = Object.freeze([...fighter.configuration.skills]);
      this.skillPanel.set(this.character, this.skills);
      this.attributes = { ...fighter.configuration.attributes };
      this.attributePanel.set({ model: this.model(), attributes: this.attributes });
      this.offerFrontier();
    }
    this.showSettings(MINDS[this.control]!.config);
  }

  /** Another character is picked: it starts from its own looks and skills, with the side's attributes. */
  private characterPicked(): void {
    this.appearance = "default";
    this.attributePanel.set({ model: this.model(), attributes: this.attributes });
    this.skills = undefined;
    this.refresh();
    this.skillPanel.set(this.character, undefined);
    this.contender.select.blur();
    if (this.attributePanel.read() !== null) void this.drawPreview();
  }

  /** Another appearance is picked: the portrait is drawn in it. */
  private appearancePicked(): void {
    this.appearance = appearanceFor(this.model(), this.appearancePicker.value);
    this.appearancePicker.blur();
    void this.drawPreview();
  }
}
