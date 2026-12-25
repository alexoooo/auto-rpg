/**
 * **The Arena's HUD** (`BoutHud`): a column for each side (`HudColumn`: its name, life, condition,
 * what it is doing, its target, its choices and its mind) either side of the bout's clock. A column
 * shows its damage figure alone until it is opened. Between them the bar holds the pause, the
 * clock, the settings' button and the step rate; under it stand the choice to pick and a reel's
 * line. It owns the DOM only: the page says what each shows, and hears its controls.
 */
import type { ArenaSeat as Side } from "../../../game/arena/seat.ts";
import { SIDES } from "../../../game/arena/duel.ts";
import type { MenuEntry } from "../../../skills/framework/menu.ts";
import { allParts } from "../../catalog.ts";
import { svgIcon } from "../dom.ts";
import { choicePanel, type PickedStrike } from "../ui/choices.ts";
import type { MindInspector } from "../ui/mind-inspector.ts";
import { fighterHud } from "./fighter-hud.ts";
import { ARENA_SIDES } from "./sides.ts";

/** What the HUD asks of the page. */
interface HudHost {
  /** Ends the listeners of the page. */
  readonly signal: AbortSignal;
  /** A person picked `strike` among the choices `among` of their side. */
  pick(strike: PickedStrike, among: readonly MenuEntry[]): void;
  /** A panel opened or closed, so the page draws again. */
  toggled(): void;
}

/** Stops the pointer's events at `element`: a control over the canvas does not turn the camera or point an order. */
function keepPointer(element: HTMLElement): void {
  for (const type of ["pointerdown", "pointermove"]) element.addEventListener(type, (event) => event.stopPropagation());
}

/** A quiet button of the HUD. */
const quietButton = (textContent: string): HTMLButtonElement => {
  return Object.assign(document.createElement("button"), { type: "button", className: "action quiet", textContent });
};

/** A check box, `checked` or not. */
const checkBox = (checked: boolean): HTMLInputElement => Object.assign(document.createElement("input"), { type: "checkbox", checked });

/** The pause button's pictures: what a click on it does. */
const PAUSE_ICON = "M7 5h4v14H7ZM13 5h4v14h-4Z";
const RESUME_ICON = "M8 5v14l11-7Z";

/** One side's column of the HUD. */
export class HudColumn {
  readonly side: Side;
  readonly element = document.createElement("div");
  /** The side and its character, and "(you)" on the side a person leads. */
  readonly label = document.createElement("strong");
  /** Its life, from none to whole. */
  readonly bar = document.createElement("progress");
  /** Its line: the verdict, its time down, or its controller and what it is doing. */
  readonly status = document.createElement("small");
  /** The foe the person's side attacks. */
  readonly target = document.createElement("small");
  /** Its mind, folded: its inspector while a bout plays. */
  readonly mind = document.createElement("details");
  /** Its damaged parts and recent actions (`fighterHud`). */
  readonly condition;
  /** Its choices, listed (`choicePanel`). */
  readonly choices;
  inspector: MindInspector | null = null;
  /** Whether a click on the damage figure opened the column: it stays so from bout to bout. */
  opened = false;

  constructor(side: Side, host: HudHost) {
    this.side = side;
    const { label, colour } = ARENA_SIDES[side];
    this.element.className = "hud-col";
    this.element.dataset.side = side;
    this.bar.max = 1;
    this.bar.value = 1;
    this.element.style.setProperty("--side-colour", colour);
    this.target.hidden = true;
    this.condition = fighterHud(label, (kind) => allParts()[kind], () => {
      this.opened = !this.opened;
      host.toggled();
    });
    const summary = document.createElement("summary");
    this.mind.className = "hud-mind";
    summary.textContent = "Mind";
    this.mind.append(summary);
    this.bar.setAttribute("aria-label", `${label} fighter health`);
    this.choices = choicePanel((foe) => ARENA_SIDES[foe as Side]?.name ?? foe, host.pick);
    for (const panel of [this.mind, this.choices.element]) panel.addEventListener("toggle", host.toggled, { signal: host.signal });
    this.element.append(this.label, this.bar, this.condition.element, this.status, this.target, this.choices.element, this.mind);
  }

  /** Shows the whole column, or its damage figure alone. */
  expand(open: boolean): void {
    this.element.classList.toggle("is-open", open);
    this.condition.figure.setAttribute("aria-expanded", String(open));
  }

  /** Shows `inspector` as the side's mind. */
  inspect(inspector: MindInspector): void {
    this.inspector = inspector;
    this.mind.replaceChildren(this.mind.firstElementChild!, inspector.element);
  }
}

