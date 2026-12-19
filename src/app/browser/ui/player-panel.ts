import "./player-panel.css";
import { characterNamed } from "../../../core/bodies/models.ts";

/** The character picker can open before the full player editor loads. */
export interface PlayerPanel {
  readonly label: string;
  readonly choices: HTMLElement;
  readonly picks: HTMLElement;
  readonly characterField: HTMLLabelElement;
  readonly select: HTMLSelectElement;
}

export function playerPanel(label: string, characters: readonly string[], selected: string): PlayerPanel {
  const choices = document.createElement("div");
  const picks = document.createElement("div");
  choices.className = "contender-choices";
  picks.className = "contender-picks";
  const field = document.createElement("label");
  const name = document.createElement("span");
  const select = document.createElement("select");
  field.className = "field";
  name.className = "field-name";
  name.textContent = "Character";
  select.setAttribute("aria-label", `${label} character`);
  for (const character of characters) select.append(new Option(characterNamed(character).label, character));
  select.value = selected;
  field.hidden = characters.length === 1;
  field.append(name, select);
  picks.append(field);
  choices.append(picks);
  return { label, choices, picks, characterField: field, select };
}
