/**
 * **The HUD every screen of the game plays under**, at every size of window. `GameHud` is its
 * frame: a side to the left and one to the right, and between them the bar: the pause, the clock and the foes left,
 * the step rate, how the person leads, the sound menu and, last, the settings' button. Under the bar stands a line of
 * what the screen says, and the menu of a paused or ended game (`GameMenu`). `HudColumn` is a side that shows one body: its damage
 * figure, which a click opens to its name, life, actions, choices and mind. Both own DOM only: the
 * screen says what each shows, and hears its controls.
 */
import type { BodySpec } from "../../../core/bodies/spec/body.ts";
import type { MenuEntry } from "../../../skills/framework/menu.ts";
import { allParts } from "../../catalog.ts";
import { svgIcon } from "../dom.ts";
import { choicePanel, type PickedStrike } from "./choices.ts";
import { fighterHud } from "./fighter-hud.ts";
import { floatingPanel } from "./floating-panel.ts";
import type { GameEnd, GameMenu } from "./game-menu.ts";
import type { MindInspector } from "./mind-inspector.ts";
import { soundMenu } from "./sound-menu.ts";

/** The bar's pictures: the pause button's say what a click on it does, a skull stands for the foes left, and a door for none. */
const ICON = {
  pause: "M7 5h4v14H7ZM13 5h4v14h-4Z",
  resume: "M8 5v14l11-7Z",
  foes: "M12 2a8 8 0 0 0-8 8c0 2.7 1.3 4.8 3.5 6.1V21h9v-4.9C18.7 14.8 20 12.7 20 10a8 8 0 0 0-8-8ZM8.7 8.5a2.1 2.1 0 1 1 0 4.2 2.1 "
    + "2.1 0 0 1 0-4.2ZM15.3 8.5a2.1 2.1 0 1 1 0 4.2 2.1 2.1 0 0 1 0-4.2ZM12 13l1.3 2.6h-2.6ZM10 18h1.2v3H10ZM12.8 18H14v3h-1.2Z",
  door: "M14 6v15H3v-2h2V3h9v1h5v15h2v2h-4V6ZM10 11v2h2v-2Z",
  settings: "M4 6h8v2H4ZM16 6h4v2h-4ZM13 4h2v6h-2ZM4 11h3v2H4ZM11 11h9v2h-9ZM8 9h2v6H8ZM4 16h10v2H4ZM18 16h2v2h-2ZM15 14h2v6h-2Z",
};

/** Stops the pointer's events at `element`: a control over the canvas does not turn the camera or point an order. */
export function keepPointer(element: HTMLElement): void {
  for (const type of ["pointerdown", "pointermove", "wheel"]) element.addEventListener(type, (event) => event.stopPropagation());
}

/** A row of the settings: `element` beside its `label`. */
export function settingsRow(label: string, element: HTMLElement): HTMLElement {
  const row = Object.assign(document.createElement("div"), { className: "field" });
  row.append(Object.assign(document.createElement("span"), { className: "label", textContent: label }), element);
  return row;
}

/** What a screen puts in its HUD. */
interface HudParts {
  readonly left: readonly HTMLElement[];
  readonly right: readonly HTMLElement[];
  /** The frame meter, of which the bar shows the step rate. */
  readonly meter: HTMLElement;
  /** How the person leads their fighter, in the bar; null on a screen where they lead none. */
  readonly control: HTMLElement | null;
  /** The rows of the settings' panel. */
  readonly settings: readonly HTMLElement[];
  /** What floats under the bar while the game is paused, and once it has ended. */
  readonly menu: GameMenu;
  /** Ends the listeners of the page. */
  readonly signal: AbortSignal;
}

