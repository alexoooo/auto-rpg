/**
 * **The court task**: does a mind bring its striker round the obstacle court's column into its
 * swing's window, without touching the furniture or falling? From each spawn, at each gap, against
 * a target that stands or walks across the line. The subject is the approaching mind; the
 * reference is Option Mind.
 */
import { recordingKey } from "../../core/world/recording.ts";
import { mindSubject, type Evaluation, type Subject, type SubjectChoice } from "../evaluation.ts";
import { sha256Text } from "../sha256.ts";
import { createCourtCases, type CourtCondition, type CourtReading } from "./cases.ts";
import { type GameContext, perContext } from "../../game/context.ts";

export const createCourtIndex = perContext((context: GameContext) => {
  const { controllers: CONTROLLERS, minds: MINDS } = context.catalog;
  const { COURT_CASES } = createCourtCases(context);

  const COURT: Evaluation<CourtCondition, CourtReading> = {
    id: "court",
    title: "The court task",
    group: "skills",
    question: "Does a mind bring its striker round the court's column into its swing's window, clear of the furniture and on its feet?",
    protocols: COURT_CASES,
    defaultProtocol: "standard",
    analysis: {},
    /** The minds named, by id or kind or given whole. None names Option Mind. */
    subjects(choice) {
      const subjectOf = (one: SubjectChoice[number]): Subject => {
        if (typeof one !== "string") return mindSubject(one.id, one.label, one.value, one);
        if (Object.hasOwn(MINDS, one)) return mindSubject(one, MINDS[one].label, MINDS[one].config, MINDS[one]);
        if (Object.hasOwn(CONTROLLERS, one)) return mindSubject(one, CONTROLLERS[one].label, CONTROLLERS[one].defaults);
        throw new Error(`${one} is no mind: name a mind (${Object.keys(MINDS).join(", ")}), a kind, or a config`);
      };
      return (choice.length > 0 ? choice : ["option-standard"]).map(subjectOf);
    },
    figures: [
      { name: "arrived", unit: "share of cases", kind: "rate", better: "higher", of: (r) => r.arrived !== null },
      { name: "arrival", unit: "s, of those arrived", kind: "median", better: "lower", of: (r) => r.arrived },
      { name: "furniture contact", unit: "steps", kind: "mean", better: "lower", of: (r) => r.contactSteps },
      { name: "falls", unit: "a case", kind: "mean", better: "lower", of: (r) => r.falls },
    ],
    /** Each subject's cases as a table, in the conditions' order. */
    summary({ subjects, cases }) {
      const rows = cases.map(({ subjects: [id], condition, reading }) => ({ subject: id, ...condition, ...reading }));
      /** One row of the table: a case's conditions and what it came to. */
      const line = (row: (typeof rows)[number]) => {
        const arrived = row.arrived?.toFixed(2) ?? "never";
        return `| ${row.model} | ${row.gap} | ${row.side} | ${row.target} | ${arrived} | ${row.contactSteps} | ${row.falls} |`;
      };
      return {
        lines: subjects.flatMap((subject) => [
          `${subject.label} (${sha256Text(recordingKey(subject.value)).slice(0, 16)})`, "",
          "| Striker | Gap, m | Side | Target | Arrived, s | Furniture contact steps | Falls |",
          "|---|---|---|---|---|---|---|",
          ...rows.filter((row) => row.subject === subject.id).map(line),
          "",
        ]),
        json: rows,
      };
    },
  };

  return { COURT };
});
