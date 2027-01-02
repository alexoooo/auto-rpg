import "./help.css";
import type { ScreenContext } from "./screen.ts";

/**
 * **A screen's help**: its `dialog.help`, which lists its controls. Each button marked `data-help` opens it, and so does
 * the `?` key, which also closes it, as Escape does. While it is open the screen hears no key. A screen with a game
 * under way pauses it on the dialog's `toggle`.
 */
export function wireHelp(context: ScreenContext): void {
  const { root, signal } = context;
  const dialog = root.querySelector<HTMLDialogElement>("dialog.help");
  if (!dialog) return;
  root.addEventListener("click", ({ target }) => {
    if (target instanceof Element && target.closest("[data-help]")) dialog.showModal();
  }, { signal });
  window.addEventListener("keydown", (event) => {
    if (context.busy) return;
    if (dialog.open) {
      event.stopImmediatePropagation();
      if (event.key === "?" && !event.repeat) dialog.close();
      return;
    }
    const typing = event.target instanceof HTMLElement && event.target.matches("input, select, textarea");
    if (event.key !== "?" || event.repeat || typing) return;
    event.stopImmediatePropagation();
    dialog.showModal();
  }, { signal, capture: true });
}
