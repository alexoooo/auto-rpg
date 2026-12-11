import { isRefused, type Refused } from "../core/refusal.ts";
/**
 * **The runner**: an evaluation's cases for its subjects, each under a key that changes only when
 * something it plays changes; the cases not yet played, played on lanes; and what the complete
 * rows give each subject.
 */
import type { EngineName } from "../core/physics/engines.ts";
import { recordingKey } from "../core/world/recording.ts";

import { boutSeedOf } from "../game/arena/duel.ts";
import type { CaseWorld, Evaluation, Json, Subject, Table } from "./evaluation.ts";
import { runLanes, type Spawn } from "./lanes.ts";
import { pairsOf, type Schedule } from "./schedule.ts";
import type { Row } from "./play.ts";
import { sha256Text } from "./sha256.ts";
import { mean, median, pairBootstrap, wilson, type Estimate } from "./stats.ts";
import type { ArenaSeat as Side } from "../game/arena/seat.ts";

/** One case: its subjects by id (a contest's left first), condition and world; how long it may last, s; its key. */
export interface Case {
  readonly subjects: readonly string[];
  readonly condition: Json;
  readonly world: CaseWorld;
  readonly seconds: number;
  readonly key: string;
}

/** The unit of evidence: in a contest, one condition with each side on the left; else one case. */
export type Unit = readonly Case[];

/**
 * **A condition left unplayed** for its subjects (a contest's pair), and why: each seated subject's
 * faults there (`Cases.faults`), prefixed with its id.
 */
interface Dropped {
  readonly subjects: readonly string[];
  readonly condition: Json;
  readonly reasons: readonly string[];
}

/** What a worker is given to play a case, as plain data. */
interface CaseJob {
  readonly evaluation: string;
  readonly protocol: string;
  readonly key: string;
  readonly condition: Json;
  readonly world: CaseWorld;
  readonly seconds: number;
}

/**
 * A case's key: the digest of the question it answers. The world holds every subject's value in
 * full and no index or label, so adding a subject changes no other key; `loads` is what the world's
 * bodies load of mind data (`loadsOf`, `world-builders.ts`), where the run finds rows by it. The
 * code it runs on is not in it: a kept row says where it came from (`RowOrigin`, `rows.ts`).
 */
const keyOf = (fields: { evaluation: string; play: Json; engine: EngineName; world: CaseWorld; seconds: number; loads?: Json }): string =>
  sha256Text(recordingKey(fields)).slice(0, 32);

/** `world` with a bout's seed written in its recipe (`boutSeedOf`), so its key names it. */
function named(world: CaseWorld): CaseWorld {
  return world.kind === "bout" ? { ...world, recipe: { ...world.recipe, seed: boutSeedOf(world.recipe) } } : world;
}

/** The seeds `units`' bouts are played with, each once, in the order met. */
export const boutSeedsOf = (units: readonly Unit[]): number[] =>
  [...new Set(units.flat().flatMap((one) => one.world.kind === "bout" ? [boutSeedOf(one.world.recipe)] : []))];

/** How `casesOf` makes a protocol's cases: the engine they play on, a contest's panel, and what a world loads of mind data. */
interface CaseOptions {
  readonly engine: EngineName;
  readonly schedule?: Schedule;
  readonly loads?: (world: CaseWorld) => Json;
}

/**
 * The cases of `evaluation` on `protocol` for `subjects`, unit by unit, in the definition's order:
 * arity 0 each condition; 1 each subject on each condition it fits; 2 each pair `schedule` makes (only a contest names one)
 * on each condition both fit, the first on the left then the second. Beside them, each condition a subject or pair does not fit, and why
 * (`Dropped`). Refused for a subject that fits no condition, or a pair that share none. `loads`
 * is given by a run that keeps or finds rows, which needs the mind data loaded: each key then
 * covers what its world loads. A reader of conditions and worlds alone gives none.
 */
