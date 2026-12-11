import "./style.css";
import "./forge-ui.css";
import { characterNamed, CHARACTERS } from "../../../core/bodies/models.ts";
import {
  appearanceSearch, MATCHUP_PARAM, matchupSearch, readAppearances, readLoadouts, readMatchup, type Matchup,
} from "../../../game/arena/matchup.ts";
import { writeSkills } from "../../../game/skill-link.ts";
import { ARENA_SEATS, bySeat, type ArenaSeat } from "../../../game/arena/seat.ts";
import { publicAssetUrl } from "../asset-url.ts";
import { need } from "../dom.ts";
import type { ScreenContext } from "../ui/screen.ts";
import { ARENA_SIDES } from "./sides.ts";

/** Direct bouts and reels open on their fight. Other entries open on the character pickers. */
export const opensArenaSetup = (context: ScreenContext) =>
  !context.address.hash && !(context.autostart && context.address.searchParams.has(MATCHUP_PARAM));

/** One side's card over the ring and its panel under it (`arenaContenders`). */
export interface Contender {
  /** The character picker. */
  readonly select: HTMLSelectElement;
  /** Where the card shows the character: its painted portrait, then its preview drawn over it. */
  readonly portrait: HTMLElement;
  /** The panel's part for the side's choices, and the row of its pickers in it. */
  readonly choices: HTMLElement;
  readonly picks: HTMLElement;
  readonly card: HTMLButtonElement;
  readonly panel: HTMLElement;
  /** Shows the picked character's name and painted portrait on the card. */
  paint(): void;
  /** Whether a person has picked another character since the card was built. */
  readonly changed: boolean;
}

/** The Arena's two contenders, by seat. */
export type Contenders = Record<ArenaSeat, Contender>;

/** The actual fighter controls, usable with painted art before the Arena's renderer or Mind data arrive. */
export function arenaContenders(context: ScreenContext, matchup: Matchup = readMatchup(context.address.search)): Contenders {
  const contenders = bySeat((side): Contender => {
    const { label, colour } = ARENA_SIDES[side];
    const panel = document.createElement("section");
    panel.className = "contender";
    panel.dataset.side = side;
    panel.id = `contender-${side}`;
    panel.style.setProperty("--side-colour", colour);
    const head = document.createElement("header");
    const title = document.createElement("h2");
    head.className = "contender-head";
    title.textContent = label;
    head.append(title);
    const card = document.createElement("button");
    const cardSide = document.createElement("span");
    const cardName = document.createElement("span");
    card.type = "button";
    card.className = "contender-card";
    card.dataset.side = side;
    card.setAttribute("aria-controls", panel.id);
    card.style.setProperty("--side-colour", colour);
    cardSide.className = "contender-side";
    cardSide.textContent = label;
    cardName.className = "contender-name";
    const portrait = document.createElement("div");
    portrait.className = "contender-portrait";
    portrait.setAttribute("aria-hidden", "true");
    const field = document.createElement("label");
    const name = document.createElement("span");
    const select = document.createElement("select");
    field.className = "field";
    name.className = "field-name";
    name.textContent = "Character";
    select.setAttribute("aria-label", `${side === "left" ? "Left" : "Right"} character`);
    for (const character of CHARACTERS) select.append(new Option(characterNamed(character).label, character));
    select.value = matchup[side];
    const paint = () => {
      const character = characterNamed(select.value);
      cardName.textContent = character.label;
      portrait.style.setProperty("--portrait", character.portrait ? `url("${publicAssetUrl(character.portrait)}")` : "none");
    };
    paint();
    let changed = false;
    select.addEventListener("change", () => {
      changed = true;
      paint();
    }, { signal: context.signal });
    const choices = document.createElement("div");
    const picks = document.createElement("div");
    choices.className = "contender-choices";
    picks.className = "contender-picks";
    field.append(name, select);
    picks.append(field);
    choices.append(picks);
    panel.append(head, choices);
    card.append(cardSide, portrait, cardName);
    need("contenders", context.root).append(card);
    need("matchup", context.root).append(panel);
    return { select, portrait, choices, picks, card, panel, paint, get changed() { return changed; } };
  });
  const choose = (chosen: ArenaSeat) => {
    for (const side of ARENA_SEATS) {
      contenders[side].card.setAttribute("aria-pressed", String(side === chosen));
      contenders[side].panel.hidden = side !== chosen;
    }
  };
  for (const side of ARENA_SEATS) contenders[side].card.addEventListener("click", () => choose(side), { signal: context.signal });
  choose("left");
  // A player can leave with a selection before the full setup is ready to remember its editors.
  context.signal.addEventListener("abort", () => {
    if (!ARENA_SEATS.some(side => contenders[side].changed)) return;
    const selected = bySeat(side => contenders[side].select.value);
    const query = new URLSearchParams(context.address.search);
    const loadouts = readLoadouts(context.address.search);
    const appearances = { ...readAppearances(context.address.search, selected) };
    for (const side of ARENA_SEATS) {
      if (contenders[side].changed) {
        writeSkills(query, side, undefined);
        appearances[side] = "default";
      }
      query.set(`${side}.loadout`, `${loadouts[side].left},${loadouts[side].right}`);
    }
    context.remember(appearanceSearch(matchupSearch(query.toString(), selected), selected, appearances));
  }, { once: true });
  for (const [id, open] of [["help-open", true], ["help-close", false]] as const) {
    need(id, context.root).addEventListener("click", () => need("help", context.root).classList.toggle("gone", !open),
      { signal: context.signal });
  }
  return contenders;
}
