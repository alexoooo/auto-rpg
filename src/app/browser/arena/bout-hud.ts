/**
 * **The Arena's HUD** (`BoutHud`): the game's (`GameHud`), a side's body in each of its columns, and
 * under its bar the choice to pick and a reel's line. It owns the DOM only: the page says what each
 * shows, and hears its controls.
 */
import type { ArenaSeat as Side } from "../../../game/arena/seat.ts";
import { SIDES } from "../../../game/arena/duel.ts";
import type { MenuEntry } from "../../../skills/framework/menu.ts";
import type { PickedStrike } from "../ui/choices.ts";
import { GameHud, HudColumn, keepPointer } from "../ui/game-hud.ts";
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

/** A quiet button of the HUD. */
const quietButton = (textContent: string): HTMLButtonElement => {
  return Object.assign(document.createElement("button"), { type: "button", className: "action quiet", textContent });
};

/** A check box, `checked` or not. */
const checkBox = (checked: boolean): HTMLInputElement => Object.assign(document.createElement("input"), { type: "checkbox", checked });

/** What the page has that stands in the HUD. */
interface HudTools {
  /** The rows of the settings. */
  readonly settings: readonly HTMLElement[];
  readonly meter: HTMLElement;
  readonly pauseMenu: HTMLElement;
  readonly boutEnd: HTMLElement;
}

export class BoutHud {
  /** The game's HUD, with its bar. */
  readonly frame: GameHud;
  /** Each side's column. */
  readonly columns: Readonly<Record<Side, HudColumn>>;
  /** Paused on a choice: what to do, and the button that goes on. */
  readonly goOn = quietButton("Go on");
  /** A reel's trial: auto-play, and the next trial. */
  readonly autoBox: HTMLInputElement;
  readonly nextButton = quietButton("Next trial");

  private readonly choosingLine = document.createElement("div");
  private readonly reelLine = document.createElement("div");
  private readonly trialText = document.createElement("span");

  /** Builds the HUD in `element`, hidden, with `tools` in it; `auto` is whether a reel plays on by itself. */
  constructor(element: HTMLElement, { settings, meter, pauseMenu, boutEnd }: HudTools, auto: boolean, host: HudHost) {
    const foe = (id: string): string => ARENA_SIDES[id as Side]?.name ?? id;
    const column = (side: Side): HudColumn => new HudColumn(side, ARENA_SIDES[side], { ...host, foe });
    this.columns = { left: column("left"), right: column("right") };
    this.frame = new GameHud(element, { left: [this.columns.left.element], right: [this.columns.right.element],
      meter, settings, strips: [pauseMenu, boutEnd], signal: host.signal });

    this.choosingLine.className = "hud-choosing";
    this.choosingLine.hidden = true;
    const choosingText = "A new choice: pick one under your side, or go on (Space)";
    this.choosingLine.append(Object.assign(document.createElement("span"), { textContent: choosingText }), this.goOn);

    this.autoBox = checkBox(auto);
    const autoLabel = document.createElement("label");
    this.reelLine.className = "hud-reel";
    this.reelLine.hidden = true;
    autoLabel.append(this.autoBox, " Auto-play");
    this.reelLine.append(this.trialText, autoLabel, this.nextButton);
    this.frame.middle.append(this.choosingLine, this.reelLine);
    for (const control of [this.goOn, this.nextButton, autoLabel]) keepPointer(control);
  }

  /** Empties each side's column, and hides the HUD: the bout is over. */
  reset(): void {
    for (const side of SIDES) this.columns[side].reset();
    this.frame.shown = false;
  }

  /** Names each side by `name`, with "(you)" on the side `person` leads. */
  showControl(person: Side | null, name: (side: Side) => string): void {
    for (const side of SIDES) {
      this.columns[side].label.textContent = `${ARENA_SIDES[side].label} · ${name(side)}${side === person ? " (you)" : ""}`;
    }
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
