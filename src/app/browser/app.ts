/** The persistent shell mounts one screen and owns each navigation's lifetime. */
import "./app.css";
import "./menu.css";
import "./ui/corners.css";
import "./ui/game-hud.css";
import "./ui/setup.css";
import "./ui/mind.css";
import "./ui/attributes.css";
import "./ui/skills.css";
import { MENU_HREF, playHref, routeFor, type Route } from "../../game/route.ts";
import type { Contenders } from "./arena/contenders.ts";
import { Music, type Mood } from "./audio/music.ts";
import { need } from "./dom.ts";
import { isolatePage } from "./isolate.ts";
import { wireHelp } from "./ui/help.ts";
import { soundMenu } from "./ui/sound-menu.ts";
import { paintLoading, screenLifetime, screenTask, type NavigationOptions, type ScreenContext, type ScreenLifetime } from "./ui/screen.ts";

declare const __BUILD_TIME__: string;

const outlet = need("app-root");
const overlay = need("app-loading");
const label = need("loading-label");
overlay.removeAttribute("style");
const errorNote = need("loading-error");
const retry = need<HTMLButtonElement>("loading-retry");
const state = { current: null as { lifetime: ScreenLifetime; context: ScreenContext } | null,
  drafts: new Map<Route, string>(), pending: new Set<symbol>(), reveal: null as symbol | null };
const music = new Music();
/** The music each screen opens with: none where a person works rather than plays. */
const OPENING: Readonly<Record<Route, Mood | null>> = {
  menu: "calm", tools: "calm", arena: "calm", dungeon: "calm", crowd: "fight", lab: null, ratings: null,
};
const modules = {
  arena: () => import("./arena/contenders.ts"), dungeon: () => import("./dungeon/setup.ts"), lab: () => import("./lab/setup.ts"),
  ratings: () => import("./ratings/main.ts"),
};

/** Shows a screen's markup, a sound menu in each place it keeps for one (`data-sound`), and its help ready to open. */
async function mount(source: Promise<{ default: string }>, context: ScreenContext): Promise<void> {
  const { default: html } = await source;
  context.signal.throwIfAborted();
  const template = document.createElement("template");
  template.innerHTML = html;
  for (const place of template.content.querySelectorAll("[data-sound]")) {
    place.replaceWith(soundMenu(context.signal));
  }
  context.root.replaceChildren(template.content);
  wireHelp(context);
}

