import type { BodyView } from "../../control/body.ts";
import type { BodyControl } from "../../core/bodies/body-control.ts";
import type { MusclePush, EffectorGoal, FreedomPath, PointTask } from "../../control/motor.ts";
import type { Pose } from "../../core/bodies/spec/pose.ts";
import type { ConfigurationName } from "../../core/bodies/spec/body.ts";
import type { Vec3 } from "../../core/quantity.ts";
import type { Around, LegsGoal, Skill } from "./skill.ts";

/** The marks of a sensed body a region may name. */
export const REGION_MARKS = Object.freeze(["high", "middle", "base", "legs", "any"] as const);
type RegionMark = typeof REGION_MARKS[number];
/** Whether `value` is a region's mark (`REGION_MARKS`). */
export const isRegionMark = (value: unknown): value is RegionMark => (REGION_MARKS as readonly unknown[]).includes(value);

/** A sensed body's region, or a particular segment of that body. */
export type Region = { readonly kind: "mark"; readonly mark: RegionMark }
  | { readonly kind: "segment"; readonly segment: string };

/** Identity stays attached to an aim through preparation, execution and contact attribution. */
export type TargetRef = { readonly kind: "body"; readonly body: string; readonly region: Region }
  | { readonly kind: "point"; readonly at: Vec3; readonly body?: string; readonly direction?: Vec3 };

/**
 * How far a strike is from being driven at a world point, m, what its executor lets its aim choose by: before it begins, how far the
 * body stands out of its window there (0 where it could begin now); once under way, how far that is from where it drives; null where
 * its effector cannot be driven there at all.
 */
export type Strikable = (at: Vec3) => number | null;

/**
 * Where an executor drives at `target` for `action` with `effector` this step, or null where it has
 * no point: where its aim chooses among places, by how far it is from being driven at each (`strikable`).
 */
export type TargetResolver = (
  view: BodyView, target: TargetRef, action: string, effector: string, strikable?: Strikable,
) => Vec3 | null;

/** Physical identifiers stay separate from continuous services and configuration channels. */
export type Resource = { readonly kind: "segment" | "pose"; readonly name: string }
  | { readonly kind: "service"; readonly name: "legs" | "trunk" | "guard" | "assist" | "*" };

export const segmentResource = (name: string): Resource => Object.freeze({ kind: "segment", name });
export const poseResource = (name: string): Resource => Object.freeze({ kind: "pose", name });
export const LEG_RESOURCE: Resource = Object.freeze({ kind: "service", name: "legs" });
/** The legs alone, as a list of resources: what footwork holds. */
export const LEGS: readonly Resource[] = Object.freeze([LEG_RESOURCE]);
export const TRUNK_RESOURCE: Resource = Object.freeze({ kind: "service", name: "trunk" });
export const GUARD_RESOURCE: Resource = Object.freeze({ kind: "service", name: "guard" });
export const ASSIST_RESOURCE: Resource = Object.freeze({ kind: "service", name: "assist" });
export const BODY_RESOURCE: Resource = Object.freeze({ kind: "service", name: "*" });

/** Resources compare by declared value across copied and restored state. */
export const sameResource = (a: Resource, b: Resource): boolean => a.kind === b.kind && a.name === b.name;
export const hasResource = (resources: readonly Resource[], wanted: Resource): boolean =>
  resources.some(resource => sameResource(resource, wanted));
export type Phase = "prepare" | "commit" | "release";
export type ContactKind = "target" | "block" | "incidental" | "world";

/** A strike's own estimate for an unmeasured attempt. The motion alone never awards a hit. */
export interface StrikeForecast {
  readonly segment: string;
  readonly seconds: number;
  readonly closing?: number;
}

/**
 * **A swing as plain data**: its path about a ground point it is made from, facing 0, the points of its striking edge at each
 * time from its beginning, s; the world height, m, that path is carried at; how long from now it begins, s; and the parts of a
 * body it strikes, where it meets one first.
 */
