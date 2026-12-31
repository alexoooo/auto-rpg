import { levelsOf } from "../levels.ts";
import { SIDES, type Duel } from "./duel.ts";
import type { Verdict } from "./fight.ts";

/** Seconds of physical aftermath shown before the Arena holds its final view. */
const AFTERMATH_SECONDS = 3;
/** Defeated bodies stay loose throughout the aftermath; survivors retain their own control. */
const AFTERMATH_LEVELS = Object.freeze({
  wake: 0, rest: 0, company: 0, clear: 0, beside: 0, apart: 0, pause: 0, settle: AFTERMATH_SECONDS,
});

/**
 * The Arena's playback preserves the verdict and lets defeated bodies fall under gravity before
 * stopping; given `until`, s of the bout's clock, it stops there: a saved trial where its scoring
 * stopped. Whoever steps the bout stops where it is `done`.
 */
export function arenaPlayback(duel: Duel, until = Infinity) {
  const { world } = duel;
  const state = { verdict: null as Verdict | null };
  const settle = () => {
    if (!duel.verdict) {
      state.verdict = null;
      return;
    }
    if (state.verdict === duel.verdict) return;
    state.verdict = duel.verdict;
    const { winner, ending } = state.verdict;
    const asks = SIDES.map(side => {
      const { body } = duel.duelists[side];
      return { side, level: body.level, at: body.physical.centre, waited: null, passable: false,
        out: ending !== "time" && side !== winner ? 0 : null };
    });
    levelsOf(asks, AFTERMATH_LEVELS).forEach((level, i) => duel.duelists[SIDES[i]!].body.setLevel(level));
  };
  const hook = world.sense(settle);
  /** The steps left to play: to `until`, or to the end of the verdict's aftermath. */
  const left = () => {
    const toUntil = until - duel.clock;
    const toAftermathEnd = duel.verdict ? duel.verdict.time + AFTERMATH_SECONDS - duel.clock : Infinity;
    return Math.round(Math.min(toUntil, toAftermathEnd) * world.hz);
  };
  return {
    /** Whether nothing is left to play. */
    get done(): boolean { return left() <= 0; },
    dispose(): void { hook.dispose(); },
  };
}