export class GameHud {
  readonly element: HTMLElement;
  readonly pauseButton = document.createElement("button");
  /** The bar and what stands under it, where a screen adds its own. */
  readonly middle = document.createElement("div");
  private readonly clock = Object.assign(document.createElement("span"), { className: "hud-time", title: "Time" });
  private readonly foes = Object.assign(document.createElement("span"), { className: "hud-foes", hidden: true });
  private readonly foesIcon = document.createElement("span");
  private readonly foesCount = document.createElement("span");
  /** How many foes the bar says are left; null while it says nothing of them. */
  private foesLeft: number | null = null;
  private readonly menu: GameMenu;
  private readonly line = Object.assign(document.createElement("p"), { className: "hud-line", hidden: true });

  /** Builds the HUD in `element`, hidden. */
  constructor(element: HTMLElement, { left, right, meter, control, settings, menu, signal }: HudParts) {
    this.element = element;
    this.menu = menu;
    element.classList.add("game-hud");
    element.hidden = true;
    this.pauseButton.type = "button";
    this.pauseButton.className = "hud-button";
    keepPointer(this.pauseButton);
    this.showPaused(false);

    const button = Object.assign(document.createElement("button"), { type: "button", className: "hud-button", title: "Settings" });
    button.setAttribute("aria-label", "Settings");
    button.append(svgIcon(ICON.settings));
    button.addEventListener("click", () => button.blur());
    const panel = Object.assign(document.createElement("div"), { className: "hud-settings" });
    panel.setAttribute("role", "group");
    panel.setAttribute("aria-label", "Settings");
    panel.append(...settings);
    for (const part of [button, panel]) keepPointer(part);
    floatingPanel(button, panel, signal);

    this.foes.setAttribute("role", "img");
    this.foes.append(this.foesIcon, this.foesCount);
    const bar = Object.assign(document.createElement("div"), { className: "hud-tools" });
    // What the bar says and what it sets: where it has no room for one line, it breaks between the two.
    const readings = document.createElement("div");
    const choices = document.createElement("div");
    readings.append(this.pauseButton, this.clock, this.foes, meter);
    choices.append(...(control ? [control] : []), soundMenu(signal), button, panel);
    bar.append(readings, choices);
    this.line.setAttribute("role", "status");
    this.middle.className = "hud-middle";
    this.middle.append(bar, this.line, menu.element);
    keepPointer(menu.element);
    element.append(...left, this.middle, ...right);
  }

  /** Whether the HUD shows. */
  set shown(shown: boolean) {
    this.element.hidden = !shown;
  }

  /** Shows a game under way, or `paused`: the pause button then resumes it, and its `menu` is out unless the screen says otherwise. */
  showPaused(paused: boolean, menu = paused): void {
    this.pauseButton.hidden = false;
    this.pauseButton.replaceChildren(svgIcon(paused ? ICON.resume : ICON.pause));
    this.pauseButton.title = `${paused ? "Resume" : "Pause"} (Space / Esc)`;
    this.pauseButton.setAttribute("aria-label", paused ? "Resume" : "Pause");
    if (menu) this.menu.pause();
    else this.menu.hide();
  }

  /** Shows how the game ended, from the moment it did: there is nothing left to pause. */
  showEnd(end: GameEnd): void {
    this.pauseButton.hidden = true;
    this.menu.end(end);
  }

  /** Shows the clock's text. */
  showClock(text: string): void {
    this.clock.textContent = text;
  }

  /** Shows how many foes are `left`, a door once there are none, and the `goal` under the pointer. */
  showFoes(left: number, goal: string): void {
    if (this.foesLeft !== left) {
      this.foesLeft = left;
      this.foesIcon.replaceChildren(svgIcon(left ? ICON.foes : ICON.door));
      this.foesCount.textContent = left ? String(left) : "";
      this.foes.hidden = false;
    }
    const hint = left ? `${left} ${left === 1 ? "foe" : "foes"} left. ${goal}` : goal;
    if (this.foes.title === hint) return;
    this.foes.title = hint;
    this.foes.setAttribute("aria-label", hint);
  }

