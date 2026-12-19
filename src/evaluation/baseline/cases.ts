/**
 * **The baseline evaluation's cases**: each competence of one mind's configuration on the Warrior,
 * a protocol each, every one another evaluation's cases played by this subject:
 *
 * - `walk`: the Locomotion drill's screen (`LOCOMOTION_CASES`);
 * - `punch`: the Strike drill's still and walk rungs (`STRIKE_CASES`), thrown by the mind's first
 *   action;
 * - `stand-up`: the stand-up target's falls (`RISING_TARGET_CASES`) risen by the whole mind on the
 *   fall bed (`buildFall`), as every mind is: shoved by the target's impulse, again while it holds
 *   it, its stand verified;
 * - `fight`: the standard match's bouts (`MATCH`'s loadouts, level and gaps) against each opponent,
 *   a mind's preset (`OPPONENTS`), on each side, under the game's verdict.
 *
 * The subject's character (its preset's, `Subject.character`) is its body's in every one. Each
 * reading carries its competence (`part`), and a fight's is the subject's own side's.
 */
import { SIDES } from "../../game/arena/duel.ts";
import { CAP_SECONDS } from "../../game/arena/fight.ts";
import { loadoutKey, type Loadout } from "../../core/bodies/items/carried.ts";
import { REPRESENTATIVE } from "../loadouts.ts";
import type { MindConfig } from "../../minds/catalog/config.ts";
import { presetFitsModel } from "../../minds/catalog/controller.ts";
import { modelHolding, type BodyModel } from "../../core/bodies/models.ts";

import { deepFreeze } from "../../core/state.ts";
import { readBout } from "../contest.ts";
import type { BuiltCase, Cases, Json, Reader, Subject } from "../evaluation.ts";
import { mindOf, seatBody, sideCharacters, type Seat } from "../evaluation.ts";
import { readFall, type FallReading } from "../fall.ts";
import type { LocomotionReading } from "../locomotion/read.ts";
import type { StrikeReading } from "../strike/read.ts";
import type { BuiltBout } from "../bout.ts";

import { FIGHT_ENTRY, describeMind } from "../../minds/catalog/catalog.ts";
import { createLocomotionCases, type LocomotionCondition } from "../locomotion/cases.ts";
import { createRisingTargetCases, type TargetCondition } from "../rising-target/cases.ts";
import { createStrikeCases, type StillCondition, type StrikeSubject } from "../strike/cases.ts";
import { type GameContext, mindFaultsOf, perContext } from "../../game/context.ts";
import { type ArenaSeat as Side, otherSeat as otherSide } from "../../game/arena/seat.ts";

/** The body every competence is read on. */
const BODY: BodyModel = "man";

/** The minds a subject fights, by preset: Option Mind's, so a configuration is read against the game's. */
export const OPPONENTS = deepFreeze(["option-standard"]);

/** The Strike drill's rungs the punch is read on. */
const RUNGS = deepFreeze(["still", "walk"] as const);

type Rung = typeof RUNGS[number];

/** A fight's conditions: the opponent, the subject's side, both sides' loadout, and the gap, m, on the open stage. */
export type BaselineFight = { readonly foe: string; readonly side: Side; readonly loadout: Loadout; readonly gap: number };

type BaselinePunch = StillCondition & { readonly rung: Rung };

/**
 * What a fight came to for the subject: a win 1, a draw a half; its life less the other's at the
 * verdict; how it ended and when, s; the blows landed.
 */
export type FightReading = {
  readonly score: number;
  readonly margin: number;
  readonly won: boolean;
  readonly ending: string;
  readonly seconds: number;
  readonly blows: number;
};

/** A baseline reading: its competence's reading, and which competence it is. */
export type BaselineReading =
  | (LocomotionReading & { readonly part: "walk" })
  | (StrikeReading & { readonly part: "punch" })
  | (FallReading & { readonly part: "stand-up" })
  | (FightReading & { readonly part: "fight" });

export type BaselinePart = BaselineReading["part"];

/** `read`'s readings carried as `part`'s. */
function tagged<R extends Json>(part: BaselinePart, reader: Reader<R>): Reader<BaselineReading> {
  return {
    afterStep: () => reader.afterStep(),
    get ended() { return reader.ended; },
    reading: () => ({ ...(reader.reading() as object), part }) as BaselineReading,
  };
}

/** The standard match's loadouts and gaps on the open stage, the subject and its opponent on the Warrior. */
const FIGHTS = deepFreeze({ loadouts: REPRESENTATIVE, gaps: [3, 4, 5], capSeconds: CAP_SECONDS });

