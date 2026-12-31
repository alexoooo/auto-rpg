import { characterNamed } from "../../../core/bodies/models.ts";
import { HERO_CHARACTERS } from "../../../game/dungeon/actors.ts";
import { linkedCompanions, partyCharacter, RunPlayers } from "./run-players.ts";
import { COMMANDERS } from "../../registration/commanders.ts";
import type { CommanderEntry } from "../../../minds/command/commander.ts";
import { need as find } from "../dom.ts";
import { publicAssetUrl } from "../asset-url.ts";
import type { ScreenContext } from "../ui/screen.ts";
import { isSeed } from "../../../core/math/random.ts";
import { HERO_ID, RUN_COMMANDERS } from "../../../game/dungeon/run.ts";
import { LAYOUTS, type LayoutName } from "../../../game/dungeon/robbed/robbed-crypt.ts";
import { SCENARIOS, scenarioNamed, type DungeonScenario, type LevelChoices } from "./scenarios.ts";

/** A seed drawn at random. */
export const randomSeed = (): number => crypto.getRandomValues(new Uint32Array(1))[0];
/** Whether `text`, as a person types a seed or a link carries it, is one: ten digits at most, naming a seed (`isSeed`). */
export const isSeedText = (text: string): boolean => /^\d{1,10}$/.test(text) && isSeed(Number(text));

/** The Dungeon's start panel: what a person chose before the run (`dungeonSetup`). */
export interface DungeonSetup {
  readonly seedInput: HTMLInputElement;
  readonly players: RunPlayers;
  /** The level chosen, and what is chosen of it where it can be laid out in more ways than one. */
  readonly scenario: DungeonScenario;
  readonly choices: LevelChoices;
  /** Writes the level, its layout and its quality to `url`, each only where it means something. */
  writeLevel(url: URL): void;
  readonly quality: HTMLSelectElement;
  readonly partyCommander: HTMLSelectElement;
  readonly enemyCommander: HTMLSelectElement;
  /** The link carries each Commander that differs from the level's default. */
  writeCommanders(url: URL): void;
}

