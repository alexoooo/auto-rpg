/**
 * **The Locomotion drill**: does a mind's body walk where it is told, at the pace told, stop when
 * told, and keep its feet when shoved? A lone body under the subject's mind, given orders and
 * shoves by a script (`cases.ts`), its gaits the ones its mind chooses for them. The subject is a
 * mind that takes orders.
 */
import { recordingKey } from "../../core/world/recording.ts";
import { mindSubject, type Evaluation, type Figure, type Json, type Subject, type SubjectChoice, type Table } from "../evaluation.ts";
import type { BuiltLone } from "../lone.ts";
import { sha256Text } from "../sha256.ts";
import { Vector3 } from "../../core/math/vector.ts";
import type { BuiltSegment } from "../../core/bodies/build/build-body.ts";
import type { Orders } from "../../minds/orders.ts";
import type { LocomotionReading } from "./read.ts";
import { createLocomotionCases, scriptOf, type LocomotionCondition } from "./cases.ts";
import { ordersValue, routeLeft } from "../order-time.ts";
import { FALL_PRICE } from "../table/judge.ts";
import { type GameContext, perContext } from "../../game/context.ts";

/** Whether a walk came to its pace: along within 0.8 to 1.25 of it, under a quarter of it across, on its feet. */
const onPace = (r: LocomotionReading): boolean =>
  !r.fell && r.along !== null && r.across !== null && r.along >= .8 && r.along <= 1.25 && Math.abs(r.across) < .25;

/** A figure of the trials of `kinds` alone: null on another kind. */
const only = <T>(kinds: readonly LocomotionReading["kind"][], of: (r: LocomotionReading) => T) =>
  (r: LocomotionReading): T | null => kinds.includes(r.kind) ? of(r) : null;

/** The drill's figures, each of the kinds of trial it reads. */
export const LOCOMOTION_FIGURES: readonly Figure<LocomotionReading>[] = [
  { name: "time lost", unit: "s against the orders (`orderTime`), the mean", kind: "mean", better: "lower", of: (r) => r.lost ?? null },
  { name: "held", unit: "share of trials on its feet throughout", kind: "rate", better: "higher", of: (r) => !r.fell },
  {
    name: "on pace",
    unit: "share of walks 0.8 to 1.25 of the pace along, under a quarter across",
    kind: "rate",
    better: "higher",
    of: only(["walk"], onPace),
  },
  {
    name: "stopped",
    unit: "share of walks, runs and turns standing still at the end",
    kind: "rate",
    better: "higher",
    of: only(["walk", "run", "turn"], (r) => r.stopped),
  },
  {
    name: "top speed",
    unit: "m/s over a second of a run or a turn, the median",
    kind: "median",
    better: "higher",
    of: only(["run", "turn"], (r) => r.top),
  },
  {
    name: "shoves held",
    unit: "share of shoves, standing and after a walk",
    kind: "rate",
    better: "higher",
    of: only(["shove", "shoved-walk"], (r) => !r.fell),
  },
  {
    name: "steps arrived",
    unit: "share of steps that came to stand at their place while ordered there",
    kind: "rate",
    better: "higher",
    of: only(["step"], (r) => (r.arrived ?? null) !== null),
  },
  {
    name: "step time",
    unit: "s from a step's order to standing at its place, the median of those that arrived",
    kind: "median",
    better: "lower",
    of: only(["step"], (r) => r.arrived ?? null),
  },
  {
    name: "trod on",
    unit: "landings on the body lying, a trial",
    kind: "mean",
    better: "lower",
    of: only(["leave"], (r) => r.trod ?? null),
  },
];

/** What `condition` was, in a few words. */
const trialText = (condition: LocomotionCondition): string => {
  switch (condition.kind) {
    case "walk": return `walk ${condition.way}° at ${condition.pace} m/s`;
    case "run": return "run";
    case "turn": return `turn ${condition.way}°`;
    case "about": return `about ${condition.way.toFixed(0)}° at ${condition.pace} m/s from a ${condition.walking ? "walk" : "stand"}`;
    case "shove": return `shove ${Number(condition.impulse.toFixed(1))} N s from ${condition.way}°`;
    case "shoved-walk": return `shove ${Number(condition.impulse.toFixed(1))} N s from ${condition.way}° after a walk`;
    case "run-held": return "run held";
    case "run-turn": return `run turning ${condition.way > 0 ? "right" : "left"}`;
    case "run-stop": return "run stopped";
    case "run-route": return `run round a corner ${condition.way > 0 ? "right" : "left"}`;
    case "run-moved": return `run to a goal moved ${condition.way > 0 ? "right" : "left"}`;
    case "run": return "run from a walk";
    case "leave": return `leave a body lying, ${condition.way.toFixed(0)}° at ${condition.pace} m/s`;
    case "step": return `step ${condition.distance} m ${condition.way}° at ${condition.pace} m/s`;
    default: {
      const never: never = condition;
      throw new Error(`no locomotion trial ${JSON.stringify(never)}`);
    }
  }
};

/** Each subject's trials as a table, in the conditions' order. */
export function locomotionSummary(
  { subjects, cases }: Table<LocomotionCondition, LocomotionReading>,
): { lines: readonly string[]; json: Json } {
  const f = (x: number | null, d = 2) => x === null ? "-" : x.toFixed(d);
  return {
    lines: subjects.flatMap((subject) => [
      `${subject.label} (${sha256Text(recordingKey(subject.value)).slice(0, 16)})`,
      "",
      "| Model | Trial | Fell, s | Along | Across | Top, m/s | Stopped | Moved, m |",
      "|---|---|---|---|---|---|---|---|",
      ...cases.filter((one) => one.subjects[0] === subject.id).map(({ condition: c, reading: r }) => {
        const figures = `${f(r.fellAt)} | ${f(r.along)} | ${f(r.across)} | ${f(r.top)}`;
        return `| ${c.model} | ${trialText(c)} | ${figures} | ${r.stopped ? "yes" : "no"} | ${f(r.moved)} |`;
      }),
      "",
    ]),
    json: cases.map(({ subjects: [subject], condition, reading }) => ({
      subject,
      trial: trialText(condition),
      model: condition.model,
      fell: reading.fell,
      stopped: reading.stopped,
    })),
  };
}

