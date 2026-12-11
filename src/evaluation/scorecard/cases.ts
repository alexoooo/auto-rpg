/**
 * **The scorecard's cases**: a mind against itself, or on its body against a foe's body under that
 * body's own mind, each side read, at fixed gaps on the open stage. A set's gaps drawn again a
 * little shifted reads its spread: the same code on gaps 0.5 and 1 cm apart has read a mirror 10 to
 * 18 % silent, so a difference inside a set's spread is not a reading.
 */
import type { BodyModel } from "../../core/bodies/models.ts";
import { FIGHT_ENTRY } from "../../minds/catalog/catalog.ts";
import { mindOf, seatBody, sideCharacters, type Cases } from "../evaluation.ts";
import { type GameContext, mindFaultsOf, perContext } from "../../game/context.ts";
import { bySeat } from "../../game/arena/seat.ts";
import { readScorecard, type ScorecardReading } from "./read.ts";

/** One bout's conditions: the set's draw (0 its first, each next its gaps shifted by `SHIFT` more) and the gap, m. */
export type ScorecardCondition = { readonly draw: number; readonly gap: number };

/** How far each draw's gaps are shifted from the last's, m. */
const SHIFT = .005;

/** `gap` on draw `draw`, m: shifted `SHIFT` a draw. */
export const drawnGap = (gap: number, draw: number): number => Number((gap + draw * SHIFT).toFixed(4));

/** The Warrior's first draw's gaps, 24 from 2.65 to 5.41 m: the scorecard's and the match's. */
export const WARRIOR_GAPS: readonly number[] = Object.freeze(Array.from({ length: 24 }, (_, k) => Number((2.65 + .12 * k).toFixed(4))));

/**
 * A protocol: the subject's body, empty-handed; the foe's, empty-handed under the mind its body plays
 * in the game (`defaultMind`), where it is not the subject on its own body again; the first draw's
 * gaps, m; how many draws; the longest a bout plays, s. A change here is a new protocol.
 */
type Protocol = {
  readonly body: BodyModel;
  readonly foe?: BodyModel;
  readonly gaps: readonly number[];
  readonly draws: number;
  readonly seconds: number;
};

/** The Warrior on itself, 24 gaps from 2.65 to 5.41 m, three draws, two minutes a bout. */
const WARRIOR: Protocol = Object.freeze({ body: "man", gaps: WARRIOR_GAPS, draws: 3, seconds: 120 });

/** The Warrior on itself as `WARRIOR`, nine draws: a reading the three draws' spread cannot tell apart. */
const WARRIOR_DRAWN: Protocol = Object.freeze({ ...WARRIOR, draws: 9 });

/**
 * The Warrior against the Skeleton under its own mind, as `WARRIOR_DRAWN`: the Skeleton falls
 * easily, so how soon the bout ends reads the Warrior's attack on a lying foe.
 */
const WARRIOR_SKELETON: Protocol = Object.freeze({ ...WARRIOR_DRAWN, foe: "skeleton" });

export const createScorecardCases = perContext((context: GameContext) => {
  const mindFaults = mindFaultsOf(context);
  const EMPTY = { left: "empty", right: "empty" } as const;

  function scorecardCases(protocol: Protocol): Cases<ScorecardCondition, ScorecardReading> {
    const conditions = Array.from({ length: protocol.draws }, (_, draw) =>
      protocol.gaps.map((gap) => ({ draw, gap: drawnGap(gap, draw) }))).flat();
    const foe = protocol.foe ?? protocol.body;
    return {
      arity: 1,
      play: protocol,
      conditions,
      seconds: protocol.seconds,
      faults: (value, _condition, seat) => {
        const spec = seatBody(protocol.body, EMPTY, seat);
        return mindFaults(mindOf(value), spec, { entry: FIGHT_ENTRY }).map((fault) => `${protocol.body}: ${fault}`);
      },
      world: ([value], { gap }, engine, [seat]) => ({
        kind: "bout", engine, tape: [],
        recipe: {
          level: "open",
          left: protocol.body,
          right: foe,
          gap,
          loadouts: { left: EMPTY, right: EMPTY },
          minds: protocol.foe ? { left: mindOf(value), right: context.defaultMind(protocol.foe, EMPTY) } : bySeat(() => mindOf(value)),
          capSeconds: protocol.seconds,
          ...sideCharacters({ left: protocol.body, right: foe }, protocol.foe ? { left: seat } : { left: seat, right: seat }),
        },
      }),
      read: readScorecard,
    };
  }

  /** Every protocol the scorecard may be played on, by name. */
  const SCORECARD_CASES: Readonly<Record<string, Cases<ScorecardCondition, ScorecardReading>>> = Object.freeze({
    warrior: scorecardCases(WARRIOR),
    "warrior-drawn": scorecardCases(WARRIOR_DRAWN),
    "warrior-skeleton": scorecardCases(WARRIOR_SKELETON),
  });

  return { SCORECARD_CASES };
});