/** The Dungeon's setup owns its choices without constructing a renderer or world. */
function dungeonSetup(context: ScreenContext): DungeonSetup {
  const location = context.address;
  const need = <T extends HTMLElement>(id: string): T => find<T>(id, context.root);
  const heroChoices = need("hero-choices");
  const seedInput = need<HTMLInputElement>("seed");
  const companionCount = need<HTMLFieldSetElement>("companions");
  const choice = (group: HTMLElement): string => group.querySelector<HTMLInputElement>("input:checked")!.value;
  const setupQuery = new URLSearchParams(location.search);
  const linkedSeed = setupQuery.get("seed");
  seedInput.value = linkedSeed !== null && isSeedText(linkedSeed) ? linkedSeed : String(randomSeed());
  const linkedHero = partyCharacter(setupQuery, HERO_ID);
  for (const hero of HERO_CHARACTERS) {
    const { label: called, portrait: art } = characterNamed(hero);
    const label = document.createElement("label");
    const input = document.createElement("input");
    const name = document.createElement("span");
    input.type = "radio";
    input.name = "hero";
    input.value = hero;
    input.checked = hero === linkedHero;
    name.textContent = called;
    label.append(input, name);
    if (art) {
      const portrait = document.createElement("img");
      portrait.src = publicAssetUrl(art);
      portrait.alt = "";
      portrait.width = 512;
      portrait.height = 768;
      portrait.decoding = "async";
      label.append(portrait);
    }
    heroChoices.append(label);
  }
  const companions = linkedCompanions(setupQuery);
  companionCount.querySelector<HTMLInputElement>(`input[value="${companions.length}"]`)!.checked = true;
  const scenes = need<HTMLFieldSetElement>("dungeon-scene");
  const quality = need<HTMLSelectElement>("dungeon-quality");
  const layout = need<HTMLSelectElement>("dungeon-layout");
  scenes.querySelector<HTMLInputElement>(`input[value="${scenarioNamed(setupQuery.get("scene")) ?? "generated"}"]`)!.checked = true;
  quality.value = setupQuery.get("quality") === "reduced" ? "reduced" : "high";
  const dead = need<HTMLSelectElement>("dungeon-dead");
  dead.value = setupQuery.get("dead") === "2" ? "2" : "0";
  const bodies = need<HTMLSelectElement>("dungeon-bodies");
  bodies.value = setupQuery.get("bodies") === "solid" ? "solid" : "fade";
  const linkedLayout = setupQuery.get("layout");
  layout.value = linkedLayout !== null && Object.hasOwn(LAYOUTS, linkedLayout) ? linkedLayout : "cut";
  const scenario = (): DungeonScenario => scenarioNamed(choice(scenes))!;
  const showLevelFields = () => {
    const { crypt, layouts } = SCENARIOS[scenario()];
    quality.parentElement!.hidden = !crypt;
    for (const field of [layout, dead, bodies]) field.parentElement!.hidden = !layouts;
  };
  showLevelFields();
  const roster = need("run-players");
  let players = new RunPlayers(roster, setupQuery, SCENARIOS[scenario()].terms);
  players.show(linkedHero, companions);
  const updateParty = () => {
    const hero = choice(heroChoices);
    const at = HERO_CHARACTERS.indexOf(hero);
    const count = Number(choice(companionCount));
    players.show(hero, Array.from({ length: count }, (_, i) => HERO_CHARACTERS[(at + 1 + i) % HERO_CHARACTERS.length]!));
  };
  heroChoices.addEventListener("change", updateParty);
  companionCount.addEventListener("change", updateParty);

  // The link can override the level's Commander with any registered kind that leads that side.
  const partyCommander = need<HTMLSelectElement>("party-commander");
  const enemyCommander = need<HTMLSelectElement>("enemy-commander");
  const defaults = () => players.terms.battle ?? RUN_COMMANDERS;
  const unknownCommanders: string[] = [];
  const sides = [[partyCommander, "party"], [enemyCommander, "enemies"]] as const;
  for (const [select, side] of sides) {
    select.replaceChildren(...Object.entries(COMMANDERS).filter(([, entry]) => (entry as CommanderEntry).sides.includes(side))
      .map(([kind, entry]) => Object.assign(document.createElement("option"), { value: kind, textContent: entry.label })));
    select.value = defaults()[side].kind;
    const kind = setupQuery.get(side);
    if (kind === null) continue;
    if ([...select.options].some((option) => option.value === kind)) {
      select.value = kind;
      continue;
    }
    const leader = select.selectedOptions[0]?.textContent ?? "none";
    unknownCommanders.push(`No Commander ${JSON.stringify(kind)} leads the ${side}; ${leader} does.`);
  }
  const unread = [...players.unread, ...unknownCommanders];
  if (unread.length > 0) Object.assign(need("setup-error"), { hidden: false, textContent: unread.join(" ") });
  // Keep a level's edits when switching away and back, including a deliberate choice to lead it by hand.
  const drafts = new Map<typeof players.terms, { players: RunPlayers; party: string; enemies: string }>();
  scenes.addEventListener("change", () => {
    showLevelFields();
    const next = SCENARIOS[scenario()].terms;
    if (next === players.terms) return;
    drafts.set(players.terms, { players, party: partyCommander.value, enemies: enemyCommander.value });
    const draft = drafts.get(next);
    players = draft?.players ?? new RunPlayers(roster, new URLSearchParams(), next);
    partyCommander.value = draft?.party ?? defaults().party.kind;
    enemyCommander.value = draft?.enemies ?? defaults().enemies.kind;
    updateParty();
  });
  const writeCommanders = (url: URL) => {
    for (const [select, key] of sides) {
      if (select.value === defaults()[key].kind) url.searchParams.delete(key);
      else url.searchParams.set(key, select.value);
    }
  };

  const writeLevel = ({ searchParams }: URL) => {
    const { crypt, layouts } = SCENARIOS[scenario()];
    const written = {
      scene: crypt ? scenario() : null,
      quality: crypt ? quality.value : null,
      layout: layouts ? layout.value : null,
      dead: layouts && dead.value !== "0" ? dead.value : null,
      bodies: layouts && bodies.value !== "fade" ? bodies.value : null,
    };
    for (const [key, value] of Object.entries(written)) {
      if (value === null) searchParams.delete(key);
      else searchParams.set(key, value);
    }
  };

  context.own(() => {
    const url = new URL(location.href);
    players.write(url.searchParams);
    writeCommanders(url);
    url.searchParams.set("seed", seedInput.value);
    writeLevel(url);
    context.remember(url.href);
  });
  return {
    seedInput, get players() { return players; }, get scenario() { return scenario(); },
    get choices() { return { layout: layout.value as LayoutName, dead: Number(dead.value), passable: bodies.value === "fade" }; },
    writeLevel, quality, partyCommander, enemyCommander, writeCommanders,
  };
}

/** The 3D runtime is acquired on Start and kept for this screen's retries. */
export function bootDungeonSetup(context: ScreenContext): void {
  const setup = dungeonSetup(context);
  const start = find<HTMLButtonElement>("start", context.root);
  let play: (() => void) | null = null;
  let loading = false;
  start.disabled = false;
  start.textContent = "Start";
  start.addEventListener("click", async () => {
    if (loading) return;
    if (play) {
      play();
      return;
    }
    loading = true;
    start.disabled = true;
    try {
      play = await context.loading(async () => {
        const { bootDungeon } = await import("./main.ts");
        context.signal.throwIfAborted();
        const startRun = bootDungeon(context, setup);
        startRun();
        return startRun;
      });
    } catch (error) {
      if (context.signal.aborted) return;
      const note = find("setup-error", context.root);
      note.hidden = false;
      note.textContent = String(error);
      console.error(error);
    } finally {
      loading = false;
      if (!play && !context.signal.aborted) start.disabled = false;
    }
  }, { signal: context.signal });
}