async function open(route: Route, context: ScreenContext): Promise<void> {
  const root = context.root;
  const check = () => context.signal.throwIfAborted();
  /** What a screen needs before it reads its address: the skills' fits, the AIs from files there are and those the address names. */
  const loadSetup = async () => {
    const [{ CONTEXT }, { listAIs }, { loadPackages }] = await Promise.all([
      import("./context.ts"), import("./ui/ai-files.ts"), import("../package/named.ts"),
    ]);
    check();
    const named = [...new URLSearchParams(context.address.search).values()];
    await Promise.all([CONTEXT.catalog.loadFitData(), listAIs(), loadPackages(named)]);
    check();
  };
  if (route !== "menu" && route !== "tools" && route !== "arena") await loadSetup();
  switch (route) {
    case "menu": {
      document.title = "Auto-RPG";
      await mount(import("./menu.html?raw"), context);
      const built = need<HTMLTimeElement>("menu-build-time", root);
      built.dateTime = __BUILD_TIME__;
      built.textContent = new Date(built.dateTime).toLocaleString(undefined, {
        year: "numeric", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZoneName: "short",
      });
      for (const to of ["dungeon", "arena", "ratings", "lab"] as const) {
        const button = need(`menu-${to}`, root);
        button.addEventListener("click", () => {
          const href = state.drafts.get(to) ?? playHref(to, context.address.search);
          context.navigate(href, { setup: true });
        });
        const preload = () => { void modules[to]().catch(() => {}); };
        button.addEventListener("pointerenter", preload, { once: true });
        button.addEventListener("focus", event => { if (event.relatedTarget) preload(); }, { once: true });
      }
      need("menu-tools", root).addEventListener("click", () => context.navigate(playHref("tools"), { setup: true }));
      return;
    }
    case "tools": {
      document.title = "Tools · Auto-RPG";
      await mount(import("./tools.html?raw"), context);
      return;
    }
    case "arena": {
      document.title = "Arena · Auto-RPG";
      const { arenaContenders, opensArenaSetup } = await modules.arena();
      await mount(import("./arena/screen.html?raw"), context);
      const prepare = async (entry: Contenders | null) => {
        const [world, { bootArena }] = await Promise.all([
          import("./worker/client.ts").then(({ arenaWorldWorker }) => arenaWorldWorker(context.signal)),
          import("./arena/main.ts"), loadSetup(),
        ]);
        check();
        await bootArena(context, entry, world);
      };
      if (!opensArenaSetup(context)) return context.loading(() => prepare(null));
      const contenders = arenaContenders(context);
      // Paint the live pickers before constructing any WebGL scenes or Mind editors.
      await paintLoading(context.signal);
      return prepare(contenders);
    }
    case "crowd": {
      document.title = "Crowd fight · Auto-RPG";
      await import("./arena/crowd.css");
      check();
      await mount(import("./arena/crowd.html?raw"), context);
      const { bootCrowd } = await import("./arena/crowd.ts");
      check();
      return bootCrowd(context);
    }
    case "dungeon": {
      document.title = "Dungeon · Auto-RPG";
      await import("./dungeon/style.css");
      check();
      await mount(import("./dungeon/screen.html?raw"), context);
      const { bootDungeonSetup } = await modules.dungeon();
      check();
      return bootDungeonSetup(context);
    }
    case "lab": {
      document.title = "Lab · Auto-RPG";
      await import("./lab/style.css");
      check();
      const { labAddress } = await import("./setup.ts");
      check();
      const address = labAddress(context.address.search);
      if (address.scenario === null) {
        await mount(import("./lab/select.html?raw"), context);
        const { showScenarios } = await modules.lab();
        check();
        return showScenarios(address, context);
      }
      await mount(import("./lab/screen.html?raw"), context);
      const { bootLab } = await import("./lab/main.ts");
      check();
      return bootLab({ ...address, scenario: address.scenario }, context);
    }
    case "ratings": {
      document.title = "Ratings · Auto-RPG";
      await import("./ratings/style.css");
      check();
      await mount(import("./ratings/screen.html?raw"), context);
      const { bootRatings } = await modules.ratings();
      check();
      return bootRatings(context);
    }
    default: {
      const unknown: never = route;
      throw new Error(`no screen for ${String(unknown)}`);
    }
  }
}

function focusScreen(root: HTMLElement): void {
  const targets = root.querySelectorAll<HTMLElement>("[data-initial-focus], canvas, button:not(:disabled), a[href]");
  const preferred = Array.from(targets).find(element => element.hasAttribute("data-initial-focus") && element.checkVisibility());
  (preferred ?? Array.from(targets).find(element => element.checkVisibility()))?.focus();
}

