import { MENU_HREF } from "../../../game/route.ts";

/** A button of the menu: what it does, and what its name leaves out. */
interface MenuChoice {
  readonly title: string;
  act(): void;
}

/** What a screen's menu offers. */
interface MenuOffer {
  resume(): void;
  /** Plays the same again, and plays it with a part drawn by chance; null on a screen that plays one thing. */
  readonly replay: MenuChoice | null;
  readonly random: MenuChoice | null;
  /** Goes back to the screen's choices; null where it has none. */
  readonly setup: MenuChoice | null;
  /** What the end may offer first: the way on. */
  readonly onward: HTMLElement | null;
  /** The ways out beside the main menu. */
  readonly exits: readonly { readonly name: string; readonly href: string }[];
}

/** How a game ended. */
export interface GameEnd {
  readonly verdict: string;
  readonly lines: readonly string[];
  /** The winner's colour, where there is one. */
  readonly colour: string | null;
  /** Whether the way on is open. */
  readonly onward: boolean;
}

/**
 * **The menu of a game under way**, the same on every screen, in the strip under the HUD's bar. Paused, it begins with
 * Resume. At the end it says how the game ended, and begins with Replay. Its `?` opens the screen's help (`wireHelp`).
 */
export class GameMenu {
  readonly element = Object.assign(document.createElement("aside"), { className: "hud-strip", hidden: true });
  private readonly result = Object.assign(document.createElement("div"), { className: "hud-result", hidden: true });
  private readonly resume: HTMLButtonElement;
  private readonly replay: HTMLButtonElement | null;
  private readonly random: HTMLButtonElement | null;
  private readonly onward: HTMLElement | null;

  constructor({ resume, replay, random, setup, onward, exits }: MenuOffer) {
    const button = (name: string, choice: MenuChoice | null): HTMLButtonElement | null => {
      if (!choice) return null;
      const made = Object.assign(document.createElement("button"), {
        type: "button", className: "action quiet", textContent: name, title: choice.title,
      });
      made.addEventListener("click", () => {
        made.blur();
        choice.act();
      });
      return made;
    };
    this.result.setAttribute("role", "status");
    this.resume = button("Resume", { title: "Space / Esc", act: resume })!;
    this.resume.classList.remove("quiet");
    this.replay = button("Replay", replay);
    this.random = button("Random replay", random);
    this.onward = onward;
    const links = [...exits, { name: "Main menu", href: MENU_HREF }]
      .map(({ name, href }) => Object.assign(document.createElement("a"), { className: "action quiet", textContent: name, href }));
    const help = Object.assign(document.createElement("button"), {
      type: "button", className: "action quiet", textContent: "?", title: "Controls (?)",
    });
    help.dataset.help = "";
    help.setAttribute("aria-label", "Controls");
    const parts = [this.result, onward, this.resume, this.replay, this.random, button("Setup", setup), ...links, help];
    this.element.append(...parts.filter((part) => part !== null));
  }

  /** Whether the menu offers a replay with a part drawn by chance. */
  set offersRandom(offered: boolean) {
    if (this.random) this.random.hidden = !offered;
  }

  /** Shows the menu of a paused game. */
  pause(): void {
    this.show("Game paused", null);
  }

  /** Shows how the game ended, and what can follow it. */
  end(end: GameEnd): void {
    this.result.replaceChildren(
      Object.assign(document.createElement("strong"), { textContent: end.verdict }),
      ...end.lines.map((textContent) => Object.assign(document.createElement("span"), { textContent })),
    );
    this.show("Game over", end);
  }

  hide(): void {
    this.element.hidden = true;
  }

  private show(label: string, end: GameEnd | null): void {
    this.element.setAttribute("aria-label", label);
    this.element.style.setProperty("--side-colour", end?.colour ?? "");
    this.result.hidden = end === null;
    this.resume.hidden = end !== null;
    this.replay?.classList.toggle("quiet", end === null);
    if (this.onward) this.onward.hidden = !end?.onward;
    this.element.hidden = false;
  }
}
