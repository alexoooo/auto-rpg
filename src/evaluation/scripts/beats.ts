import { STAND_ORDERS, type Orders } from "../../minds/orders.ts";
import type { SensedBody } from "../../minds/command/senses.ts";
import { scriptEntry, type OrderScript, type ScriptConfig } from "../../game/arena/order-script.ts";

/**
 * **A beat's move**: the body's own judgement (`own`, no orders), standing (`stand`), holding a
 * range of the foe from `near` to `far` m (`range`), going round it to one `side` where that is told, or
 * attacking the foe (`strike`). The foe is the first other body that is still in the fight.
 */
type BeatMove =
  | { readonly kind: "own" }
  | { readonly kind: "stand" }
  | { readonly kind: "range"; readonly near: number; readonly far: number; readonly side?: -1 | 0 | 1 }
  | { readonly kind: "strike" };

/** One beat of a script: its move, for `seconds`. */
interface Beat {
  readonly seconds: number;
  readonly move: BeatMove
}

/**
 * **Beats' config**: each beat's move given as orders for the beat's seconds, in turn and round
 * again from the bout's first step; with no beats, the body is left to its own judgement throughout.
 */
export interface BeatsConfig extends ScriptConfig {
  readonly kind: "beats";
  readonly beats: readonly Beat[];
}

/** What is wrong with `config`'s beats, each a sentence. */
function beatsFaults(config: BeatsConfig): string[] {
  const beats: unknown = config.beats;
  if (!Array.isArray(beats)) return ["beats: a list of beats"];
  return (beats as readonly Beat[]).flatMap((beat, i) => {
    const move = beat?.move;
    const at = `beats.${i}`;
    if (!(Number.isFinite(beat?.seconds) && beat.seconds > 0)) return [`${at}.seconds: a positive time`];
    switch (move?.kind) {
      case "own": case "stand": case "strike": return [];
      case "range": {
        const ranged = Number.isFinite(move.near) && move.near >= 0 && Number.isFinite(move.far) && move.far >= move.near;
        const sided = move.side === undefined || [-1, 0, 1].includes(move.side);
        return ranged && sided ? [] : [`${at}.move: a range from near to far, m, not negative, and its side, if any, -1, 0 or 1`];
      }
      default: return [`${at}.move: own, stand, range or strike`];
    }
  });
}

/** The move `beats` give `seconds` in: the beat that time falls in, round again; none with no beats. */
function moveAt(beats: readonly Beat[], seconds: number): BeatMove | null {
  if (beats.length === 0) return null;
  let period = 0;
  for (const beat of beats) period += beat.seconds;
  let left = seconds - period * Math.floor(seconds / period);
  for (const beat of beats) {
    if (left < beat.seconds) return beat.move;
    left -= beat.seconds;
  }
  return beats[beats.length - 1]!.move;
}

/** `move` as orders on `foe`: none for the body's own judgement; standing where it names a foe and none is sensed. */
function ordersOf(move: BeatMove, foe: SensedBody | undefined): Orders | null {
  switch (move.kind) {
    case "own": return null;
    case "stand": return STAND_ORDERS;
    case "range": return foe ? { move: { ...move, focus: foe.id }, face: null } : STAND_ORDERS;
    case "strike": return foe ? { face: null, foes: [foe.id] } : STAND_ORDERS;
    default: {
      const never: never = move;
      throw new Error(`no beat move ${JSON.stringify(never)}`);
    }
  }
}

/** **Beats** (`BeatsConfig`): it keeps no memory but which move it is on. */
function beating({ beats }: BeatsConfig): OrderScript {
  const state = { phase: "" };
  return {
    state,
    orders({ time, others }) {
      const move = moveAt(beats, time);
      state.phase = move?.kind ?? "";
      return move && ordersOf(move, others.find((other) => other.fighting));
    },
    get status() { return { phase: state.phase, reason: "" }; },
  };
}

/**
 * **Beats** (`beating`): what a drill's opponent is ordered by, a script of moves; as it starts,
 * pressing forward, half a metre to 0.7 m off the foe.
 */
export const BEATS = scriptEntry<BeatsConfig>({
  defaults: { kind: "beats", beats: [{ seconds: 1, move: { kind: "range", near: .5, far: .7 } }] },
  keys: { kind: true, beats: true }, faults: beatsFaults,
  create: beating,
});