  /** Says `text` under the bar, or nothing. */
  say(text: string): void {
    if (this.line.textContent !== text) this.line.textContent = text;
    this.line.hidden = text === "";
  }
}

/** What a column asks of its screen. */
interface ColumnHost {
  /** Ends the listeners of the page. */
  readonly signal: AbortSignal;
  /** What a foe is called, by its id. */
  foe(id: string): string;
  /** A person picked `strike` among the choices `among` of the body shown. */
  pick(strike: PickedStrike, among: readonly MenuEntry[]): void;
  /** A panel opened or closed, so the page draws again. */
  toggled(): void;
}

/** What a column shows of its body beyond its figure, which its world is asked for. */
interface ColumnLook {
  readonly menu: boolean;
  readonly mind: boolean;
}

/** A side of the HUD that shows one body. */
export class HudColumn {
  readonly element = document.createElement("div");
  /** The body's name. */
  readonly label = document.createElement("strong");
  /** Its life, from none to whole. */
  readonly bar = document.createElement("progress");
  /** Its line: what it is doing, or how it ended. */
  readonly status = document.createElement("small");
  /** The foe it is ordered to attack. */
  readonly target = document.createElement("small");
  /** Its mind, folded: its inspector. */
  readonly mind = document.createElement("details");
  /** Its damaged parts and recent actions (`fighterHud`). */
  readonly condition;
  /** Its choices, listed (`choicePanel`). */
  readonly choices;
  private inspector: MindInspector | null = null;
  /** Whether a click on the damage figure opened the column: it stays so from body to body. */
  private opened = false;

  /** A column at the window's `seat`, for the side `label` names, in its `colour`. */
  constructor(seat: "left" | "right", { label, colour }: { readonly label: string; readonly colour: string }, host: ColumnHost) {
    this.element.className = "hud-col";
    this.element.dataset.side = seat;
    this.element.style.setProperty("--side-colour", colour);
    this.bar.max = 1;
    this.bar.value = 1;
    this.bar.setAttribute("aria-label", `${label} fighter health`);
    this.target.hidden = true;
    this.condition = fighterHud(label, (kind) => allParts()[kind], () => {
      this.opened = !this.opened;
      host.toggled();
    });
    this.mind.className = "hud-mind";
    this.mind.append(Object.assign(document.createElement("summary"), { textContent: "Mind" }));
    this.choices = choicePanel(host.foe, host.pick);
    for (const panel of [this.mind, this.choices.element]) {
      keepPointer(panel);
      panel.addEventListener("toggle", host.toggled, { signal: host.signal });
    }
    this.element.append(this.label, this.bar, this.condition.element, this.status, this.target, this.choices.element, this.mind);
  }

  /** Shows a body of `spec`, whole, and its mind by `inspector`. */
  bind(spec: BodySpec, inspector: MindInspector): void {
    this.choices.reset();
    this.condition.bind(spec);
    this.inspector = inspector;
    this.mind.replaceChildren(this.mind.firstElementChild!, inspector.element);
  }

  /** Empties the column: its body is gone. */
  reset(): void {
    this.choices.reset();
    this.condition.reset();
    this.inspector = null;
    this.mind.replaceChildren(this.mind.firstElementChild!);
  }

  /** Shows the whole column where a click on its figure opened it, or a person is `picking` a choice from it, and says whether it does. */
  expand(picking = false): boolean {
    const open = this.opened || picking;
    this.element.classList.toggle("is-open", open);
    this.condition.figure.setAttribute("aria-expanded", String(open));
    return open;
  }

  /** What the column shows now that its world must send: the choices while their list is open or opens, the mind while it is. */
  look(picking = false): ColumnLook {
    return { menu: this.opened && this.choices.element.open || picking, mind: (this.opened || picking) && this.mind.open };
  }

  /** Shows what the mind reports now, while it is open. */
  refreshMind(): void {
    if (this.mind.open) this.inspector?.refresh();
  }
}
