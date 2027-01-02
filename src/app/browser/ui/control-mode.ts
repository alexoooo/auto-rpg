import "./control-mode.css";
import { NO_LEAD, type PlayerLead } from "../../../minds/command/senses.ts";
import { svgIcon } from "../dom.ts";
import { entries, toggle, type Named } from "./controls.ts";
import { floatingPanel } from "./floating-panel.ts";

/** Who leads a fighter: whether it goes on by itself where its person tells it nothing (`auto`), and whether they aim it (`aims`). */
interface ControlTerms {
  readonly auto: boolean;
  readonly aims: boolean;
}

/** **The ways to lead a fighter**, each an answer to who walks it and who aims it, the default first. */
const TERMS = Object.freeze({
  auto: { auto: true, aims: false },
  lead: { auto: false, aims: false },
  aim: { auto: true, aims: true },
  "twin-stick": { auto: false, aims: true },
} satisfies Record<string, ControlTerms>);
export type ControlMode = keyof typeof TERMS;
const MODES = Object.keys(TERMS) as ControlMode[];
const NAMED: Named<ControlMode> = {
  auto: { name: "Auto", title: "The fighter walks and fights by itself. Click or steer to take over. (T)" },
  lead: { name: "You move", title: "Click, or steer with WASD, to send the fighter. It faces and strikes by itself." },
  aim: { name: "You fight", title: "Point to face, hold the left button to strike. The fighter walks by itself." },
  "twin-stick": { name: "Manual", title: "Walk with WASD, point to face, hold the left button to strike." },
};

/** What the person last led with. */
export type ControlSource = "mouse" | "keys" | "touch";
const SOURCES: Readonly<Record<ControlSource | "auto", { readonly name: string; readonly icon: string }>> = {
  auto: { name: "the fighter itself", icon: "M11 2h2v3h5a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h5ZM7 "
    + "9v4h3V9ZM14 9v4h3V9ZM8 15v2h8v-2ZM1 10h2v5H1ZM21 10h2v5h-2Z" },
  mouse: { name: "the mouse", icon: "M11 2v8H5V8a6 6 0 0 1 6-6ZM13 2a6 6 0 0 1 6 6v2h-6ZM5 12h14v4a7 7 0 0 1-14 0Z" },
  keys: { name: "the keys", icon: "M9 3h6v6H9ZM2 11h6v6H2ZM9 11h6v6H9ZM16 11h6v6h-6Z" },
  touch: { name: "touch", icon: "M9 11V4a2 2 0 0 1 4 0v6l6 1.5a2 2 0 0 1 1.5 2.3L19.5 19a4 4 0 0 1-4 3H12a4 4 0 0 "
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
 * **The control menu**: a button that shows who leads the fighter now, over the name of the way chosen, and the list it
 * opens, of every way to lead it. Its key, T, lets the fighter go by itself and takes it back. Hidden where the person
 * leads nobody.
 */
export class ControlMenu {
  readonly element = Object.assign(document.createElement("div"), { className: "hud-control", hidden: true });
  private readonly button = Object.assign(document.createElement("button"), { type: "button", className: "hud-button" });
  private readonly picture = document.createElement("span");
  private readonly name = document.createElement("small");
  /** What the person last led with, and whether the fighter is at something they told it. */
  private source: ControlSource = "mouse";
  private told = false;

  constructor(signal: AbortSignal) {
    const list = Object.assign(document.createElement("div"), { className: "hud-control-list" });
    list.setAttribute("role", "group");
    list.setAttribute("aria-label", "Control");
    const choices = entries(MODES, NAMED).map(({ value, name, title }) => toggle(name, () => control.mode === value, () => {
      control.choose(value);
      list.hidePopover();
      // The closed list gives the keyboard to its button, which gives it back to the screen.
      this.button.blur();
    }, title));
    list.append(...choices.map(({ element }) => element));
    this.button.append(this.picture, this.name);
    this.button.addEventListener("click", () => this.button.blur());
    this.element.append(this.button, list);
    // What is done here is not the screen's too: it points no order and steers nobody.
    for (const type of ["pointerdown", "pointermove", "wheel"]) this.element.addEventListener(type, event => event.stopPropagation());
    list.addEventListener("keydown", event => event.stopPropagation());
    floatingPanel(this.button, list, signal);
    control.watch(() => {
      for (const choice of choices) choice.refresh();
      this.draw();
    }, signal);
    this.draw();
    window.addEventListener("keydown", event => {
      if (event.code !== "KeyT" || event.repeat || event.ctrlKey || event.metaKey || event.altKey || this.element.hidden
        || event.target instanceof HTMLElement && event.target.matches("input, select, textarea, [contenteditable]")) return;
      control.toggleAuto();
    }, { signal });
  }

  /** Shows who leads the fighter now: the person, with `source`, where they have `told` it something or it is not on Auto. */
  show(source: ControlSource, told: boolean): void {
    if (this.source === source && this.told === told) return;
    this.source = source;
    this.told = told;
    this.draw();
  }

  private draw(): void {
    const { name, title } = NAMED[control.mode];
    const source = SOURCES[this.told || control.mode !== "auto" ? this.source : "auto"];
    this.picture.replaceChildren(svgIcon(source.icon));
    this.name.textContent = name;
    this.button.title = `${name}: ${title}\nLed now by ${source.name}`;
    this.button.setAttribute("aria-label", `Control: ${name}, led now by ${source.name}`);
  }
}
