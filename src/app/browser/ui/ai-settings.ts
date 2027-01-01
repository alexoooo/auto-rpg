import type { PackageSetting, PackageSettings } from "../../../minds/package/format.ts";
import { heldSettings, mayHold, settingIn } from "../../../minds/package/settings.ts";
import { editorInput } from "./editor-inputs.ts";
import { buttonInput, selectInput } from "./inputs.ts";

interface AISettings {
  readonly element: HTMLElement;
  /** Shows what an AI offers, set as `settings` says; hidden where it offers nothing. */
  show(offered: readonly PackageSetting[], settings: PackageSettings): void;
}

/**
 * **What a player may set of an AI from a file**: each setting under its group, by the name the AI gives it, drawn as text and never
 * read. `change` hears the settings after each one a player makes.
 */
export function aiSettings(change: (settings: PackageSettings) => void): AISettings {
  const element = document.createElement("details");
  const summary = document.createElement("summary");
  const fields = document.createElement("div");
  element.className = "skill-editor";
  summary.textContent = "Settings";
  fields.className = "skill-fields";
  const reset = buttonInput("Reset all", () => change({}));
  reset.className = "skill-reset";
  element.append(summary, fields, reset);
  const opened = new Set<string>();

  /** The input of `setting`, which holds `value`; `write` takes what it is set to. */
  const inputOf = (setting: PackageSetting, value: unknown, write: (value: unknown) => void): HTMLElement => {
    switch (setting.kind) {
      case "switch": {
        const box = Object.assign(document.createElement("input"), { type: "checkbox", checked: value === true });
        box.addEventListener("change", () => write(box.checked));
        return box;
      }
      case "number": {
        const { least, most, step, unit, name } = setting;
        const set = (text: string) => write(text.trim() === "" ? null : Number(text));
        const input = editorInput(String(value), set, { disabled: false, numeric: true });
        Object.assign(input, { min: String(least), max: String(most), step: String(step) });
        input.setAttribute("aria-label", unit ? `${name}, ${unit}` : name);
        return input;
      }
      case "choice": return selectInput(setting.options.map(({ value, name }) => ({ value, text: name })), String(value), write);
    }
  };

  const groupOf = (name: string): HTMLDetailsElement => {
    const group = document.createElement("details");
    const heading = document.createElement("summary");
    group.className = "skill-group";
    group.open = opened.has(name);
    group.addEventListener("toggle", () => {
      if (group.open) opened.add(name);
      else opened.delete(name);
    });
    heading.textContent = name;
    group.append(heading);
    return group;
  };

  return {
    element,
    show(offered, settings) {
      const held = heldSettings(offered, settings);
      const groups = new Map<string, HTMLDetailsElement>();
      for (const setting of offered) {
        const group = groups.get(setting.group) ?? groupOf(setting.group);
        groups.set(setting.group, group);
        const row = document.createElement("label");
        const title = document.createElement("span");
        row.className = "skill-field";
        title.className = "skill-name";
        title.textContent = setting.name;
        row.append(title, inputOf(setting, settingIn(setting, held), (value) =>
          change(heldSettings(offered, mayHold(setting, value) ? { ...held, [setting.id]: value } : held))));
        group.append(row);
      }
      fields.replaceChildren(...groups.values());
      reset.disabled = Object.keys(held).length === 0;
      element.hidden = offered.length === 0;
    },
  };
}
