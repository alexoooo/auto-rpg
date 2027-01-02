import "./control-mode.css";
import { NO_LEAD, type PlayerLead } from "../../../minds/command/senses.ts";
import { svgIcon } from "../dom.ts";
import { entries, toggle, type Named } from "./controls.ts";
import { keepPointer } from "./game-hud.ts";

/** Who leads a fighter: whether it goes on by itself where its person tells it nothing (`auto`), and whether they aim it (`aims`). */
interface ControlTerms {
  readonly auto: boolean;
  readonly aims: boolean;
}

/** **The ways to lead a fighter**, each an answer to who walks it and who aims it, the default first. */
const TERMS = Object.freeze({
  auto: { auto: true, aims: false },
  lead: { auto: false, aims: false },
  "twin-stick": { auto: false, aims: true },
  aim: { auto: true, aims: true },
} satisfies Record<string, ControlTerms>);
export type ControlMode = keyof typeof TERMS;
const MODES = Object.keys(TERMS) as ControlMode[];
const NAMED: Named<ControlMode> = {
  auto: { name: "Auto", title: "T" },
  lead: { name: "Lead" },
  "twin-stick": { name: "Twin-stick" },
  aim: { name: "Aim" },
};

/** What the person last led with. */
export type ControlSource = "mouse" | "keys" | "touch";
const SOURCES: Readonly<Record<ControlSource | "auto", { readonly name: string; readonly icon: string }>> = {
  auto: { name: "By itself", icon: "M11 2h2v3h5a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h5ZM7 "
    + "9v4h3V9ZM14 9v4h3V9ZM8 15v2h8v-2ZM1 10h2v5H1ZM21 10h2v5h-2Z" },
  mouse: { name: "Mouse", icon: "M11 2v8H5V8a6 6 0 0 1 6-6ZM13 2a6 6 0 0 1 6 6v2h-6ZM5 12h14v4a7 7 0 0 1-14 0Z" },
  keys: { name: "Keys", icon: "M9 3h6v6H9ZM2 11h6v6H2ZM9 11h6v6H9ZM16 11h6v6h-6Z" },
  touch: { name: "Touch", icon: "M9 11V4a2 2 0 0 1 4 0v6l6 1.5a2 2 0 0 1 1.5 2.3L19.5 19a4 4 0 0 1-4 3H12a4 4 0 0 "
    + "1-3.3-1.700L4 14l1.2-1.2a1.5 1.5 0 0 1 2-.1Z" },
};

/** Where the browser keeps the way. */
const STORAGE = "auto-rpg-control-v1";

/** The game's one way of leading a fighter, kept by the browser between visits: every screen leads by it. */
class Control {
  private readonly watchers = new Set<() => void>();
  private chosen: ControlMode = "auto";
  /** The way the key that turns `auto` off goes back to. */
  private byHand: ControlMode = "lead";

  constructor() {
    try {
      this.chosen = MODES.find(mode => mode === localStorage.getItem(STORAGE)) ?? this.chosen;
    } catch { /* Storage is optional. */ }
    if (this.chosen !== "auto") this.byHand = this.chosen;
  }

  get mode(): ControlMode { return this.chosen; }
  get terms(): ControlTerms { return TERMS[this.chosen]; }
  /** The live input of a person who touches nothing. */
  get rest(): PlayerLead { return { ...NO_LEAD, auto: this.terms.auto }; }

  /** Leads by `mode` from now on. */
  choose(mode: ControlMode): void {
    this.chosen = mode;
    if (mode !== "auto") this.byHand = mode;
    try {
      localStorage.setItem(STORAGE, mode);
    } catch { /* Storage is optional. */ }
    for (const watcher of this.watchers) watcher();
  }

  /** Lets it go by itself, or takes it back the way it was last led. */
  toggleAuto(): void { this.choose(this.chosen === "auto" ? this.byHand : "auto"); }

  /** Calls `watcher` at each change, until `signal` ends. */
  watch(watcher: () => void, signal: AbortSignal): void {
    this.watchers.add(watcher);
    signal.addEventListener("abort", () => this.watchers.delete(watcher), { once: true });
  }
}

export const control = new Control();

/**
 * **The control bar**: a button for each way to lead a fighter, the one chosen pressed, and who leads it now.
 * Its key, T, lets the fighter go by itself and takes it back. Hidden where the person leads nobody.
 */
export class ControlBar {
  readonly element = Object.assign(document.createElement("div"), { className: "hud-control", hidden: true });
  private readonly source = document.createElement("span");
  private shown: ControlSource | "auto" | null = null;

  constructor(signal: AbortSignal) {
    const buttons = entries(MODES, NAMED).map(({ value, name, title }) =>
      toggle(name, () => control.mode === value, () => control.choose(value), title));
    control.watch(() => { for (const button of buttons) button.refresh(); }, signal);
    this.element.setAttribute("role", "group");
    this.element.setAttribute("aria-label", "Control");
    this.source.className = "hud-source";
    this.source.setAttribute("role", "img");
    this.element.append(this.source, ...buttons.map(({ element }) => element));
    keepPointer(this.element);
    this.show("auto");
    window.addEventListener("keydown", event => {
      if (event.code !== "KeyT" || event.repeat || event.ctrlKey || event.metaKey || event.altKey || this.element.hidden
        || event.target instanceof HTMLElement && event.target.matches("input, select, textarea, [contenteditable]")) return;
      control.toggleAuto();
    }, { signal });
  }

  /** Shows `source` as who leads the fighter now. */
  show(source: ControlSource | "auto"): void {
    if (this.shown === source) return;
    this.shown = source;
    const { name, icon } = SOURCES[source];
    this.source.replaceChildren(svgIcon(icon));
    this.source.title = name;
    this.source.setAttribute("aria-label", name);
  }
}