export const createBaselineCases = perContext((context: GameContext) => {
  const { minds: MINDS } = context.catalog;
  const mindFaults = mindFaultsOf(context);
  const { LOCOMOTION_CASES } = createLocomotionCases(context);
  const { RISING_TARGET_CASES } = createRisingTargetCases(context);
  const { STRIKE_CASES } = createStrikeCases(context);

  /**
   * The subject's first strike, as the Strike drill's subject, by its skill; null for a mind with
   * none. The subject's value is the mind's config, so the strike's subject is a `Json` too.
   */
  function strikeSubject(value: Json): (StrikeSubject & Json) | null {
    const body = modelHolding(BODY, { left: "empty", right: "empty" });
    const skill = describeMind(context.catalog, body, mindOf(value))?.executors[0]?.kind;
    return skill === undefined ? null : { mind: value as MindConfig & Json, skill };
  }

  const walkCases = (): Cases<Json, BaselineReading, BuiltCase> => {
    const inner = LOCOMOTION_CASES.screen!;
    return {
      arity: 1,
      play: { walk: inner.play },
      seconds: inner.seconds,
      conditions: inner.conditions.filter((one) => one.model === BODY),
      faults: (value, condition, subject) => inner.faults?.(value, condition as LocomotionCondition, subject) ?? [],
      world: (values, condition, engine, seats) => inner.world(values, condition as LocomotionCondition, engine, seats),
      read: (built, condition) => tagged("walk", inner.read(built as never, condition as LocomotionCondition)),
    };
  };

  const punchCases = (): Cases<Json, BaselineReading, BuiltCase> => {
    const rungOf = (condition: Json) => {
      const { rung, ...rest } = condition as BaselinePunch;
      return { inner: STRIKE_CASES[rung]!, condition: rest as StillCondition };
    };
    return {
      arity: 1,
      play: { punch: Object.fromEntries(RUNGS.map((rung) => [rung, STRIKE_CASES[rung]!.play])), action: "first" },
      seconds: Math.max(...RUNGS.map((rung) => STRIKE_CASES[rung]!.seconds)),
      conditions: RUNGS.flatMap((rung) => STRIKE_CASES[rung]!.conditions
        .filter((one) => one.model === BODY)
        .map((one) => ({ rung, ...one }))),
      faults: (value, condition, subject) => {
        const striking = strikeSubject(value);
        const { inner, condition: own } = rungOf(condition);
        return striking ? inner.faults?.(striking, own, subject) ?? [] : ["a mind with no action to punch with"];
      },
      world: ([value], condition, engine, seats) => {
        const { inner, condition: own } = rungOf(condition);
        return inner.world([strikeSubject(value!)], own, engine, seats);
      },
      read: (built, condition) => {
        const { inner, condition: own } = rungOf(condition);
        return tagged("punch", inner.read(built as BuiltBout, own));
      },
    };
  };

  const standUpCases = (): Cases<Json, BaselineReading, BuiltCase> => {
    const inner = RISING_TARGET_CASES.standard!;
    return {
      arity: 1,
      play: { "stand-up": inner.play, riser: "the whole mind" },
      seconds: inner.seconds,
      conditions: inner.conditions.filter((one) => one.model === BODY),
      faults: (value, condition, subject) => inner.faults!(value, condition as TargetCondition, subject),
      world: (values, condition, engine, seats) => inner.world(values, condition as TargetCondition, engine, seats),
      read: (built) => tagged("stand-up", readFall(built as never)),
    };
  };

  /** Why the mind of `value` (the subject's, or the preset `foe`'s) cannot fight on the Warrior carrying `loadout`. */
  function fighterFaults(mind: MindConfig, loadout: Loadout, who: Pick<Subject, "models"> & Seat): readonly string[] {
    if (!presetFitsModel(who, BODY)) {
      return [`named calibration allows ${who.models?.join(", ") || "no bodies"}; ${BODY} is unavailable`];
    }
    const faults = mindFaults(mind, seatBody(BODY, loadout, who), { entry: FIGHT_ENTRY });
    return faults.map((fault) => `carrying ${loadoutKey(loadout)}: ${fault}`);
  }

  const fightCases = (): Cases<Json, BaselineReading, BuiltCase> => {
    const conditions: BaselineFight[] = [];
    for (const foe of OPPONENTS) {
      for (const side of SIDES) {
        for (const loadout of FIGHTS.loadouts) {
          for (const gap of FIGHTS.gaps) conditions.push({ foe, side, loadout, gap });
        }
      }
    }
    return {
      arity: 1,
      play: { fight: FIGHTS, opponents: OPPONENTS },
      seconds: FIGHTS.capSeconds,
      conditions,
      faults: (value, condition, subject) => {
        const { foe, loadout } = condition as BaselineFight;
        const other = MINDS[foe]!;
        const own = fighterFaults(mindOf(value), loadout, subject ?? {});
        const foes = fighterFaults(other.config, loadout, other).map((fault) => `${foe}: ${fault}`);
        return [...own, ...foes];
      },
      world: ([value], condition, engine, [seat]) => {
        const { foe, side, loadout, gap } = condition as BaselineFight;
        const other = MINDS[foe]!;
        const foeSide: Side = otherSide(side);
        return { kind: "bout", engine, tape: [], recipe: {
          level: "open",
          left: BODY,
          right: BODY,
          gap,
          loadouts: { left: loadout, right: loadout },
          minds: { [side]: mindOf(value), [foeSide]: other.config } as Record<Side, MindConfig>,
          capSeconds: FIGHTS.capSeconds,
          ...sideCharacters({ left: BODY, right: BODY }, { [side]: seat, [foeSide]: other }),
        } };
      },
      read: (built, condition) => {
        const bout = readBout(built as BuiltBout);
        const { side } = condition as BaselineFight;
        const mine = side === "left";
        return {
          afterStep: () => bout.afterStep(),
          get ended() { return bout.ended; },
          reading: (): BaselineReading => {
            const r = bout.reading();
            return {
              part: "fight",
              score: mine ? r.score : 1 - r.score,
              margin: mine ? r.margin : -r.margin,
              won: r.winner === side,
              ending: r.ending,
              seconds: r.seconds,
              blows: r.blows,
            };
          },
        };
      },
    };
  };

  /** The baseline's protocols, each a competence, in the order one command plays them. */
  const BASELINE_CASES: Readonly<Record<BaselinePart, Cases<Json, BaselineReading, BuiltCase>>> = Object.freeze({
    walk: walkCases(),
    punch: punchCases(),
    "stand-up": standUpCases(),
    fight: fightCases(),
  });

  return { BASELINE_CASES };
});
