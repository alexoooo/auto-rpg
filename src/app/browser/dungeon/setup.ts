import { characterNamed } from "../../../core/bodies/models.ts";
import { HERO_CHARACTERS } from "../../../game/dungeon/actors.ts";
import { HeroSetup, linkedHero } from "./hero-setup.ts";
import { need as find } from "../dom.ts";
import { publicAssetUrl } from "../asset-url.ts";
import type { ScreenContext } from "../ui/screen.ts";
import { isSeed } from "../../../core/math/random.ts";
import type { DungeonBattle } from "../../../game/dungeon/map.ts";
import { LAYOUTS, type LayoutName } from "../../../game/dungeon/robbed/robbed-crypt.ts";
import { SCENARIOS, scenarioNamed, type DungeonScenario, type LevelChoices } from "./scenarios.ts";

/** A seed drawn at random. */
export const randomSeed = (): number => crypto.getRandomValues(new Uint32Array(1))[0];
/** Whether `text`, as a person types a seed or a link carries it, is one: ten digits at most, naming a seed (`isSeed`). */
export const isSeedText = (text: string): boolean => /^\d{1,10}$/.test(text) && isSeed(Number(text));

/** The Dungeon's start panel: what a person chose before the run (`dungeonSetup`). */
export interface DungeonSetup {
  readonly seedInput: HTMLInputElement;
  readonly hero: HeroSetup;
  /** The level chosen, and what is chosen of it where it can be laid out in more ways than one. */
  readonly scenario: DungeonScenario;
  readonly choices: LevelChoices;
  /** Writes the level and its layout to `url`, each only where it means something. */
  writeLevel(url: URL): void;
}

/** The Dungeon's setup owns its choices without constructing a renderer or world. */
function dungeonSetup(context: ScreenContext): DungeonSetup {
  const location = context.address;
  const need = <T extends HTMLElement>(id: string): T => find<T>(id, context.root);
  const heroChoices = need("hero-choices");
  const seedInput = need<HTMLInputElement>("seed");
  const picked = (): string => heroChoices.querySelector<HTMLInputElement>("input:checked")!.value;
  const setupQuery = new URLSearchParams(location.search);
  const linkedSeed = setupQuery.get("seed");
  seedInput.value = linkedSeed !== null && isSeedText(linkedSeed) ? linkedSeed : String(randomSeed());
  const opening = linkedHero(setupQuery);
  for (const character of HERO_CHARACTERS) {
    const { label: called, portrait: art } = characterNamed(character);
    const label = document.createElement("label");
    const input = document.createElement("input");
    const name = document.createElement("span");
    input.type = "radio";
    input.name = "hero";
    input.value = character;
    input.checked = character === opening;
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
  const scenes = need<HTMLSelectElement>("dungeon-level");
  const layout = need<HTMLSelectElement>("dungeon-layout");
  scenes.value = scenarioNamed(setupQuery.get("scene")) ?? "generated";
  const dead = need<HTMLSelectElement>("dungeon-dead");
  dead.value = setupQuery.get("dead") === "2" ? "2" : "0";
  const bodies = need<HTMLSelectElement>("dungeon-bodies");
  bodies.value = setupQuery.get("bodies") === "solid" ? "solid" : "fade";
  const linkedLayout = setupQuery.get("layout");
  layout.value = linkedLayout !== null && Object.hasOwn(LAYOUTS, linkedLayout) ? linkedLayout : "cut";
  const scenario = (): DungeonScenario => scenarioNamed(scenes.value)!;
  const showLevelFields = () => {
    const { layouts } = SCENARIOS[scenario()];
    for (const field of [layout, dead, bodies]) field.parentElement!.hidden = !layouts;
  };
  showLevelFields();
  const panel = need("hero-panel");
  const battleNow = (): DungeonBattle | null => SCENARIOS[scenario()].battle;
  let battle = battleNow();
  let hero = new HeroSetup(setupQuery, battle, context.signal);
  const show = () => {
    hero.pick(picked());
    panel.replaceChildren(hero.element);
  };
  show();
  heroChoices.addEventListener("change", show);
  if (hero.unread) Object.assign(need("setup-error"), { hidden: false, textContent: hero.unread });
  // A battle arms the hero its own way, so each has its own edits, kept when switching away and back.
  const drafts = new Map<DungeonBattle | null, HeroSetup>();
  scenes.addEventListener("change", () => {
    showLevelFields();
    const next = battleNow();
    if (next === battle) return;
    drafts.set(battle, hero);
    battle = next;
    hero = drafts.get(next) ?? new HeroSetup(new URLSearchParams(), next, context.signal);
    show();
  });

  const writeLevel = ({ searchParams }: URL) => {
    const { crypt, layouts } = SCENARIOS[scenario()];
    const written = {
      scene: crypt ? scenario() : null,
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
    hero.write(url.searchParams);
    url.searchParams.set("seed", seedInput.value);
    writeLevel(url);
    context.remember(url.href);
  });
  return {
    seedInput, get hero() { return hero; }, get scenario() { return scenario(); },
    get choices() { return { layout: layout.value as LayoutName, dead: Number(dead.value), passable: bodies.value === "fade" }; },
    writeLevel,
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
