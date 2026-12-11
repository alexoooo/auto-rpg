/**
 * **A page's console handle taken off** (`__arena`, `__crowd`, `__dungeon`, `__lab`): `window`'s
 * `name`, where the handle there is still the one of the page drawn by `engine`; a page that
 * followed it keeps its own.
 */
export function unhookConsole(name: string, engine: unknown): void {
  const hooked: unknown = Reflect.get(window, name);
  if (typeof hooked === "object" && hooked !== null && "engine" in hooked && hooked.engine === engine) Reflect.deleteProperty(window, name);
}