export interface Swing {
  readonly path: readonly { readonly time: number; readonly points: readonly Vec3[] }[];
  readonly height: number;
  readonly after: number;
  readonly strikes: readonly string[];
}

/** The entry geometry an approach controller must satisfy before admission. */
export interface Window {
  readonly strike?: StrikeForecast;
  readonly at: Vec3;
  /** Where the target is now, where `at` is where it will be by the blow. */
  readonly now?: Vec3;
  /**
   * The body its target is on, where the executor names it: a walk into the window keeps its feet
   * off that body where it lies (`windowSpot`).
   */
  readonly on?: string;
  /**
   * On a body lying, its swing, made from where a body stands square: a place to stand for it is one where that strikes the body
   * (`windowSpot`). None on a body standing, which its window says enough of. Plain data, as all a window holds: it is copied
   * between threads.
   */
  readonly swing?: Swing;
  readonly along: readonly [number, number];
  readonly across: readonly [number, number];
  readonly facing: number;
  readonly speed: number;
  /**
   * How far past where the body stands for it a walk under way goes toward its target while the
   * action is live, m: an action thrown on the way (one that leaves the legs to a walk) sends the
   * body into it. None where absent.
   */
  readonly through?: number;
}

/**
 * Admission permits bounded preparation; it never waits for unowned preparation work. Ready or to
 * be walked to, an action that has a window names it (`window`): where the body stands for it; to be
 * walked to, where it says, why the body is not in it (`reason`: the first of its terms it misses,
 * `WindowMiss`, or `quiet`, not yet still enough to strike).
 */
export type Readiness =
  | { readonly kind: "ready"; readonly window?: Window }
  | { readonly kind: "position"; readonly window: Window; readonly reason?: string }
  /**
   * Waiting; refused (`blocked`); or refused as `beyond`, the target outside what the skill strikes
   * at all, as its body is now and wherever it stands (out of a kick's leg's reach): an Option takes its
   * next region there, and a drill does not count the trial (`strikeOffered`).
   */
  | { readonly kind: "waiting" | "blocked" | "beyond"; readonly reason: string };

/** Whether `readiness` refuses the action, its target beyond the skill or not (`blocked`, `beyond`). */
export const refused = (readiness: Readiness): boolean => readiness.kind === "blocked" || readiness.kind === "beyond";

/** A request's identity and anatomical choice remain fixed for its lifetime. */
export interface ActionRequest {
  readonly id: number;
  readonly action: string;
  readonly effector: string;
  readonly target: TargetRef;
}

/** Detached target data prevents a producer from changing an issued request by alias. */
export function copyActionTarget(target: TargetRef): TargetRef {
  switch (target.kind) {
    case "body": return { ...target, region: { ...target.region } };
    case "point": return { ...target, at: [...target.at], ...(target.direction ? { direction: [...target.direction] } : {}) };
    default: {
      const never: never = target;
      throw new Error(`unknown target ${JSON.stringify(never)}`);
    }
  }
}

/** Immutable identity excludes only a point's moving coordinates and contact direction. */
export function sameActionIdentity(a: Omit<ActionRequest, "id">, b: Omit<ActionRequest, "id">): boolean {
  if (a.action !== b.action || a.effector !== b.effector) return false;
  if (a.target.kind !== b.target.kind || a.target.body !== b.target.body) return false;
  if (a.target.kind === "point" || b.target.kind === "point") return true;
  const left = a.target.region;
  const right = b.target.region;
  return left.kind === right.kind && (left.kind === "mark" && right.kind === "mark" ? left.mark === right.mark
    : left.kind === "segment" && right.kind === "segment" && left.segment === right.segment);
}

/** One newly loaded contact, attributed to the command that produced its physics interval. */
export interface Observation {
  readonly step: number;
  readonly time: number;
  readonly phase: Phase;
  readonly kind: ContactKind;
  readonly struck: { readonly body: string; readonly segment: string } | null;
  readonly by: string;
}