function navigate(href: string, options: NavigationOptions = {}): void {
  const address = new URL(href, location.href);
  const route = routeFor(address.search);
  state.current?.lifetime.dispose();
  state.pending.clear();
  state.reveal = null;
  overlay.classList.remove("leaving");
  if (address.href !== location.href) {
    if (options.replace) history.replaceState(null, "", address);
    else history.pushState(null, "", address);
  }
  music.play(OPENING[route]);
  const lifetime = screenLifetime();
  const root = document.createElement("div");
  root.id = "screen-root";
  root.dataset.screen = route;
  outlet.replaceChildren(root);
  errorNote.hidden = true;
  retry.hidden = true;
  const context: ScreenContext = {
    root, address, signal: lifetime.signal, autostart: !options.setup, music,
    get busy() { return state.pending.size > 0 || state.reveal !== null; }, own: lifetime.own, navigate,
    replace(href) {
      lifetime.signal.throwIfAborted();
      address.href = new URL(href, address).href;
      history.replaceState(null, "", address);
    },
    remember(href) { state.drafts.set(route, href); },
    async loading(task) {
      lifetime.signal.throwIfAborted();
      const token = Symbol();
      state.pending.add(token);
      const previousFocus = document.activeElement;
      overlay.classList.remove("leaving");
      overlay.hidden = false;
      root.inert = true;
      root.setAttribute("aria-busy", "true");
      const paint = () => paintLoading(lifetime.signal);
      let failed = true;
      try {
        label.textContent = "Loading…";
        await paint();
        const result = await screenTask(task(paint), lifetime.signal);
        failed = false;
        return result;
      }
      finally {
        state.pending.delete(token);
        if (!lifetime.signal.aborted && state.pending.size === 0) {
          const reveal = Symbol();
          state.reveal = reveal;
          try {
            if (!failed && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
              overlay.classList.add("leaving");
              // The scene stays frozen through the overlay's opacity transition, milliseconds.
              await screenTask(new Promise<void>(resolve => setTimeout(resolve, 140)), lifetime.signal);
            }
            if (!lifetime.signal.aborted) {
              overlay.hidden = true;
              root.inert = false;
              root.removeAttribute("aria-busy");
              if (previousFocus instanceof HTMLElement && root.contains(previousFocus) && previousFocus.checkVisibility()) {
                previousFocus.focus();
              } else focusScreen(root);
            }
          } finally { if (state.reveal === reveal) state.reveal = null; }
        }
      }
    },
  };
  state.current = { lifetime, context };
  const immediate = route === "menu" || route === "tools" || route === "arena";
  if (immediate) {
    overlay.hidden = true;
    root.inert = false;
  }
  const opening = immediate ? open(route, context)
    : context.loading(() => open(route, context));
  void opening
    .then(() => {
      if (!lifetime.signal.aborted && !root.contains(document.activeElement)) focusScreen(root);
    }).catch((error: unknown) => {
      if (lifetime.signal.aborted) return;
      console.error(error);
      lifetime.dispose();
      overlay.hidden = false;
      root.inert = true;
      label.textContent = "Unable to open the game";
      errorNote.hidden = false;
      errorNote.textContent = error instanceof Error ? error.message : String(error);
      retry.hidden = false;
      retry.focus();
    });
}

document.addEventListener("keydown", event => {
  if (!overlay.hidden && event.target instanceof Node && !overlay.contains(event.target)) event.stopImmediatePropagation();
}, { capture: true });
for (const type of ["keydown", "keyup", "pointerdown", "pointermove"])
  overlay.addEventListener(type, event => event.stopPropagation());
retry.addEventListener("click", () => navigate(location.href, { replace: true, setup: true }));
need("loading-menu").addEventListener("click", () => navigate(MENU_HREF));
document.addEventListener("click", (event) => {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>("a[href]") : null;
  if (!link || link.target || link.hasAttribute("download")) return;
  const url = new URL(link.href);
  if (url.origin !== location.origin || url.pathname !== location.pathname || (url.search === location.search && url.hash)) return;
  event.preventDefault();
  navigate(url.href, { setup: true });
});
window.addEventListener("popstate", () => navigate(location.href, { replace: true, setup: true }));
window.addEventListener("pagehide", () => state.current?.lifetime.dispose());
window.addEventListener("pageshow", event => { if (event.persisted) navigate(location.href, { replace: true, setup: true }); });
import.meta.hot?.dispose(() => state.current?.lifetime.dispose());
void isolatePage().catch((error: unknown) => console.warn("the page runs its minds in the world's thread:", error));
navigate(location.href, { replace: true });
