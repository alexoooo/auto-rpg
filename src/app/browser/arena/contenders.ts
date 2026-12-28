import "./style.css";
import "./forge-ui.css";
import { characterNamed, CHARACTERS } from "../../../core/bodies/models.ts";
import { ARENA_START, namesBout, readMatchup, type Matchup } from "../../../game/arena/matchup.ts";
import { loadoutKey } from "../../../core/bodies/items/carried.ts";
import { fighterSearch, linkedLoadout, writeAppearance } from "../../../game/fighter-link.ts";
import { writeSkills } from "../../../game/skill-link.ts";
import { ARENA_SEATS, bySeat, type ArenaSeat } from "../../../game/arena/seat.ts";
import { publicAssetUrl } from "../asset-url.ts";
import { need } from "../dom.ts";
import type { ScreenContext } from "../ui/screen.ts";
import { playerPanel, type PlayerPanel } from "../ui/player-panel.ts";
import { ARENA_SIDES } from "./sides.ts";

/** Direct bouts and reels open on their fight. Other entries open on the character pickers. */
export const opensArenaSetup = (context: ScreenContext) =>
  !context.address.hash && !(context.autostart && namesBout(context.address.searchParams));

/** One side's card over the ring and its panel under it (`arenaContenders`). */
export interface Contender {
  readonly player: PlayerPanel;
  paint(): void;
  /** Where the card shows the character: its painted portrait, then its preview drawn over it. */
  readonly portrait: HTMLElement;
  readonly card: HTMLButtonElement;
  readonly panel: HTMLElement;
  /** Whether a person has picked another character since the card was built. */
  readonly changed: boolean;
}

/** The Arena's two contenders, by seat. */
export type Contenders = Record<ArenaSeat, Contender>;

/** The actual fighter controls, usable with painted art before the Arena's renderer or Mind data arrive. */
export function arenaContenders(context: ScreenContext, matchup: Matchup = readMatchup(context.address.search)): Contenders {
  const contenders = bySeat((side): Contender => {
    const { colour } = ARENA_SIDES[side];
    const sideName = side === "left" ? "Left" : "Right";
    const panel = document.createElement("section");
    panel.className = "contender";
    panel.dataset.side = side;
    panel.id = `contender-${side}`;
    panel.style.setProperty("--side-colour", colour);
    panel.setAttribute("aria-label", `${sideName} fighter`);
    const card = document.createElement("button");
    const cardName = document.createElement("span");
    card.type = "button";
    card.className = "contender-card";
    card.dataset.side = side;
    card.setAttribute("aria-controls", panel.id);
    card.style.setProperty("--side-colour", colour);
    cardName.className = "contender-name";
    const portrait = document.createElement("div");
    portrait.className = "contender-portrait";
    portrait.setAttribute("aria-hidden", "true");
    const player = playerPanel(sideName, CHARACTERS, matchup[side]);
    const { select } = player;
    const paint = () => {
      const character = characterNamed(select.value);
      cardName.textContent = character.label;
      card.setAttribute("aria-label", `${sideName}: ${character.label}`);
      portrait.style.setProperty("--portrait", character.portrait ? `url("${publicAssetUrl(character.portrait)}")` : "none");
    };
    paint();
    let changed = false;
    select.addEventListener("change", () => {
      changed = true;
      paint();
    }, { signal: context.signal });
    panel.append(player.choices);
    card.append(portrait, cardName);
    need("contenders", context.root).append(card);
    need("matchup", context.root).append(panel);
    return { player, portrait, card, panel, paint, get changed() { return changed; } };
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
    const query = new URLSearchParams(context.address.search);
    // Each hand keeps what it held, which a character the address did not name yet would otherwise change.
    const loadouts = bySeat(side => linkedLoadout(query, side, ARENA_START));
    for (const side of ARENA_SEATS) {
      const character = contenders[side].player.select.value;
      query.set(`${side}.character`, character);
      query.set(`${side}.loadout`, loadoutKey(loadouts[side]));
      if (!contenders[side].changed) continue;
      writeSkills(query, side, undefined);
      writeAppearance(query, side, characterNamed(character).model, "default");
    }
    context.remember(fighterSearch(query));
  }, { once: true });
  for (const [id, open] of [["help-open", true], ["pause-help", true], ["help-close", false]] as const) {
    need(id, context.root).addEventListener("click", () => need("help", context.root).classList.toggle("gone", !open),
      { signal: context.signal });
  }
  return contenders;
}
