/**
 * **The unseen report**: how far does a mind carry to a loadout no mind is rated on? Each mind on
 * each character and held-out panel loadout it fits, against Option Mind with sword and buckler on the
 * same character, on each side. Beside the tournament's ratings, never in them.
 */
import { loadoutKey } from "../../core/bodies/items/carried.ts";
import { offered } from "../../minds/catalog/controller.ts";
import { mindSubject, type Evaluation, type Subject, type SubjectChoice } from "../evaluation.ts";
import { createUnseenCases, type UnseenCondition, type UnseenReading } from "./cases.ts";
import { type GameContext, perContext } from "../../game/context.ts";

type RecordRow = { mind: string; on: string; bouts: number; won: number; drawn: number; lost: number };

export const createUnseenIndex = perContext((context: GameContext) => {
  const { controllers: CONTROLLERS, minds: MINDS } = context.catalog;
  const { UNSEEN_CASES } = createUnseenCases(context);

  const UNSEEN: Evaluation<UnseenCondition, UnseenReading> = {
    id: "unseen",
    title: "The unseen report",
    group: "fighters",
    question: "How far does a mind carry to a loadout no mind is rated on?",
    protocols: UNSEEN_CASES,
    defaultProtocol: "standard",
    analysis: {},
    /** The minds named, or every mind a person may pick (`MindPreset.offered`) that fits an unrated loadout on some character. */
    subjects(choice) {
      const subjectOf = (one: SubjectChoice[number]): Subject => {
        if (typeof one !== "string") return mindSubject(one.id, one.label, one.value, one);
        if (Object.hasOwn(MINDS, one)) {
          return mindSubject(one, MINDS[one].label, MINDS[one].config, { models: MINDS[one].models, character: MINDS[one].character });
        }
        if (Object.hasOwn(CONTROLLERS, one)) return mindSubject(one, CONTROLLERS[one].label, CONTROLLERS[one].defaults);
        throw new Error(`${one} is no mind`);
      };
      const subjects = (choice.length > 0 ? choice : Object.keys(MINDS).filter((id) => offered(MINDS[id]!))).map(subjectOf);
      const cases = UNSEEN_CASES.standard;
      if (choice.length > 0) return subjects;
      const fitsSome = (subject: Subject) =>
        cases.conditions.some((condition) => cases.faults!(subject.value, condition, subject).length === 0);
      return subjects.filter(fitsSome);
    },
    figures: [
      { name: "won", unit: "share of bouts", kind: "rate", better: "higher", of: (r) => r.winner === r.side },
      { name: "drawn", unit: "share of bouts", kind: "rate", better: "higher", of: (r) => r.winner === null },
      { name: "lost", unit: "share of bouts", kind: "rate", better: "lower", of: (r) => r.winner !== null && r.winner !== r.side },
    ],
    /** Each mind's won, drawn and lost on each character and loadout. */
    summary({ subjects, cases }) {
      const byMind = new Map(subjects.map(({ id }) => [id, new Map<string, RecordRow>()]));
      for (const { subjects: [mind], condition, reading } of cases) {
        const byLoadout = byMind.get(mind);
        if (!byLoadout) continue;
        const on = `${condition.model} ${loadoutKey(condition.loadout)}`;
        let row = byLoadout.get(on);
        if (!row) {
          row = { mind, on, bouts: 0, won: 0, drawn: 0, lost: 0 };
          byLoadout.set(on, row);
        }
        row.bouts++;
        if (reading.winner === null) row.drawn++;
        else if (reading.winner === reading.side) row.won++;
        else row.lost++;
      }
      const rows = [...byMind.values()].flatMap(group => [...group.values()]);
      return {
        lines: ["| Mind | Character and hands | Bouts | Won | Drawn | Lost |", "|---|---|---|---|---|---|",
          ...rows.map((row) => `| ${row.mind} | ${row.on} | ${row.bouts} | ${row.won} | ${row.drawn} | ${row.lost} |`)],
        json: rows,
      };
    },
  };

  return { UNSEEN };
});