/** The orders `condition`'s script has given by `time`, s: its last cue at or before then that gives any; none before the first. */
function ordersAt(condition: LocomotionCondition, time: number): Orders | null {
  let orders: Orders | null = null;
  for (const cue of scriptOf(condition).cues) {
    if (cue.at <= time && cue.orders !== undefined) orders = cue.orders;
  }
  return orders;
}

/** The lone body's root segment: the one no joint moves. */
function rootOf(built: BuiltLone): BuiltSegment {
  const spec = built.body.built.spec;
  const name = spec.segments.find((segment) => !spec.joints.some((joint) => joint.child === segment.name))!.name;
  return built.body.built.segments.get(name)!;
}

/** The root's velocity, world, m/s, into a vector made once. */
const rootVelocity = (() => {
  const out = new Vector3();
  return (built: BuiltLone): Vector3 => rootOf(built).body.linearVelocityToRef(out);
})();

/**
 * The ground direction the body is ordered to move, unit: a direct move's, or toward the point a
 * place's route goes through first from where the root is (`routeLeft`); null where it is ordered
 * to stop, not ordered, or already at the place.
 */
function orderedWay(
  built: BuiltLone,
  condition: LocomotionCondition,
): { readonly x: number; readonly z: number; readonly pace: number } | null {
  const orders = ordersAt(condition, built.world.time);
  const move = orders?.move;
  if (move?.kind !== "direct" && move?.kind !== "place") return null;
  let direction = move.kind === "direct" ? move.direction : null;
  if (move.kind === "place") {
    const at = rootOf(built).pose.position;
    const { left, toward } = routeLeft(move.points, move.near, { x: at.x, z: at.z });
    direction = left > 0 ? { x: toward.x - at.x, z: toward.z - at.z } : null;
  }
  const length = direction ? Math.sqrt(direction.x * direction.x + direction.z * direction.z) : 0;
  return direction && length > 0 ? { x: direction.x / length, z: direction.z / length, pace: orders?.pace ?? 0 } : null;
}

export const createLocomotionIndex = perContext((context: GameContext) => {
  const { controllers: CONTROLLERS, minds: MINDS } = context.catalog;
  const { LOCOMOTION_CASES } = createLocomotionCases(context);

  /**
   * A mind named or given whole, as a subject: a preset (its calibration and character), a kind's
   * defaults, or a complete configuration (`mindSubject`).
   */
  function mindSubjects(choice: SubjectChoice, none: readonly string[]): readonly Subject[] {
    return (choice.length > 0 ? choice : none).map((one) => {
      if (typeof one !== "string") return mindSubject(one.id, one.label, one.value, one);
      if (Object.hasOwn(MINDS, one)) return mindSubject(one, MINDS[one]!.label, MINDS[one]!.config, MINDS[one]);
      if (Object.hasOwn(CONTROLLERS, one)) return mindSubject(one, CONTROLLERS[one]!.label, CONTROLLERS[one]!.defaults);
      const minds = Object.keys(MINDS).join(", ");
      const kinds = Object.keys(CONTROLLERS).join(", ");
      throw new Error(`${one} is no mind: name a mind (${minds}), a kind (${kinds}), or a config`);
    });
  }

  const LOCOMOTION: Evaluation<LocomotionCondition, LocomotionReading, BuiltLone> = {
    id: "locomotion",
    title: "The Locomotion drill",
    group: "skills",
    question: "Does a mind's body walk where and as fast as it is told, stop when told, and keep its feet when shoved?",
    protocols: LOCOMOTION_CASES,
    defaultProtocol: "screen",
    analysis: {},
    subjects: (choice) => mindSubjects(choice, ["option-standard"]),
    figures: LOCOMOTION_FIGURES,
    /**
     * A learning environment's percepts, each a second: `progress`, its root's speed along the ordered
     * way, to the order's pace where it names one (0 unordered); `halt`, less its ground
     * speed where it is not ordered to move (0 ordered); `upright`, its root's up.
     */
    percepts: {
      progress: (built, condition) => {
        const way = orderedWay(built, condition);
        const velocity = rootVelocity(built);
        if (!way) return 0;
        const toward = velocity.x * way.x + velocity.z * way.z;
        return way.pace > 0 ? Math.min(toward, way.pace) : toward;
      },
      halt: (built, condition) => {
        if (orderedWay(built, condition)) return 0;
        const velocity = rootVelocity(built);
        return -Math.sqrt(velocity.x * velocity.x + velocity.z * velocity.z);
      },
      upright: (built) => {
        const turn = rootOf(built).pose.rotation;
        return 1 - 2 * (turn.x * turn.x + turn.z * turn.z);
      },
    },
    /** A learning environment's terms: `value`, the trial's value as the table reads it (`ordersValue`, a fall at `FALL_PRICE`), s lost. */
    terms: { value: (r) => ordersValue(r, FALL_PRICE) },
    outcome: (r) => ({ label: r.fell ? "fell" : r.stopped ? "stood" : "moving", passed: !r.fell }),
    summary: locomotionSummary,
  };

  return { mindSubjects, LOCOMOTION };
});
