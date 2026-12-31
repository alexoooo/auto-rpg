/**
 * Which screen an address opens: the main menu, the arena, the crowd fight, the dungeon, the lab, the ratings or tools.
 *
 * Pure and free of the DOM. The persistent shell reads it for direct entry, internal navigation and browser history.
 */

export type Route = "menu" | "arena" | "crowd" | "dungeon" | "lab" | "ratings" | "tools";

const PLAY_PARAM = "play";

/** The menu: the directory the game is served from, which is `/auto-rpg/` on GitHub Pages. */
export const MENU_HREF = "./";

/** The screen `?play=` names; without one, the menu. */
export function routeFor(search: string): Route {
  const play = new URLSearchParams(search).get(PLAY_PARAM);
  return play === "arena" || play === "crowd" || play === "dungeon" || play === "lab" || play === "ratings" || play === "tools"
    ? play
    : "menu";
}

/**
 * The address of a screen, relative so it keeps the path it is resolved against. The rest of
 * `search` is kept: a screen's own settings (the Dungeon's `?layout=`, say) survive a trip through
 * the menu.
 */
export function playHref(route: Exclude<Route, "menu">, search = ""): string {
  const query = new URLSearchParams(search);
  query.set(PLAY_PARAM, route);
  return `?${query}`;
}
