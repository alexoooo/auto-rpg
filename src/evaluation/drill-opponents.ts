import type { MindConfig } from "../minds/catalog/config.ts";
import type { BeatsConfig } from "../minds/command/beats.ts";
import type { CommanderConfig } from "../minds/command/kind.ts";
import { optionsOf, standingOptions, type OptionMindConfig } from "../minds/option/assembly/config.ts";
import { ORDERS_OPTION } from "../minds/option/options/kinds.ts";
import { BONK_OPTION, STRAIGHT_PUNCH_OPTION, SWORD_THRUST_OPTION, type StrikeKindPart } from "../minds/option/options/strike-kinds.ts";
import { deepFreeze } from "../core/state.ts";
import { type GameContext, perContext } from "../game/context.ts";

/** On a rhythm: a strike ordered for 2 s, then a stand for 1 s. */
const RHYTHM = [{ seconds: 2, move: { kind: "strike" } }, { seconds: 1, move: { kind: "stand" } }] as const;

/**
 * **A drill's opponent**: what it is called, its mind, and the Commander that leads it on its rhythm (`BeatsConfig`), where it keeps one.
 */
interface DrillOpponent {
  readonly label: string;
  readonly mind: MindConfig;
  readonly commander?: CommanderConfig;
}

/** Beats as a Commander's config (`BEATS`). */
const beats = (list: BeatsConfig["beats"]): BeatsConfig => ({ kind: "beats", beats: list });

/**
 * The bout recipe's right side as `opponent` plays it, beside the left's mind and Commander: its
 * mind, and its Commander where it keeps one.
 */
export function opposed(left: { readonly mind: MindConfig; readonly commander?: CommanderConfig }, opponent: DrillOpponent) {
  return { minds: { left: left.mind, right: opponent.mind },
    commanders: { ...(left.commander ? { left: left.commander } : {}), ...(opponent.commander ? { right: opponent.commander } : {}) } };
}

export const createDrillOpponents = perContext((context: GameContext) => {
  const { minds: MINDS } = context.catalog;

  /** The drills' Option Mind (`option-ranked`): its body layer, its rate and its rise, on its priors with no tree searched. */
  const OPTION = MINDS["option-ranked"]!.config as OptionMindConfig;

  /** The drill's stationary and travelling choices from the registered fighter's configuration. */
  const STANDING_OPTIONS = standingOptions(OPTION, context.catalog.partLookup);

  /** What it is built of (`optionsOf`). */
  const OPTIONS = optionsOf(OPTION, context.catalog.partLookup);

  const WALKS = OPTIONS.filter((option) => option.kind === "walk-to");

  /**
   * Option Mind standing where it is (`STANDING_OPTIONS`), its hands at guard, throwing nothing and
   * taking no orders: what an opponent that stands or strikes is made from.
   */
  const AT_GUARD: MindConfig = deepFreeze({ ...OPTION, options: STANDING_OPTIONS });

  /**
   * **Who is struck**: `AT_GUARD` with its arms lowered at its sides (the `lowered` guard), covering
   * nothing, so its marks are open and a failed trial is the striker's.
   */
  const STANDS: MindConfig = deepFreeze({
    ...AT_GUARD,
    tuning: { ...OPTION.tuning, parts: { ...OPTION.tuning?.parts, guard: { kind: "lowered" } } },
  });

  /** Who is struck moving: `STANDS` going where it is ordered, throwing nothing. */
  const MOVES: MindConfig = deepFreeze({ ...STANDS, options: [ORDERS_OPTION.defaults, ...STANDING_OPTIONS] });

  /**
   * A body that goes where it is ordered and, ordered at its foe, walks into the window of one of
   * the strikes of `kinds` and throws it, each as Option Mind's entrant configures it (each body's
   * record), and out of its foe's reach as Option Mind does, its hands otherwise at guard. A kind
   * Option Mind does not offer is a defect here: an opponent without it would strike nothing.
   */
  function striking(kinds: readonly StrikeKindPart[]): MindConfig {
    const missing = kinds.filter((kind) => !OPTIONS.some((option) => option.kind === kind.defaults.kind));
    if (missing.length > 0) {
      const names = missing.map((kind) => kind.defaults.kind).join(", ");
      throw new Error(`Option Mind offers no ${names}, so a drill opponent striking with it strikes nothing`);
    }
    const strikes = OPTIONS.filter((option) => kinds.some((kind) => kind.defaults.kind === option.kind));
    return deepFreeze({ ...AT_GUARD, options: [ORDERS_OPTION.defaults, ...strikes, ...WALKS, ...STANDING_OPTIONS] });
  }

  /** Option Mind's straight punch with either hand, at the trunk's middle. */
  const PUNCHES = striking([STRAIGHT_PUNCH_OPTION]);

  /**
   * **Each drill opponent**, by the id a drill names it by: a mind that plays its part, led on its
   * rhythm where it has one. None is on a menu.
   */
  const DRILL_OPPONENTS: Readonly<Record<string, DrillOpponent>> = deepFreeze({
    "drill-stand": { label: "Drill: stand, arms lowered", mind: STANDS },
    "drill-punch": { label: "Drill: punch on a rhythm", mind: PUNCHES, commander: beats(RHYTHM) },
    "drill-club": { label: "Drill: club on a rhythm", mind: striking([BONK_OPTION]), commander: beats(RHYTHM) },
    "drill-sword": { label: "Drill: sword on a rhythm", mind: striking([SWORD_THRUST_OPTION]), commander: beats(RHYTHM) },
    "drill-press": {
      label: "Drill: press forward",
      mind: MOVES,
      commander: beats([{ seconds: 1, move: { kind: "range", near: .5, far: .7 } }]),
    },
  });

  /**
   * The opponent of id `id`: a drill opponent (`DRILL_OPPONENTS`), else a preset a person may pick
   * (`MINDS`), its own judgement unled; undefined for neither.
   */
  const opponentOf = (id: string): DrillOpponent | undefined => {
    if (Object.hasOwn(DRILL_OPPONENTS, id)) return DRILL_OPPONENTS[id];
    return Object.hasOwn(MINDS, id) ? { label: MINDS[id]!.label, mind: MINDS[id]!.config } : undefined;
  };

  return { opponentOf, STANDS, MOVES, DRILL_OPPONENTS };
});
