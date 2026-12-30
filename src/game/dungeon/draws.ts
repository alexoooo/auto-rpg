import { mulberry32 } from "../../core/math/rng.ts";

/** A whole number from 0 up to, and not including, `n`, drawn from a level's stream. */
export type Pick = (n: number) => number;

/** The stream of draws `seed` names. */
export function pickOf(seed: number): Pick {
  const random = mulberry32(seed);
  return n => Math.floor(random() * n);
}

/** Shuffles `items` in place: one draw an item, from the last down to the second. */
export function shuffle<T>(items: T[], pick: Pick): void {
  for (let i = items.length - 1; i > 0; i--) {
    const j = pick(i + 1);
    [items[i], items[j]] = [items[j], items[i]];
  }
}
