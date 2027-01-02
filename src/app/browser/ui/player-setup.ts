import type { AttributeOverrides } from "../../../core/bodies/character-attributes.ts";
import { CARRIED, carriedName, loadoutKey, withLoadout, type Loadout } from "../../../core/bodies/items/carried.ts";
import {
  characterNamed, modelCharacter, modelHolding, modelHolds, resolveCharacterChecked, type BodyModel, type CharacterConfig,
} from "../../../core/bodies/models.ts";
import type { BodySpec, SkillChoices } from "../../../core/bodies/spec/body.ts";
import type { StoredKey } from "../../../core/data/store.ts";
import { isRefused } from "../../../core/refusal.ts";
import { garmentPicks, pickedFor, type PickedGarment } from "../../../game/appearance/models.ts";
import { isSide, SIDES, type Side } from "../../../core/bodies/bilateral.ts";
import { characterLoadout } from "../../../game/model-loadouts.ts";
import { fighterBody, type Fighter, type FighterBody } from "../../../game/fighter.ts";
import type { LinkedFighter } from "../../../game/fighter-link.ts";
import type { EntryRule } from "../../../minds/catalog/catalog.ts";
import type { MindConfig } from "../../../minds/catalog/config.ts";
import { walksStaggered } from "../../../skills/locomotion/walk/index.ts";
import { isPackage, PACKAGE, packageCheck, packageSettings, type PackageConfig } from "../../../minds/package/controller.ts";
import { loadPackages } from "../../package/named.ts";
import { MINDS, partOf, skillsFor, treeData, treeObeys } from "../../catalog.ts";
import { DUMMY, frontierFor, styleOf, type FrontierFighter } from "../../frontier.ts";
import { mindKey, mindOf } from "../../hub/facts.ts";
import type { PlayerPanel } from "./player-panel.ts";
import { CONTROLS, controlCharacter, controlsFor, defaultControl, mindFaults, writeFighter } from "../setup.ts";
import { addAI, aiFiles, aiName, aisFor } from "./ai-files.ts";
import { aiSettings } from "./ai-settings.ts";
import { attributeEditor } from "./attribute-editor.ts";
import { mindEditor } from "./mind-editor.ts";
import { skillEditor } from "./skill-editor.ts";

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

/** The screen supplies its rules and, in the Arena, a live portrait and a worker to preload the mind. */
interface PlayerHost {
  readonly entry: readonly EntryRule[];
  /** Ends with the screen. */
  readonly signal: AbortSignal;
  /** Scenario attributes overriding the controller's defaults, before the player's overrides. */
  readonly base: AttributeOverrides;
  readonly warm: ((keys: readonly StoredKey[]) => void) | null;
  readonly preview: ((name: string, character: CharacterConfig, garment: PickedGarment) => Promise<void>) | null;
  leads(): boolean;
}

/** One of a side's fighters as its picker lists it (`PlayerSetup.offer`): whether it is the one the side now is. */
interface Offer {
  readonly control: string;
  readonly fighter?: string;
  /** An AI from a file, by the file's name. */
  readonly file?: string;
  readonly name: string;
  readonly plays: boolean;
}

/** The value of the choice that opens an AI's file. */
const ADD = "add";

/** One player on either setup screen, from the pickers through the body and mind checks before play. */
export class PlayerSetup {
  /** The garment picked, its haircut or its design; undefined leaves it to chance (`garment`). */
  picked: PickedGarment;
  /** The garment chance gave, and the character it was drawn for; null before one is drawn. */
  private drawn: { readonly character: string; readonly garment: PickedGarment } | null = null;
  /** The player's attributes as last read from their panel, and its skills where its panel chose them. */
  attributes: AttributeOverrides;
  private skills: SkillChoices | undefined;

