/**
 * **The baseline evaluation**: each competence of one mind's configuration on the Warrior, its
 * walk, punch, stand-up and fights, in one command (`Evaluation.every`), a result a competence, so
 * a later change reads what it touches against the same result (`--previous`). Its opponents
 * are minds' presets outside the subject (`OPPONENTS`), never its own earlier one.
 */
import type { Evaluation, Figure, Json, Table } from "../evaluation.ts";
import type { BuiltCase } from "../evaluation.ts";
import type { BuiltBout } from "../bout.ts";
import { stepBlows } from "../contest.ts";
import type { FallReading } from "../fall.ts";
import type { LocomotionCondition } from "../locomotion/cases.ts";
import type { StrikeCondition } from "../strike/cases.ts";
import { createLocomotionIndex, LOCOMOTION_FIGURES, locomotionSummary } from "../locomotion/index.ts";
import { createRisingTargetIndex, FALL_FIGURES } from "../rising-target/index.ts";
import { createStrikeIndex } from "../strike/index.ts";
import { createBaselineCases, OPPONENTS, type BaselineFight, type BaselinePart, type BaselineReading, type FightReading } from "./cases.ts";
import { type GameContext, perContext } from "../../game/context.ts";

/** A baseline reading of competence `P`. */
type PartReading<P extends BaselinePart> = Extract<BaselineReading, { readonly part: P }>;

/** `figures` read on `part`'s readings alone, each named for its competence. */
function partFigures<P extends BaselinePart>(part: P, figures: readonly Figure<PartReading<P>>[]): Figure<BaselineReading>[] {
  /** Whether `reading` is one of `part`'s. */
  const isPart = (reading: BaselineReading): reading is PartReading<P> => reading.part === part;
  return figures.map((figure) => ({
    ...figure,
    name: `${part}: ${figure.name}`,
    of: (reading, side) => isPart(reading) ? figure.of(reading, side) : null,
  }));
}

/** The stand-up (`FALL_FIGURES`): the falls made, and on them stood within the target's time, stood, and the failure-inclusive median. */
const STAND_FIGURES = FALL_FIGURES as readonly Figure<FallReading & Json>[];

const FIGHT_FIGURES: readonly Figure<FightReading & Json>[] = [
  { name: "score", unit: "a win 1, a draw a half", kind: "mean", better: "higher", of: (r) => r.score },
  { name: "won", unit: "share of bouts", kind: "rate", better: "higher", of: (r) => r.won },
  { name: "margin", unit: "own life less the other's at the verdict", kind: "mean", better: "higher", of: (r) => r.margin },
];

/** What the blows of the step just played in the bout `built` brought the subject of `fight` over its foe, a second (`stepBlows`). */
function leadOf(built: BuiltBout, { side }: BaselineFight): number {
  const share = (seat: "left" | "right", life = 0) => life / built.duel.duelists[seat].pool.total;
  const left = stepBlows(built, (own, other) => share("right", other.wound?.life) - share("left", own.wound?.life));
  return side === "left" ? left : -left;
}

/** Each fight's score by opponent and side. */
function fightSummary({ subjects, cases }: Table<Json, BaselineReading>): { lines: readonly string[]; json: Json } {
  const rows = subjects.flatMap((subject) => OPPONENTS.flatMap((foe) => (["left", "right"] as const).map((side) => {
    const bouts = cases.filter((one) => {
      const fight = one.condition as BaselineFight;
      return one.subjects[0] === subject.id && fight.foe === foe && fight.side === side;
    });
    const readings = bouts.map((one) => one.reading as FightReading);
    return {
      subject: subject.id,
      foe,
      side,
      bouts: readings.length,
      wins: readings.filter((r) => r.won).length,
      draws: readings.filter((r) => r.score === .5).length,
      score: readings.length ? readings.reduce((sum, r) => sum + r.score, 0) / readings.length : null,
    };
  })));
  return {
    lines: [
      "| Subject | Opponent | Side | Bouts | Wins | Draws | Score |",
      "|---|---|---|---|---|---|---|",
      ...rows.map((r) => {
        const score = r.score === null ? "-" : r.score.toFixed(2);
        return `| ${r.subject} | ${r.foe} | ${r.side} | ${r.bouts} | ${r.wins} | ${r.draws} | ${score} |`;
      }),
    ],
    json: rows,
  };
}

export const createBaselineIndex = perContext((context: GameContext) => {
  const { mindSubjects } = createLocomotionIndex(context);
  const { fallSummary } = createRisingTargetIndex(context);
  const { STRIKE } = createStrikeIndex(context);
  const { BASELINE_CASES } = createBaselineCases(context);

  const STRIKE_FIGURES = STRIKE.figures.filter((figure) => ["landed", "landed on the body", "admitted", "fell"].includes(figure.name));

  const BASELINE: Evaluation<Json, BaselineReading, BuiltCase> = {
    id: "baseline",
    title: "The baseline evaluation",
    group: "fighters",
    question: "What can one mind's configuration do on the Warrior: walk, punch, stand up and fight?",
    protocols: BASELINE_CASES,
    defaultProtocol: "walk",
    every: true,
    analysis: {},
    /**
     * A learning environment's percept, a second: `lead`, the life the blows of the step just played took of the
     * foe less what they took of the subject, each a share of its full life, so that summed over a fight it is the
     * margin, the drain, which takes as much of both, apart.
     */
    percepts: { lead: (built, condition) => leadOf(built as BuiltBout, condition as BaselineFight) },
    subjects: (choice) => {
      const chosen = mindSubjects(choice, ["option-standard"]);
      if (chosen.length !== 1) throw new Error("the baseline reads one mind");
      return chosen;
    },
    figures: [
      ...partFigures("walk", LOCOMOTION_FIGURES),
      ...partFigures("punch", STRIKE_FIGURES),
      ...partFigures("stand-up", STAND_FIGURES),
      ...partFigures("fight", FIGHT_FIGURES),
    ],
    summary(table) {
      const part = table.cases[0]?.reading.part;
      switch (part) {
        case "walk": return locomotionSummary(table as Table<LocomotionCondition, PartReading<"walk">>);
        case "punch": return STRIKE.summary(table as Table<StrikeCondition, PartReading<"punch">>);
        case "stand-up": return fallSummary(table as Table<Json, PartReading<"stand-up">>, false);
        case "fight": return fightSummary(table);
        case undefined: return { lines: [], json: null };
        default: {
          const never: never = part;
          throw new Error(`no baseline competence ${String(never)}`);
        }
      }
    },
  };

  return { BASELINE };
});
