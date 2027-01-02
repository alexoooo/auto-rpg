import { carriedName, type Carried, type Item, type Loadout } from "../../../core/bodies/items/carried.ts";
import { SIDES, type Side } from "../../../core/bodies/bilateral.ts";

/** How many of `item` there are in `items`. */
const count = (items: readonly Item[], item: Item): number => items.filter((one) => one === item).length;

/** The way on from a level won: a picker for each hand and the button that starts the next level. */
export interface NextLevel {
  /** Offers each hand what there is among `items`, beginning with `held`. */
  offer(items: readonly Item[], held: Loadout): void;
}

/**
 * **What a hero takes into the next level** (`#next-level`): each hand holds one of what he has, or nothing, and no more of a thing
 * than there are of it. `start` is given what the hands hold.
 */
export function nextLevel(holder: HTMLElement, { start, signal }: { start(held: Loadout): void; signal: AbortSignal }): NextLevel {
  let items: readonly Item[] = [];
  const pickers = Object.fromEntries(SIDES.map((hand) => {
    const picker = document.createElement("select");
    picker.setAttribute("aria-label", `${hand === "left" ? "Left" : "Right"} hand`);
    return [hand, picker];
  })) as Record<Side, HTMLSelectElement>;
  const held = (): Loadout => ({ left: pickers.left.value as Carried, right: pickers.right.value as Carried });
  /** A hand is not offered the last of a thing the other holds. */
  const refresh = () => {
    for (const hand of SIDES) {
      const other = held()[hand === "left" ? "right" : "left"];
      for (const one of pickers[hand].options) one.disabled = one.value === other && other !== "empty" && count(items, other) < 2;
    }
  };
  const go = document.createElement("button");
  go.type = "button";
  go.className = "action";
  go.textContent = "Next level";
  go.addEventListener("click", () => start(held()), { signal });
  for (const hand of SIDES) pickers[hand].addEventListener("change", refresh, { signal });
  holder.replaceChildren(pickers.left, pickers.right, go);
  return {
    offer(offered, holding) {
      items = offered;
      const choices: readonly Carried[] = ["empty", ...new Set(items)];
      for (const hand of SIDES) {
        const side = hand === "left" ? "Left" : "Right";
        pickers[hand].replaceChildren(...choices.map((carried) => new Option(`${side}: ${carriedName(carried)}`, carried)));
        pickers[hand].value = holding[hand];
      }
      refresh();
    },
  };
}