  private readonly host: PlayerHost;
  private readonly panel: PlayerPanel;
  private readonly garmentField = field("");
  private readonly garmentPicker = document.createElement("select");
  private readonly attributePanel;
  /** The controller's field and its picker. */
  private readonly controller = field("Controller");
  private readonly controlPicker = document.createElement("select");
  /** The controller the side plays (`Control`): what its picker shows, except while a file is chosen or an AI loads. */
  control: string;
  /** The AI from a file that is picked and still loading, by its file; the side plays what it did until then. */
  private loading: string | null = null;
  /** Opens a file of an AI, for the last choice of the controller's picker. */
  private readonly opener = document.createElement("input");
  /** What each hand holds, and the row the two pickers stand in. */
  private readonly hands: Record<Side, HTMLSelectElement>;
  private readonly equipment = document.createElement("div");
  /** The foot it keeps ahead, beside its hands, shown for a body that walks with one ahead (`walksStaggered`). */
  private readonly frontField = field("Front foot");
  private readonly frontPicker = document.createElement("select");
  /** The mind's tree (`mindEditor`), its preset's until changed, folded under "Mind". */
  private readonly settings = document.createElement("details");
  private readonly editor;
  /**
   * Said under the pickers: why an AI from a file cannot play the body, or what it says of it; and that a mind takes no orders
   * (`treeObeys`) where the person leads its side, so it plays as its own.
   */
  private readonly warning = document.createElement("p");
  private readonly skillPanel;
  /** What a player may set of an AI from a file, shown in place of the skills and the mind. */
  private readonly aiPanel = aiSettings((settings) => {
    const { config } = this.editor;
    if (!isPackage(config)) return;
    const next: PackageConfig = { ...config, settings };
    this.showSettings(next);
  });
  /** The attributes' base the panel shows, as text: the chosen mind's character (`controlCharacter`). */
  private shownBase = "{}";
  /** The character its fighters were last listed for, and what it holds; null before the first listing, which keeps the link's mind. */
  private listedFor: string | null = null;
  /** Whether the body can play the dummy (`DUMMY`), so it is listed. */
  private dummy = false;
  /** Whether the setup is built. Until then no portrait is drawn: the page draws each side's once it has opened. */
  private opened = false;

