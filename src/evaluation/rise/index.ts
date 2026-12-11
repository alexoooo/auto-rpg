/**
 * **The Rise drill**: does an edge of the game's Stand up, begun once its entry admits the body, take
 * the body to the posture it goes to, and how long does it take? Rung `placed` begins it from its
 * own postures at rest, rung `moving` after the edge before it (`cases.ts`). Its summary is each
 * edge's profile: how often it is done and how long it takes, by how fast the body moved as it
 * was begun.
 */
import type { TechniqueName } from "../../skills/recovery/shared/technique.ts";
import type { Evaluation, Json, Subject } from "../evaluation.ts";
import type { BuiltTechnique, LinkReading, TechniqueReading } from "../technique.ts";
import { medianOf } from "../stats.ts";
import { createRiseCases, DRILLED, EDGES, type RiseCondition } from "./cases.ts";
import { type GameContext, perContext } from "../../game/context.ts";

/** The drilled edge's reading: the last of the case's techniques. */
const drilled = (reading: TechniqueReading): LinkReading => reading.links[reading.links.length - 1]!;

/** Whether the drilled edge was begun: a trial whose edge never was is no reading of it. */
const begun = (reading: TechniqueReading): boolean => drilled(reading).entry !== null;

/** Whether the drilled edge was done; null where it was not begun. */
const done = (reading: TechniqueReading): boolean | null => begun(reading) ? drilled(reading).end === "done" : null;

/** What the strip shows a trial as: its edge's end, passed only when its edge completes. */
const riseOutcome = (reading: TechniqueReading) => {
  const link = drilled(reading);
  return { label: link.end, passed: link.end === "done" };
};

/** The bands of the speed a body was begun at, m/s: still, slow, moving. */
const BANDS: readonly { readonly name: string; readonly below: number }[] = [
  { name: "under 0.1 m/s", below: .1 },
  { name: "0.1 to 0.5 m/s", below: .5 },
  { name: "0.5 m/s and over", below: Infinity },
];

/**
 * An edge's profile over trials (`profileOf`): its trials, those begun, those done, the median time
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

/** An edge's profile over trials: begun, done of those, the median time of those done, s, and the speeds begun at, m/s. */
function profileOf(links: readonly LinkReading[]): Profile {
  const entered = links.filter((link) => link.entry !== null);
  const finished = entered.filter((link) => link.end === "done");
  const speeds = entered.map((link) => link.entry!.speed);
  const endNames = [...new Set(entered.map((link) => link.end))];
  const ends = endNames.map((end): [string, number] => [end, entered.filter((link) => link.end === end).length]);
  return {
    trials: links.length,
    begun: entered.length,
    done: finished.length,
    seconds: medianOf(finished.map((link) => link.seconds)),
    speed: speeds.length ? [Math.min(...speeds), Math.max(...speeds)] : null,
    ends: Object.fromEntries(ends),
  };
}

export const createRiseIndex = perContext((context: GameContext) => {
  const TECHNIQUES = context.techniques;
  const { RISE_CASES } = createRiseCases(context);

  /** An edge as a subject: its technique's config. */
  const edgeSubject = (kind: string): Subject => {
    if (!Object.hasOwn(EDGES, kind)) throw new Error(`${kind} is no edge the Rise drill plays: ${DRILLED.join(", ")}`);
    const value = { kind };
    return { id: kind, label: TECHNIQUES[kind as TechniqueName].label, value };
  };

  const RISE: Evaluation<RiseCondition, TechniqueReading & Json, BuiltTechnique> = {
    id: "rise",
    title: "The Rise drill",
    group: "skills",
    question: "Does an edge of the game's Stand up, begun once its entry admits the body, take the body to its posture, and how fast?",
    protocols: RISE_CASES,
    defaultProtocol: "placed",
    analysis: {},
    subjects(choice) {
      return (choice.length > 0 ? choice : DRILLED).map((one) => typeof one !== "string" ? one : edgeSubject(one));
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
        of: (r) => done(r) ? drilled(r).seconds : null,
      },
      {
        name: "speed begun at",
        unit: "m/s, the centre of mass's, the median",
        kind: "median",
        better: "higher",
        of: (r) => drilled(r).entry?.speed ?? null,
      },
    ],
    /** Each edge's profile by body, and by the speed it was begun at. */
    summary({ subjects, cases }) {
      const f = (x: number | null, d = 2) => x === null ? "-" : x.toFixed(d);
      const profiles = subjects.map((subject) => {
        const mine = cases.filter((one) => one.subjects[0] === subject.id);
        const bodyOf = (condition: RiseCondition) => {
          if (!condition.left && condition.held === "empty") return condition.model;
          return `${condition.model} holding ${condition.left ?? "empty"},${condition.held}`;
        };
        const byModel = [...new Set(mine.map((one) => bodyOf(one.condition)))].map((model) => {
          const links = mine.filter((one) => bodyOf(one.condition) === model).map((one) => drilled(one.reading));
          return { model, ...profileOf(links) };
        });
        const begunLinks = mine.map((one) => drilled(one.reading)).filter((link) => link.entry !== null);
        const bySpeed = BANDS.map((band, k) => {
          const inBand = (link: LinkReading) => link.entry!.speed < band.below && (k === 0 || link.entry!.speed >= BANDS[k - 1]!.below);
          return { band: band.name, ...profileOf(begunLinks.filter(inBand)) };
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
