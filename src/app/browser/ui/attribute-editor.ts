import { buttonInput as button } from "./inputs.ts";
import { type AttributeName, type AttributeOverrides } from "../../../core/bodies/character-attributes.ts";
import { CHARACTER_ATTRIBUTES } from "./character-attribute-info.ts";
import {
  characterDefaults, modelCharacter, resolveCharacterChecked, type CharacterConfig, type ResolvedCharacter,
} from "../../../core/bodies/models.ts";
import { isRefused } from "../../../core/refusal.ts";
import type { Control } from "./controls.ts";

/** An editor of a character's attributes (`attributeEditor`). */
export interface AttributeEditor extends Control {
  /** Validate and return a detached draft, or report its error before a page starts a new world. */
  read(): AttributeOverrides | null;
  /** Show another character or setup; explicit overrides belong to the supplied configuration. */
  set(character: CharacterConfig): void;
  /** Show the draft over `base`, the attributes it inherits before the character's own (a mind's, `MindPreset.character`). */
  setBase(base: AttributeOverrides): void;
}

/**
 * The same compact draft attribute editor for every character. Reset restores inheritance: the
 * base's value (`setBase`), else the character's.
 */
export function attributeEditor(character: CharacterConfig, options: {
  change?: (attributes: AttributeOverrides, resolved: ResolvedCharacter | null) => void;
  apply?: (attributes: AttributeOverrides) => void;
} = {}): AttributeEditor {
  const shownOf = ({ model, character: name = modelCharacter(model) }: CharacterConfig) => ({ model, character: name });
  let shown = shownOf(character);
  let draft: AttributeOverrides = { ...character.attributes };
  let base: AttributeOverrides = {};
  const element = document.createElement("details");
  const summary = document.createElement("summary");
  element.className = "attribute-editor";
  summary.textContent = "Attributes";
  element.append(summary);
  const fields = document.createElement("div");
  const error = document.createElement("p");
  fields.className = "attribute-fields";
  error.className = "attribute-error";
  error.setAttribute("role", "alert");
  const rows = new Map<AttributeName, { input: HTMLInputElement; reset: HTMLButtonElement }>();
  let apply: HTMLButtonElement | undefined;
  const validate = (): ResolvedCharacter | null => {
    const resolved = resolveCharacterChecked({ ...shown, attributes: { ...base, ...draft } });
    if (isRefused(resolved)) {
      error.textContent = resolved.refused;
      error.hidden = false;
      if (apply) apply.disabled = true;
      return null;
    }
    error.textContent = "";
    error.hidden = true;
    if (apply) apply.disabled = false;
    return resolved;
  };
  const refresh = () => {
    const defaults = characterDefaults(shown.character);
    for (const [name, row] of rows) {
      const value = draft[name] ?? base[name] ?? defaults[name];
      if (document.activeElement !== row.input) row.input.value = Number.isFinite(value) ? String(value) : "";
      row.reset.disabled = draft[name] === undefined;
    }
    validate();
  };
  const changed = () => {
    refresh();
    options.change?.(Object.freeze({ ...draft }), validate());
  };
  const update = (name: AttributeName, value: number | undefined) => {
    const next: Record<string, unknown> = { ...draft };
    if (value === undefined) delete next[name]; else next[name] = value;
    draft = next as AttributeOverrides;
    changed();
  };
  for (const name of Object.keys(CHARACTER_ATTRIBUTES) as AttributeName[]) {
    const info = CHARACTER_ATTRIBUTES[name];
    const row = document.createElement("div");
    const label = document.createElement("label");
    row.className = "attribute-field";
    const named = `${info.label}, ${info.unit}`;
    const text = document.createElement("span");
    text.textContent = named;
    const input = Object.assign(document.createElement("input"), { type: "number", step: "any", title: info.help });
    input.setAttribute("aria-label", named);
    input.addEventListener("input", () => update(name, input.valueAsNumber));
    input.addEventListener("change", () => input.blur());
    const reset = button("Reset", () => update(name, undefined));
    reset.setAttribute("aria-label", `Reset ${info.label}`);
    label.append(text, input);
    const value = () => draft[name] ?? base[name] ?? characterDefaults(shown.character)[name];
    const increment = (sign: number) => update(name, Number((value() + sign * info.step).toPrecision(12)));
    row.append(label, button("−", () => increment(-1)), button("+", () => increment(1)), reset);
    rows.set(name, { input, reset });
    fields.append(row);
  }
  element.append(fields, button("Reset all", () => {
    draft = {};
    changed();
  }), error);
  const read = (): AttributeOverrides | null => {
    if (!validate()) {
      element.open = true;
      return null;
    }
    return Object.freeze({ ...draft });
  };
  if (options.apply) {
    apply = button("Apply and restart", () => {
      const attributes = read();
      if (attributes) options.apply!(attributes);
    });
    element.append(apply);
  }
  // Controls over the canvas retain pointer release so the game's held buttons can clear.
  for (const event of ["pointerdown", "pointermove"]) element.addEventListener(event, e => e.stopPropagation());
  refresh();
  return { element, read, refresh,
    set(next) {
      shown = shownOf(next);
      draft = { ...next.attributes };
      refresh();
    },
    setBase(next) {
      base = { ...next };
      refresh();
    },
  };
}