  /** `panel` with its pickers as `chosen` says, whose character its own picker already shows. */
  constructor(panel: PlayerPanel, chosen: Omit<LinkedFighter, "character" | "faults" | "unread">, host: PlayerHost) {
    this.host = host;
    this.panel = panel;
    this.picked = chosen.garment;
    this.skills = chosen.skills;
    this.attributes = chosen.attributes;
    const { select, choices, picks, label } = panel;

    picks.append(this.garmentField);

    this.attributePanel = attributeEditor({ model: this.model(), character: this.character, attributes: this.attributes }, {
      change: (draft, resolved) => {
        this.attributes = draft;
        if (resolved) {
          this.refresh();
          void this.drawPreview();
        }
      },
    });

    this.controlPicker.setAttribute("aria-label", `${label.toLowerCase()} controller`);
    this.control = chosen.control;
    this.opener.type = "file";
    this.opener.accept = ".txt";
    this.opener.hidden = true;
    this.controller.append(this.controlPicker);
    choices.append(this.opener);
    this.equipment.className = "contender-equipment";
    picks.append(this.equipment, this.controller);
    this.hands = { left: this.handPicker("left", chosen.loadout), right: this.handPicker("right", chosen.loadout) };
    this.frontPicker.setAttribute("aria-label", `${label.toLowerCase()} fighter's front foot`);
    this.frontPicker.append(option("", "Automatic"), option("left", "Left"), option("right", "Right"));
    this.frontPicker.value = chosen.front ?? "";
    this.frontField.append(this.frontPicker);
    this.equipment.append(this.frontField);

    const summary = document.createElement("summary");
    this.settings.className = "settings";
    summary.textContent = "Mind";
    this.warning.className = "mind-warning";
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
      onChange: () => this.nameControl(),
    });
    this.settings.append(summary, this.editor.element);
    choices.append(this.attributePanel.element, this.skillPanel.element, this.aiPanel.element, this.warning, this.settings);

    this.controlPicker.addEventListener("change", () => this.controlPicked());
    this.opener.addEventListener("change", () => void this.filePicked());
    aiFiles.addEventListener("change", () => this.showSettings(this.editor.config), { signal: host.signal });
    for (const hand of SIDES) {
      this.hands[hand].addEventListener("change", () => {
        this.hands[hand].blur();
        this.refresh();
      });
    }
    this.frontPicker.addEventListener("change", () => {
      this.frontPicker.blur();
      this.refresh();
    });
    this.refresh();
    select.addEventListener("change", () => this.pickCharacter(select.value));
    this.garmentPicker.addEventListener("change", () => this.garmentPicked());
    this.opened = true;
  }

  /** The character picked. */
  get character(): string {
    return this.panel.select.value;
  }

  /** The mind as its panel shows it. */
  get mind(): MindConfig {
    return this.editor.config;
  }

  /** The body the picked character is built on. */
  model(): BodyModel {
    return characterNamed(this.character).model;
  }

  /**
   * The garment `character` is shown in: the one picked where it can wear it, else one drawn by chance, the same until another
   * character is shown or the setup is shown again.
   */
  garment(character = this.character): PickedGarment {
    const picked = pickedFor(character, this.picked);
    if (picked !== undefined) return picked;
    if (this.drawn?.character !== character) {
      const choices = garmentPicks(character)?.choices ?? [];
      this.drawn = { character, garment: choices[Math.floor(Math.random() * choices.length)]?.value };
    }
    return this.drawn.garment;
  }

  /** What the hands hold, as their pickers stand. */
  loadout(): Loadout {
    return { left: this.hands.left.value as typeof CARRIED[number], right: this.hands.right.value as typeof CARRIED[number] };
  }

  /** Puts `loadout` in its hands, as a person picking it does. */
  hold(loadout: Loadout): void {
    for (const hand of SIDES) this.hands[hand].value = loadout[hand];
    this.refresh();
  }

  /** The foot chosen to be kept ahead; undefined where none is, or the body walks with none ahead. */
  private get front(): Side | undefined {
    const { value } = this.frontPicker;
    return isSide(value) ? value : undefined;
  }

  /** Saves the explicit choices for `character`, which can be redrawn in the Arena, under `scope` (`writeFighter`). */
  write(query: URLSearchParams, scope: string, character = this.character): void {
    const { attributes, skills, front, control, mind, picked } = this;
    writeFighter(query, scope, { character, attributes, skills, loadout: this.loadout(), front, control, mind, garment: picked });
  }

  /** The body the game builds for `character`: the chosen preset's attributes, the scenario's over them and the person's over both. */
  private body(character: string): FighterBody {
    const attributes = controlCharacter(this.control, { ...this.host.base, ...this.attributes });
    const { front } = this;
    return { character, attributes, skills: this.skills ?? null, loadout: this.loadout(), ...front ? { front } : {} };
  }

  /** The fighter the game fields: the picked character's body (`body`) under the mind its panel shows. */
  fighter(): Fighter {
    return { ...this.body(this.character), mind: this.mind };
  }

  /** The body of `character` as it and its portrait are resolved. */
  private characterConfig(character: string): CharacterConfig {
    const { attributes, skills, front } = this.body(character);
    return { model: characterNamed(character).model, character, attributes, ...skills ? { skills } : {}, ...front ? { front } : {} };
  }

  /** Validate the draft for the character about to play, which can be redrawn in the Arena. */
  problems(character: string): readonly string[] {
    const draft = this.attributePanel.read();
    if (!draft) return ["Correct the highlighted character attributes."];
    this.attributes = draft;
    const resolved = resolveCharacterChecked(this.characterConfig(character));
    if (isRefused(resolved)) return [resolved.refused];
    if (this.editor.faults.length) this.settings.open = true;
    return this.editor.faults;
  }

  /** Whether `character` can play the side's choices as they stand, its Mind among them. */
  canPlay(character: string): boolean {
    const made = fighterBody(this.body(character));
    return !isRefused(made) && mindFaults(this.mind, made.spec, { entry: this.host.entry }).length === 0;
  }

  /** Shows `character` with the side's choices as they stand: the setup after a bout. */
  show(character: string): void {
    this.panel.select.value = character;
    this.drawn = null;
    this.refresh();
    this.attributePanel.set({ model: characterNamed(character).model, character, attributes: this.attributes });
    this.skillPanel.set(character, this.skills);
    if (this.attributePanel.read() !== null) void this.drawPreview();
  }

  /** Draws the side's portrait: its character with its attributes, in its garment. */
  drawPreview(): Promise<void> {
    if (!this.opened || !this.host.preview) return Promise.resolve();
    const character = this.characterConfig(this.character);
    return this.host.preview(this.character, character, this.garment());
  }

  /**
   * Lists the side's fighters again as its mind now stands (`offer`): custom once it is changed. With it, the worker is
   * asked for the mind's data, and the warning is brought up to date.
   */
  nameControl(): void {
    this.host.warm?.(this.editor.faults.length ? [] : treeData(this.editor.config));
    this.offer();
    const mind = this.editor.config;
    const check = isPackage(mind) ? packageCheck(this.editorSpec(), mind) : null;
    if (check && isRefused(check)) this.warn(check.refused);
    else this.warn(check?.note ?? null, this.host.leads() && !treeObeys(mind) ? "Takes no orders" : null);
  }

  /** Says each of `words` under the pickers. */
  private warn(...words: readonly (string | null)[]): void {
    this.warning.textContent = words.flatMap((one) => one ? [`${one[0]!.toUpperCase()}${one.slice(1)}`] : []).join(". ");
    this.warning.hidden = this.warning.textContent === "";
  }

  /**
   * Lists the side's choices again for its character and what it holds: its garments, its
   * hands, its fighters and its mind's tree.
   */
  private refresh(): void {
    this.refreshGarments();
    const model = this.model();
    const holds = modelHolds(model);
    this.equipment.hidden = !holds;
    for (const hand of SIDES) {
      const picker = this.hands[hand];
      for (const one of picker.options) one.disabled = !holds && one.value !== "empty";
      if (!holds) picker.value = "empty";
    }
    const loadout = this.loadout();
    this.refreshFront();
    const previous = this.control;
    let choices: readonly string[];
    try {
      choices = controlsFor(model, loadout, { ...this.host.base, ...this.attributes });
    } catch {
      choices = controlsFor(model, loadout);
    }
    // The mind it plays stays while its character and what it holds do, the dummy on any that can play it; another starts on
    // its own default. One the link names stays whether the body can play it or not: its panel says why, and the bout is not played.
    const body = `${this.character} ${loadoutKey(loadout)}`;
    const packaged = previous === PACKAGE;
    const linked = this.listedFor === null && (packaged || Object.hasOwn(MINDS, previous));
    const kept = linked || (packaged || choices.includes(previous)) && (this.listedFor === body || previous === DUMMY);
    if (this.listedFor !== body) this.loading = null;
    this.listedFor = body;
    this.dummy = choices.includes(DUMMY);
    const control = kept ? previous : defaultControl(model, loadout, this.character);
    this.control = control;
    this.showSettings(control !== previous ? MINDS[control]!.config : this.editor.config);
  }

  /** Shows the front foot for a body that walks with one ahead (`walksStaggered`), and chooses none for another. */
  private refreshFront(): void {
    const staggered = walksStaggered(this.editorSpec());
    this.frontField.hidden = !staggered;
    if (!staggered) this.frontPicker.value = "";
  }

  /** The picker of what `hand` holds, in the equipment's row, showing `loadout`'s. */
  private handPicker(hand: Side, loadout: Loadout): HTMLSelectElement {
    const label = field(`${hand === "left" ? "Left" : "Right"} hand`);
    const picker = document.createElement("select");
    picker.setAttribute("aria-label", `${this.panel.label.toLowerCase()} fighter's ${hand} hand`);
    for (const value of CARRIED) picker.append(option(value, carriedName(value)));
    picker.value = loadout[hand];
    label.append(picker);
    this.equipment.append(label);
    return picker;
  }

  /** Lists the garments that can be picked for the character, chance first; the field is hidden where there are none. */
  private refreshGarments(): void {
    const picks = garmentPicks(this.character);
    this.garmentField.hidden = picks === null;
    if (!picks) return;
    this.garmentField.replaceChildren(picks.label, this.garmentPicker);
    this.garmentPicker.setAttribute("aria-label", `${this.panel.label.toLowerCase()} fighter's ${picks.label.toLowerCase()}`);
    this.garmentPicker.replaceChildren(option("", "Random"), ...picks.choices.map(({ value, name }) => option(value, name)));
    this.garmentPicker.value = pickedFor(this.character, this.picked) ?? "";
  }

  /** The body the mind's tree and the skills' offers are shown for: the side's character holding what its hands hold. */
  private editorSpec(): BodySpec {
    const resolved = resolveCharacterChecked(this.characterConfig(this.character));
    return isRefused(resolved) ? modelHolding(this.model(), this.loadout()) : withLoadout(resolved.spec, this.loadout());
  }

  /** Shows the chosen mind's character as the attributes' base (`controlCharacter`): a person's draft goes over it. */
  private based(): void {
    const base = controlCharacter(this.control, this.host.base);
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
    const spec = this.editorSpec();
    this.skillPanel.element.hidden = isPackage(config);
    this.aiPanel.show(isPackage(config) ? packageSettings(spec, config) : [], isPackage(config) ? config.settings : {});
    this.editor.set(config, spec);
    this.settings.hidden = partOf(config).fields.length === 0 && partOf(config).slots.length === 0;
    this.nameControl();
  }

  /** The hub's rated fighters for what the hands hold, on their body's own character: the one it played them on. */
  private rated(): readonly FrontierFighter[] {
    return this.character === modelCharacter(this.model()) ? frontierFor(this.model(), this.loadout()) : [];
  }

  /**
   * Lists the side's fighters, the weakest first, and selects the one it is: the dummy, the hub's rated ones for it
   * and what it holds (`rated`), each by its style's name and its rating, or the body's default where none is rated;
   * and, where its mind, skills or attributes are none of theirs, its own; then the AIs from files made for it and what it holds.
   */
  private offer(): void {
    const fallback = defaultControl(this.model(), this.loadout(), this.character);
    const { config } = this.editor;
    const playing = isPackage(config) ? config.file : null;
    const mind = mindKey(config);
    const key = (list: readonly string[]) => JSON.stringify([...list].sort());
    const offers = skillsFor(this.editorSpec());
    const offered = new Set(offers.flatMap((offer) => offer.variations.map((variation) => `${offer.skill}/${variation}`)));
    // A character holds skills its hands do not offer, a sword's with none held: they set no two apart here.
    const skillsKey = (skills: readonly string[]) => key(skills.filter((skill) => offered.has(skill)));
    const held = skillsKey(this.skills ?? characterNamed(this.character).skills);
    const attributes = key(Object.entries(this.attributes).map(String));
    const preset = (control: string, name: string): Offer => {
      const { config } = MINDS[control]!;
      return { control, name, plays: this.control === control && mindKey(config) === mind };
    };
    const rated = this.rated().map(({ fighter, label, rating, configuration: c }): Offer => {
      const config = mindOf(c)!;
      return {
        // A fighter of a mind of its own is listed under its body's default control, whose tree its own replaces when it is picked.
        control: typeof c.mind === "string" ? c.mind : fallback,
        fighter,
        name: `${styleOf(config) ?? label} · ${rating}`,
        plays: c.front === this.front && mindKey(config) === mind && skillsKey(c.skills) === held
          && key(Object.entries(c.attributes).map(String)) === attributes,
      };
    });
    const list = [...this.dummy ? [preset(DUMMY, CONTROLS[DUMMY]!)] : [], ...rated.length ? rated : [preset(fallback, "Default")]];
    if (playing === null && !list.some((one) => one.plays)) {
      const linked = preset(this.control, CONTROLS[this.control]!);
      list.push(linked.plays && this.control !== fallback ? linked : { ...linked, name: "Custom", plays: true });
    }
    const files = aisFor(this.model(), this.loadout());
    // One a link names is listed whatever it was made for.
    for (const file of playing === null || files.includes(playing) ? files : [...files, playing]) {
      list.push({ control: PACKAGE, file, name: aiName(file), plays: file === playing });
    }
    this.controlPicker.replaceChildren(...list.map(({ control, name, fighter, file }) => {
      const element = option(control, name);
      if (fighter) element.dataset.fighter = fighter;
      if (file) element.dataset.file = file;
      return element;
    }), option(ADD, "Add AI..."));
    const shown = list.findIndex((one) => one.plays);
    this.controlPicker.selectedIndex = shown;
    this.control = list[shown]!.control;
  }

  /**
   * Another controller is picked: its preset's tree is shown. A frontier fighter picked brings its
   * skills, front foot, attributes and mind, a preset's or its own.
   */
  private controlPicked(): void {
    this.controlPicker.blur();
    this.loading = null;
    if (this.controlPicker.value === ADD) {
      this.offer();
      this.opener.click();
      return;
    }
    const { fighter: picked, file } = this.controlPicker.selectedOptions[0]!.dataset;
    if (file) {
      void this.playFile(file);
      return;
    }
    this.control = this.controlPicker.value;
    const fighter = this.rated().find((one) => one.fighter === picked);
    if (fighter) {
      this.frontPicker.value = fighter.configuration.front ?? "";
      this.skills = Object.freeze([...fighter.configuration.skills]);
      this.skillPanel.set(this.character, this.skills);
      this.attributes = { ...fighter.configuration.attributes };
      this.attributePanel.set({ model: this.model(), character: this.character, attributes: this.attributes });
      this.refreshFront();
    }
    const own = fighter && typeof fighter.configuration.mind !== "string" ? fighter.configuration.mind : null;
    this.showSettings(own ?? MINDS[this.control]!.config);
    if (fighter) void this.drawPreview();
  }

  /** The AI from `file` is picked: its file is loaded, and it is the side's Mind. */
  private async playFile(file: string): Promise<void> {
    const config: PackageConfig = { kind: PACKAGE, file, settings: {} };
    this.loading = file;
    this.offer();
    try {
      await loadPackages(config);
      // Another may have been picked while it loaded.
      if (this.loading !== file) return;
      this.loading = null;
      this.control = PACKAGE;
      this.showSettings(config);
    } catch (error) { this.warn(error instanceof Error ? error.message : String(error)); }
  }

  /** A file is chosen: the AI in it is added, and picked. */
  private async filePicked(): Promise<void> {
    const chosen = this.opener.files?.[0];
    this.opener.value = "";
    if (!chosen) return;
    try {
      const added = await addAI(chosen, this.panel.choices);
      if (added === null) return;
      if (isRefused(added)) this.warn(added.refused);
      else await this.playFile(added);
    } catch (error) { this.warn(error instanceof Error ? error.message : String(error)); }
  }

  /**
   * Another character is picked: it starts from its own looks, skills and front foot, holding its own items where it has any, with the
   * side's attributes.
   */
  pickCharacter(character: string): void {
    this.panel.select.value = character;
    this.picked = undefined;
    this.attributePanel.set({ model: this.model(), character: this.character, attributes: this.attributes });
    this.skills = undefined;
    this.frontPicker.value = "";
    if (characterNamed(character).items !== undefined) {
      const own = characterLoadout(character);
      for (const hand of SIDES) this.hands[hand].value = own[hand];
    }
    this.refresh();
    this.skillPanel.set(this.character, undefined);
    this.panel.select.blur();
    if (this.attributePanel.read() !== null) void this.drawPreview();
  }

  /** Another garment is picked, or chance, which draws again: the portrait is drawn in it. */
  private garmentPicked(): void {
    this.picked = pickedFor(this.character, this.garmentPicker.value);
    this.drawn = null;
    this.garmentPicker.blur();
    void this.drawPreview();
  }
}
