import { characterNamed, modelCharacter, modelLabel, type BodyModel } from "../../../core/bodies/models.ts";
import { HEROES, RunPlayers } from "./run-players.ts";
import { COMMANDERS } from "../../registration/commanders.ts";
import type { CommanderEntry } from "../../../minds/command/kind.ts";
import { need as find } from "../dom.ts";
import { publicAssetUrl } from "../asset-url.ts";
import type { ScreenContext } from "../ui/screen.ts";
import { isSeed } from "../../../core/math/random.ts";
import { MOST_COMPANIONS } from "../../../game/dungeon/run.ts";

export type DungeonScenario = "generated" | "reference" | "random-crypt";

/** A seed drawn at random. */
export const randomSeed = (): number => crypto.getRandomValues(new Uint32Array(1))[0];
/** Whether `text`, as a person types a seed or a link carries it, is one: ten digits at most, naming a seed (`isSeed`). */
export const isSeedText = (text: string): boolean => /^\d{1,10}$/.test(text) && isSeed(Number(text));

/** The scenario `text` names, as the scene's menu and the address write it. */
export function scenarioOf(text: string): DungeonScenario {
  if (text === "generated" || text === "reference" || text === "random-crypt") return text;
  throw new Error(`unknown crypt scenario ${JSON.stringify(text)}`);
}

/** Whether a scenario is drawn with the reference chamber's look, in place of the generated level's. */
export function usesReferenceLook(scenario: DungeonScenario): boolean {
  switch (scenario) {
    case "generated": return false;
    case "reference": case "random-crypt": return true;
    default: {
      const never: never = scenario;
      throw new Error(`unknown crypt scenario ${JSON.stringify(never)}`);
    }
  }
}

/** The Dungeon's start panel: what a person chose before the run (`dungeonSetup`). */
export interface DungeonSetup {
  readonly seedInput: HTMLInputElement;
  /** The value of the input checked in `group`. */
  choice(group: HTMLElement): string;
  readonly players: RunPlayers;
  readonly scenario: HTMLFieldSetElement;
  readonly quality: HTMLSelectElement;
  readonly partyCommander: HTMLSelectElement;
  readonly enemyCommander: HTMLSelectElement;
  /** `url` with each side's Commander, and none where it is the default (the picker's first). */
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
  for (const hero of HEROES) {
    const label = document.createElement("label");
    const input = document.createElement("input");
    const name = document.createElement("span");
    input.type = "radio";
    input.name = "hero";
    input.value = hero;
    input.checked = hero === (setupQuery.get("hero") ?? "man");
    name.textContent = modelLabel(hero);
    label.append(input, name);
    const art = characterNamed(modelCharacter(hero)).portrait;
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
  if (!heroChoices.querySelector<HTMLInputElement>("input:checked")) {
    heroChoices.querySelector<HTMLInputElement>("input")!.checked = true;
  }
  const linkedCompanions = (setupQuery.get("companions") ?? "")
    .split(",")
    .filter((value): value is BodyModel => HEROES.some(hero => hero === value))
    .slice(0, MOST_COMPANIONS);
  companionCount.querySelector<HTMLInputElement>(`input[value="${linkedCompanions.length}"]`)!.checked = true;
  const players = new RunPlayers(need("run-players"), setupQuery);
  const selectedHero = () => HEROES.find(model => model === choice(heroChoices))!;
  players.show(selectedHero(), linkedCompanions);
  const updateParty = () => {
    const hero = selectedHero();
    const at = HEROES.indexOf(hero);
    const count = Number(choice(companionCount));
    players.show(hero, Array.from({ length: count }, (_, i) => HEROES[(at + 1 + i) % HEROES.length]!));
  };
  heroChoices.addEventListener("change", updateParty);
  companionCount.addEventListener("change", updateParty);

  const scenario = need<HTMLFieldSetElement>("dungeon-scene");
  const quality = need<HTMLSelectElement>("dungeon-quality");
  const requestedScene = new URLSearchParams(location.search).get("scene");
  const initialScene = requestedScene === "reference" || requestedScene === "random-crypt" ? requestedScene : "generated";
  scenario.querySelector<HTMLInputElement>(`input[value="${initialScene}"]`)!.checked = true;
  quality.value = new URLSearchParams(location.search).get("quality") === "reduced" ? "reduced" : "high";
  const chooseScenario = () => {
    const reference = usesReferenceLook(scenarioOf(choice(scenario)));
    quality.parentElement!.hidden = !reference;
  };
  scenario.addEventListener("change", chooseScenario);
  chooseScenario();
  // Each side's Commander, offered from every one that leads that side (`COMMANDERS`, `CommanderEntry.sides`), by kind as the
  // address carries it (`?party=`, `?enemies=`): the first offered unless it names another, and a kind it cannot take is said.
  const partyCommander = need<HTMLSelectElement>("party-commander");
  const enemyCommander = need<HTMLSelectElement>("enemy-commander");
  const unknownCommanders: string[] = [];
  for (const [select, key, side] of [[partyCommander, "party", "party"], [enemyCommander, "enemies", "enemies"]] as const) {
    select.replaceChildren(...Object.entries(COMMANDERS).filter(([, entry]) => (entry as CommanderEntry).sides.includes(side))
      .map(([kind, entry]) => Object.assign(document.createElement("option"), { value: kind, textContent: entry.label })));
    const kind = setupQuery.get(key);
    if (kind === null) continue;
    if ([...select.options].some((option) => option.value === kind)) {
      select.value = kind;
      continue;
    }
    const leader = select.selectedOptions[0]?.textContent ?? "none";
    unknownCommanders.push(`No Commander ${JSON.stringify(kind)} leads the ${side}; ${leader} does.`);
  }
  if (unknownCommanders.length > 0) Object.assign(need("setup-error"), { hidden: false, textContent: unknownCommanders.join(" ") });
  /** `url` with each side's Commander, and none where it is the default (the picker's first). */
  const writeCommanders = (url: URL) => {
    for (const [select, key] of [[partyCommander, "party"], [enemyCommander, "enemies"]] as const) {
      if (select.selectedIndex === 0) url.searchParams.delete(key);
      else url.searchParams.set(key, select.value);
    }
  };

  context.own(() => {
    const url = new URL(location.href);
    players.write(url.searchParams);
    writeCommanders(url);
    url.searchParams.set("seed", seedInput.value);
    url.searchParams.set("scene", choice(scenario));
    url.searchParams.set("quality", quality.value);
    context.remember(url.href);
  });
  return { seedInput, choice, players, scenario, quality, partyCommander, enemyCommander, writeCommanders };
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
      play = await context.loading("Preparing your expedition", async () => {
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
