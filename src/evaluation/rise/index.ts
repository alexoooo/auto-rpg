/**
 * **The Rise drill**: does a way up, begun once its entry admits the body, stand it, and how long
 * does it take? Rung `placed` begins it from its own postures at rest, rung `moving` as a fall leaves
 * the body (`cases.ts`). Its summary is each way up's profile: how often it is done and how long it
 * takes, by how fast the body moved as it was begun.
 */
import type { TechniqueName } from "../../skills/recovery/shared/technique.ts";
import type { Evaluation, Json, Subject } from "../evaluation.ts";
import type { BuiltTechnique, TechniqueReading } from "../technique.ts";
import { medianOf } from "../stats.ts";
import { createRiseCases, type RiseCondition } from "./cases.ts";
import { type GameContext, perContext } from "../../game/context.ts";

/** Whether the way up was begun: a trial that never began it is no reading of it. */
const begun = (reading: TechniqueReading): boolean => reading.entry !== null;

/** Whether the way up was done; null where it was not begun. */
const done = (reading: TechniqueReading): boolean | null => begun(reading) ? reading.end === "done" : null;

/** What the strip shows a trial as: the way up's end, passed only where it was done. */
const riseOutcome = ({ end }: TechniqueReading) => ({ label: end, passed: end === "done" });

/** The bands of the speed a body was begun at, m/s: still, slow, moving. */
const BANDS: readonly { readonly name: string; readonly below: number }[] = [
  { name: "under 0.1 m/s", below: .1 },
  { name: "0.1 to 0.5 m/s", below: .5 },
  { name: "0.5 m/s and over", below: Infinity },
];

/**
 * A way up's profile over trials (`profileOf`): its trials, those begun, those done, the median time
 * of those done, s, the slowest and fastest speed begun at, m/s (null where none was begun), and
 * how many of those begun ended each way, by the end's name.
 */
type Profile = {
  readonly trials: number;
  readonly begun: number;
  readonly done: number;
  readonly seconds: number | null;
  readonly speed: readonly [number, number] | null;
  readonly ends: { readonly [end: string]: number };
};

/** The profile of `trials` (`Profile`). */
function profileOf(trials: readonly TechniqueReading[]): Profile {
  const entered = trials.filter(begun);
  const finished = entered.filter((one) => one.end === "done");
  const speeds = entered.map((one) => one.entry!.speed);
  const endNames = [...new Set(entered.map((one) => one.end))];
  const ends = endNames.map((end): [string, number] => [end, entered.filter((one) => one.end === end).length]);
  return {
    trials: trials.length,
    begun: entered.length,
    done: finished.length,
    seconds: medianOf(finished.map((one) => one.seconds)),
    speed: speeds.length ? [Math.min(...speeds), Math.max(...speeds)] : null,
    ends: Object.fromEntries(ends),
  };
}

export const createRiseIndex = perContext((context: GameContext) => {
  const TECHNIQUES = context.techniques;
  const { RISE_CASES, DRILLED } = createRiseCases(context);

  /** A way up as a subject: its technique's config. */
  const wayUpSubject = (kind: string): Subject => {
    if (!DRILLED.includes(kind as TechniqueName)) throw new Error(`${kind} is no way up the Rise drill plays: ${DRILLED.join(", ")}`);
    return { id: kind, label: TECHNIQUES[kind as TechniqueName].label, value: { kind } };
  };

  const RISE: Evaluation<RiseCondition, TechniqueReading & Json, BuiltTechnique> = {
    id: "rise",
    title: "The Rise drill",
    group: "skills",
    question: "Does a way up, begun once its entry admits the body, stand it, and how fast?",
    protocols: RISE_CASES,
    defaultProtocol: "placed",
    analysis: {},
    subjects(choice) {
      return (choice.length > 0 ? choice : DRILLED).map((one) => typeof one !== "string" ? one : wayUpSubject(one));
    },
    outcome: riseOutcome,
    figures: [
      { name: "done", unit: "share of trials begun", kind: "rate", better: "higher", of: (r) => done(r) },
      { name: "begun", unit: "share of trials", kind: "rate", better: "higher", of: (r) => begun(r) },
      {
        name: "time",
        unit: "s from begun to done, the median",
        kind: "median",
        better: "lower",
        of: (r) => done(r) ? r.seconds : null,
      },
      {
        name: "speed begun at",
        unit: "m/s, the centre of mass's, the median",
        kind: "median",
        better: "higher",
        of: (r) => r.entry?.speed ?? null,
      },
    ],
    /** Each way up's profile by body, and by the speed it was begun at. */
    summary({ subjects, cases }) {
      const f = (x: number | null, d = 2) => x === null ? "-" : x.toFixed(d);
      const profiles = subjects.map((subject) => {
        const mine = cases.filter((one) => one.subjects[0] === subject.id);
        const bodyOf = (condition: RiseCondition) => {
          if (!condition.left && condition.held === "empty") return condition.model;
          return `${condition.model} holding ${condition.left ?? "empty"},${condition.held}`;
        };
        const byModel = [...new Set(mine.map((one) => bodyOf(one.condition)))].map((model) => {
          return { model, ...profileOf(mine.filter((one) => bodyOf(one.condition) === model).map((one) => one.reading)) };
        });
        const entered = mine.map((one) => one.reading).filter(begun);
        const bySpeed = BANDS.map((band, k) => {
          const inBand = ({ entry }: TechniqueReading) => entry!.speed < band.below && (k === 0 || entry!.speed >= BANDS[k - 1]!.below);
          return { band: band.name, ...profileOf(entered.filter(inBand)) };
        });
        return { subject: subject.id, label: subject.label, byModel, bySpeed };
      });
      const row = (name: string, p: Profile) => {
        const speed = p.speed ? `${f(p.speed[0])} to ${f(p.speed[1])}` : "-";
        const ends = Object.entries(p.ends).map(([end, n]) => `${end} ${n}`).join(", ") || "-";
        return `| ${name} | ${p.begun}/${p.trials} | ${p.done}/${p.begun} | ${f(p.seconds)} | ${speed} | ${ends} |`;
      };
      return {
        lines: profiles.flatMap((p) => [
          `${p.label} (${p.subject}):`,
          "",
          "| Body or speed begun at | Begun | Done | Time, s | Speed begun at, m/s | Ends |",
          "|---|---|---|---|---|---|",
          ...p.byModel.map((one) => row(one.model, one)),
          ...p.bySpeed.filter((one) => one.trials > 0).map((one) => row(one.band, one)),
          "",
        ]),
        json: profiles,
      };
    },
  };

  return { RISE };
});
