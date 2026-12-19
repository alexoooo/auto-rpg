/**
 * **The tournament**: how strong is each entrant (a mind on a character with a loadout) against
 * the field? Rated by Bradley-Terry on the Elo scale, the field's mean 1500, every game at once.
 * Each entrant meets a panel (`--against`, its default one or the ids given), never every other entrant.
 */
import { CONTEST_FIGURES, type BoutReading } from "../contest.ts";
import type { Evaluation, Table } from "../evaluation.ts";
import { ratingTable, type Game } from "../rating.ts";
import { TOURNAMENT_CASES, type TournamentCondition } from "./cases.ts";
import { createTournamentEntrants } from "./entrants.ts";
import { type GameContext, perContext } from "../../game/context.ts";

/** Each subject's rating over a table's bouts. */
function tableRatings({ subjects, cases }: Pick<Table<TournamentCondition, BoutReading>, "subjects" | "cases">) {
  const index = new Map(subjects.map((subject, k) => [subject.id, k]));
  const games: Game[] = cases.map(({ subjects: [left, right], reading }) => ({
    i: index.get(left)!,
    j: index.get(right)!,
    score: reading.score,
  }));
  return ratingTable(subjects.map((subject) => subject.id), games);
}

export const createTournamentIndex = perContext((context: GameContext) => {
  const { entrantSubjects } = createTournamentEntrants(context);

  const TOURNAMENT: Evaluation<TournamentCondition, BoutReading> = {
    id: "tournament",
    title: "The tournament",
    group: "fighters",
    question: "How strong is each entrant, a mind on a character with a loadout, against the field?",
    protocols: TOURNAMENT_CASES,
    defaultProtocol: "standard",
    analysis: {
      /**
       * The default panel: eight entrants, Option Mind's presets on each character and loadout of
       * the field at least once; chosen for variety, not strength.
       */
      panel: [
        "option-standard/man/buckler,club", "option-standard/skeleton/empty,club", "option-standard/man/buckler,sword",
        "option-standard/reptile/empty,empty", "option-standard/man/empty,sword", "option-standard/man/empty,empty",
        "option-standard/woman/empty,club", "option-standard/skeleton/empty,sword",
      ],
      /**
       * When a panel report is settled, on the pair score: a difference of 0.14 is about 100 Elo at
       * the field's middle; the prior's spread is the typical paired difference between same-kit
       * entrants.
       */
      settle: { figure: "score", delta: 0.14, alpha: 0.05, beta: 0.1, minimum: 10, prior: { sd: 0.44, weight: 4 } },
    },
    subjects: entrantSubjects,
    figures: CONTEST_FIGURES,
    /** Each subject's rating over the table, its interval and its record, best first. */
    summary(table) {
      const rated = tableRatings(table);
      return {
        lines: [
          "Bradley-Terry on the Elo scale over these bouts, the mean 1500, with its 95 % interval:",
          "",
          "| | Entrant | Rating | 95 % | Bouts | Won | Drawn | Lost |",
          "|---|---|---|---|---|---|---|---|",
          ...rated.map((one, k) => {
            const interval = one.interval.map((x) => x.toFixed(0)).join("-");
            const record = `${one.bouts} | ${one.wins} | ${one.draws} | ${one.losses}`;
            return `| ${k + 1} | ${one.id} | ${one.rating.toFixed(0)} | ${interval} | ${record} |`;
          }),
        ],
        json: rated.map((one) => ({ ...one, interval: [...one.interval] })),
      };
    },
  };

  return { TOURNAMENT };
});