/** Exact aggregates are independent of the bounded inspection history. */
interface ContactSummary {
  readonly counts: Readonly<Record<Phase, Readonly<Record<ContactKind, number>>>>;
  readonly loadedInCommit: boolean;
  readonly blockedSegments: readonly string[];
  readonly lastTarget: number | null;
}

export interface ActionStatus extends ActionRequest {
  readonly phase: Phase;
  readonly stage: string;
  readonly holds: readonly Resource[];
  readonly observations: readonly Observation[];
  readonly contacts: ContactSummary;
  /** Where it aims, world, m, as its executor last said: null where it aims at no point. */
  readonly aim: readonly [number, number, number] | null;
}

export interface ActionEnding {
  readonly kind: "completed" | "cancelled" | "refused" | "interrupted" | "lost" | "stalled";
  readonly reason?: string;
}

/** One terminal record, retained in the body's bounded ledger. */
export interface Ended extends ActionRequest {
  readonly sequence: number;
  readonly began: number;
  readonly ended: number;
  readonly ending: ActionEnding;
  readonly committed: boolean;
  readonly contacts: ContactSummary;
  readonly observations: readonly Observation[];
  readonly observed: number;
}

/** An executor can relinquish controls, but never acquire new ones after admission. */
export type LifecycleUpdate =
  | {
    readonly id: number;
    readonly phase: Phase;
    readonly stage: string;
    readonly holds: readonly Resource[];
    readonly aim?: readonly [number, number, number];
  }
  | { readonly id: number; readonly ending: ActionEnding };

/** Sparse writes owned by one instance; a held control it leaves unwritten is the defaults' (`skillSet`). */
export interface ActionClaim {
  /** An assist request made while this action drives its body. */
  readonly assist?: BodyControl["assist"];
  readonly posture?: Pose;
  readonly pushes?: readonly MusclePush[];
  readonly points?: readonly PointTask[];
  readonly effectors?: Readonly<Record<string, EffectorGoal | null>>;
  /** Freedoms carried along paths, by channel (`BodyCommand.paths`). */
  readonly paths?: Readonly<Record<string, FreedomPath>>;
  /** Hand poses by the hand's segment (`BodyCommand.configurations`). */
  readonly configurations?: Readonly<Partial<Record<string, ConfigurationName>>>;
  /**
   * With the legs held, the legs goal (`LegsGoal`), which the legs complete; null, no balance at
   * all: the legs' muscles are the claim's own (pushed), and the legs, the guard and the
   * navigation resume once no claim holds them so.
   */
  readonly legs?: LegsGoal | null;
  /**
   * With the trunk held, how far the feet turn the hips from the way the legs head, rad, to the body's right, while no action
   * writes a legs goal: whatever walks the legs walks them on. Absent, the hips face as the legs head.
   */
  readonly hips?: number;
}

/** Continuous context at the start of a control step. */
export interface ActionAround extends Around {
  readonly walk: readonly [number, number] | null;
  /** The heading the intent asks the legs to face, rad (`Intent.face`); the legs' own where none asks. */
  readonly face: number;
  readonly lower: number;
}

/** Motion belongs to executors; identity, ownership and terminal records belong to their set. */
export interface Executor extends Skill {
  needs(action: string, effector: string): readonly Resource[];
  readiness(view: BodyView, action: string, effector: string, target: TargetRef, around: ActionAround): Readiness;
  update(view: BodyView, continued: readonly ActionRequest[], around: ActionAround, dt: number): readonly LifecycleUpdate[];
  start(view: BodyView, request: ActionRequest, around: ActionAround): void;
  command(view: BodyView, id: number, around: ActionAround): ActionClaim;
  /** Forget instance `id` at once, what it held going back to the defaults; an executor without it lets its actions run their course. */
  interrupt?(view: BodyView, id: number): void;
  readonly state: object;
}