/** What the page has that stands in the bar and under it, among the HUD's own. */
interface HudTools {
  /** The settings' button and panel. */
  readonly settings: HTMLElement;
  /** The frame meter, of which the bar shows the step rate. */
  readonly meter: HTMLElement;
  /** The pause menu, which floats under the bar, by the button that opens it. */
  readonly pauseMenu: HTMLElement;
  /** The bout's end, which floats where the pause menu does. */
  readonly boutEnd: HTMLElement;
}

export class BoutHud {
  readonly element: HTMLElement;
  /** Each side's column, in the order of `SIDES`. */
  readonly columns: readonly HudColumn[];
  readonly pauseButton = document.createElement("button");
  /** Paused on a choice: what to do, and the button that goes on. */
  readonly goOn = quietButton("Go on");
  /** A reel's trial: auto-play, and the next trial. */
  readonly autoBox: HTMLInputElement;
  readonly nextButton = quietButton("Next trial");

  private readonly clock = document.createElement("span");
  private readonly choosingLine = document.createElement("div");
  private readonly reelLine = document.createElement("div");
  private readonly trialText = document.createElement("span");

  /** Builds the HUD in `element`, hidden, with `tools` in its bar and under it; `auto` is whether a reel plays on by itself. */
  constructor(element: HTMLElement, tools: HudTools, auto: boolean, host: HudHost) {
    this.element = element;
    element.hidden = true;
    this.columns = SIDES.map((side) => new HudColumn(side, host));
    for (const column of this.columns) element.append(column.element);

    const clockColumn = document.createElement("div");
    clockColumn.className = "hud-col hud-clock";
    const pause = this.pauseButton;
    pause.id = "arena-pause";
    pause.type = "button";
    pause.hidden = true;
    pause.setAttribute("aria-controls", "pause-menu");
    this.showPaused(false);
    this.clock.className = "hud-time";
    this.choosingLine.className = "hud-choosing";
    this.choosingLine.hidden = true;
    const choosingText = "A new choice: pick one under your side, or go on (Space)";
    this.choosingLine.append(Object.assign(document.createElement("span"), { textContent: choosingText }), this.goOn);
    keepPointer(this.goOn);
    const row = document.createElement("div");
    row.className = "hud-tools";
    row.append(pause, this.clock, tools.settings, tools.meter);
    clockColumn.append(row, this.choosingLine, tools.pauseMenu, tools.boutEnd);
    element.insertBefore(clockColumn, this.columns[1]!.element);

    this.autoBox = checkBox(auto);
    const autoLabel = document.createElement("label");
    this.reelLine.className = "hud-reel";
    this.reelLine.hidden = true;
    autoLabel.append(this.autoBox, " Auto-play");
    this.reelLine.append(this.trialText, autoLabel, this.nextButton);
    clockColumn.append(this.reelLine);
    for (const control of [this.nextButton, autoLabel]) keepPointer(control);
  }

  /** Whether the HUD shows. */
  set shown(shown: boolean) {
    this.element.hidden = !shown;
  }

  /** Empties each side's choices and condition, and hides the HUD: the bout is over. */
  reset(): void {
    for (const column of this.columns) column.choices.reset();
    for (const column of this.columns) column.condition.reset();
    this.shown = false;
  }

  /** Names each side by `name`, with "(you)" on the side `person` leads. */
  showControl(person: Side | null, name: (side: Side) => string): void {
    for (const column of this.columns) {
      column.label.textContent = `${ARENA_SIDES[column.side].label} · ${name(column.side)}${column.side === person ? " (you)" : ""}`;
    }
  }

  /** Marks the pause button as `paused`: it stays where it is, and a click on it then resumes the bout. */
  showPaused(paused: boolean): void {
    const button = this.pauseButton;
    button.replaceChildren(svgIcon(paused ? RESUME_ICON : PAUSE_ICON));
    button.title = `${paused ? "Resume" : "Pause"} (Space / Esc)`;
    button.setAttribute("aria-label", paused ? "Resume" : "Pause");
  }

  /** Shows the clock's line. */
  showClock(text: string): void {
    this.clock.textContent = text;
  }

  /** Shows the line that says the bout is held for the person to pick a choice, or hides it. */
  showChoosing(choosing: boolean): void {
    this.choosingLine.hidden = !choosing;
  }

  /** Shows a reel's trial as `text`, with the next trial's button where there is one; null, no reel plays. */
  showTrial(text: string | null, next: boolean): void {
    if (text !== null) this.trialText.textContent = text;
    this.reelLine.hidden = text === null;
    this.nextButton.hidden = text === null || !next;
  }
}