export function casesOf(
  evaluation: Evaluation,
  protocol: string,
  subjects: readonly Subject[],
  { engine, schedule, loads }: CaseOptions,
): { readonly units: Unit[]; readonly dropped: Dropped[] } | Refused {
  const cases = evaluation.protocols[protocol];
  if (!cases) return { refused: `${evaluation.id} has no protocol ${protocol}: ${Object.keys(evaluation.protocols).join(", ")}` };
  const make = (seated: readonly Subject[], condition: Json): Case | Refused => {
    const made = cases.world(seated.map((subject) => subject.value), condition, engine, seated);
    if (isRefused(made)) return made;
    if (cases.timing && (made.kind !== "bout" || made.timing?.hz !== cases.timing.hz || made.timing.delay !== cases.timing.delay))
      return { refused: "a case's timing must match its protocol" };
    const world = named(made);
    const loaded = loads ? { loads: loads(world) } : {};
    const key = keyOf({ evaluation: evaluation.id, play: cases.play, engine, world, seconds: cases.seconds, ...loaded });
    return { subjects: seated.map((subject) => subject.id), condition, world, seconds: cases.seconds, key };
  };
  const faults = (subject: Subject, condition: Json) => cases.faults?.(subject.value, condition, subject) ?? [];
  for (const subject of subjects) {
    if (cases.arity > 0 && cases.conditions.every((condition) => faults(subject, condition).length > 0)) {
      const reasons = [...new Set(cases.conditions.flatMap((condition) => faults(subject, condition)))].join("; ");
      return { refused: `${subject.label} fits no condition of ${evaluation.id} ${protocol}: ${reasons}` };
    }
  }
  const dropped: Dropped[] = [];
  const fitting = (...seated: Subject[]) => cases.conditions.filter((condition) => {
    const reasons = seated.flatMap((subject) => faults(subject, condition).map((fault) => `${subject.id}: ${fault}`));
    if (reasons.length > 0) dropped.push({ subjects: seated.map((subject) => subject.id), condition, reasons });
    return reasons.length === 0;
  });
  switch (cases.arity) {
    case 0:
    case 1: {
      const units: Unit[] = [];
      const selections = cases.arity === 0 ? [[]] : subjects.map(subject => [subject]);
      for (const seated of selections) for (const condition of cases.arity === 0 ? cases.conditions : fitting(...seated)) {
        const made = make(seated, condition);
        if (isRefused(made)) return made;
        units.push([made]);
      }
      return { units, dropped };
    }
    case 2: {
      if (!schedule) return { refused: `${evaluation.id} is a contest: name its panel` };
      const units: Unit[] = [];
      for (const [a, b] of pairsOf(subjects, schedule)) {
        const both = fitting(a, b);
        if (both.length === 0) return { refused: `${a.label} and ${b.label} share no condition of ${evaluation.id} ${protocol}` };
        for (const condition of both) {
          const left = make([a, b], condition);
          const right = make([b, a], condition);
          if (isRefused(left)) return left;
          if (isRefused(right)) return right;
          units.push([left, right]);
        }
      }
      return { units, dropped };
    }
    default: {
      const never: never = cases.arity;
      throw new Error(`no arity ${String(never)}`);
    }
  }
}

/** The order units run in: by their first case's key, a shuffle that neither lane count nor finishing order changes. */
export const runOrder = (units: readonly Unit[]): Unit[] =>
  [...units].sort((a, b) => a[0].key < b[0].key ? -1 : a[0].key > b[0].key ? 1 : 0);

/**
 * **A worker's answer to a case**: its row, and the wall time it took to play, ms: the machine's
 * and its load's, so said beside the row and never kept in it.
 */
export interface Answer {
  readonly row: Row;
  readonly ms: number;
}

/**
 * How `runEvaluation` plays: the evaluation and protocol its jobs name, the lanes and their workers,
 * and where each answer and each lost case goes (`runLanes`).
 */
interface RunOptions {
  readonly evaluation: string;
  readonly protocol: string;
  readonly lanes: number;
  readonly spawn: Spawn<CaseJob, Answer>;
  readonly minutes: number;
  onAnswer(answer: Answer, job: CaseJob): void;
  onLost(job: CaseJob, reason: string): void;
  stop?(): boolean;
}

/**
 * Play every case of `units` with no row in `rows` on `lanes` workers, in the units' order, until
 * `stop` says so: each answer is handed to `onAnswer` as it comes, each case whose worker died or
 * overran to `onLost`, and left without a row.
 */
export async function runEvaluation(
  units: readonly Unit[],
  rows: ReadonlyMap<string, Row>,
  { evaluation, protocol, lanes, spawn, minutes, onAnswer, onLost, stop }: RunOptions,
): Promise<void> {
  const jobs: CaseJob[] = [];
  const queued = new Set<string>();
  for (const unit of units) for (const one of unit) if (!rows.has(one.key) && !queued.has(one.key) && queued.add(one.key))
    jobs.push({ evaluation, protocol, key: one.key, condition: one.condition, world: one.world, seconds: one.seconds });
  await runLanes(jobs, { lanes, spawn, minutes, onLost, stop, onAnswer: (job, answer) => {
    if (answer.row.key !== job.key) throw new Error(`a worker answered ${job.key} with ${answer.row.key}`);
    onAnswer(answer, job);
  } });
}

/** A case whose row is a fault, with the fault. */
type FaultedCase = Case & { fault: NonNullable<Row["fault"]> };

/** `units`' cases with their rows, for a summary; the cases whose row is a fault apart. Every row must be present. */
export function tableOf(
  subjects: readonly Subject[],
  units: readonly Unit[],
  rows: ReadonlyMap<string, Row>,
): { table: Table; faults: readonly FaultedCase[] } {
  const cases: Table["cases"][number][] = [];
  const faults: FaultedCase[] = [];
  for (const unit of units) for (const one of unit) {
    const row = rows.get(one.key);
    if (!row) throw new Error(`case ${one.key} has no row`);
    if (row.fault) faults.push({ ...one, fault: row.fault });
    else cases.push({ subjects: one.subjects, condition: one.condition, reading: row.reading!, digest: row.digest! });
  }
  return { table: { subjects, cases }, faults };
}

/** One figure of one subject (`figuresOf`): its unit, how many units it is over, and its estimate. */
interface FigureReading {
  subject: string;
  figure: string;
  unit: string;
  units: number;
  estimate: Estimate | null;
}

/**
 * Each figure for each subject over the units with no fault, with its 95 % interval: a rate over
 * cases (Wilson), a mean or median over units, a contest's pair taken whole (`pairBootstrap`).
 * A contest's subject is read from the side it played.
 */
export function figuresOf(
  evaluation: Evaluation,
  subjects: readonly Subject[],
  units: readonly Unit[],
  rows: ReadonlyMap<string, Row>,
): FigureReading[] {
  const sides: readonly Side[] = ["left", "right"];
  const clean = units.filter((unit) => unit.every((one) => rows.get(one.key)?.fault === null));
  return subjects.flatMap((subject) => evaluation.figures.map((figure) => {
    const values = clean.map((unit) => unit.flatMap((one) => {
      const seat = one.subjects.indexOf(subject.id);
      if (seat < 0 && one.subjects.length > 0) return [];
      const value = figure.of(rows.get(one.key)!.reading!, sides[Math.max(0, seat)]);
      return value === null ? [] : [typeof value === "boolean" ? (value ? 1 : 0) : value];
    })).filter((values) => values.length > 0);
    const estimate = figure.kind === "rate"
      ? wilson(values.flat().filter((v) => v === 1).length, values.flat().length)
      : pairBootstrap(values.map(mean), figure.kind === "mean" ? mean : median);
    return { subject: subject.id, figure: figure.name, unit: figure.unit, units: values.length, estimate };
  }));
}
