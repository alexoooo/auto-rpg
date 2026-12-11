import { Quaternion, Vector3 } from "../core/math/vector.ts";
import { channelName, type MuscleReading } from "../core/bodies/muscle/driver.ts";
import type { Vec3 } from "../core/quantity.ts";
import { distance } from "../core/bodies/spec/vec.ts";
import { bodyEffectors, type EffectorModel, type Freedom } from "./effectors.ts";
import { pointPathTargetToRef } from "./point-path.ts";
import {
  pointNowToRef, reachWork, solveReach, type ReachEnd, type ReachWork, type ReachOrientation, type ReachWays,
} from "./kinematics.ts";
import { turnBetweenToRef } from "../core/math/turn.ts";
import { hypot } from "../core/math/real.ts";
import type { ReadBody, ReadJoint, ReadSegment } from "../core/bodies/read-body.ts";
/** A segment's named rigid point and its goal in the root frame, m. */
interface Place {
  readonly point: string;
  readonly position: Vec3;
}

/** Named rigid-body points and an optional independent orientation, in the root frame. */
export interface EffectorGoal {
  /** One place, or two points of one rigid body: where it is, and how its line lies. */
  readonly places: readonly Place[];
  readonly seconds: number;
  /**
   * How far past its place each point's path runs, m, along its own line from where the path
   * began: a blow goes through what it is thrown at. None if not given.
   */
  readonly through?: number;
  /**
   * Whether the goal is one path whose places move: given again with other positions, it keeps its
   * start and its clock, and its path ends at the new ones. Without it, a goal with other places is
   * a new path from where the points are.
   */
  readonly follows?: boolean;
  /** Optional muscle tracking response, s, independent of the endpoint path duration. */
  readonly response?: number;
  /**
   * Whether the chain's free freedoms are driven firm: toward the speed the servo asks of them, at
   * their muscles' full strength, not at the torque the motion takes. The motion is the same; a
   * limb coasting at speed is held by its muscles through what it strikes (`Hold`,
   * `src/core/bodies/build/contact-mass.ts`), not met limp.
   */
  readonly firm?: boolean;
  /**
   * Whether the solve may take the chain off a stop where it is straight and its place nearer
   * (`ReachWays.unbend`): a leg locked straight brought back under the hip.
   */
  readonly unbend?: boolean;
  /** Initial point velocity in the body frame, m/s, for a measured Hermite path. One point only. */
  readonly initialVelocity?: Vec3;
  /** Desired point velocity at the target, body frame, m/s; one-point Hermite paths only. */
  readonly terminalVelocity?: Vec3;
  /** Midpath deviation from the Hermite chord, with unchanged endpoint motion; one point only. */
  readonly curve?: Vec3;
  /**
   * Where a one-point path began, in the root frame as it stands now: a path the caller keeps in
   * another frame than the root's (the ground's) gives its start again each step. Without it the
   * start stays where the point was in the root frame when the path began.
   */
  readonly origin?: Vec3;
  /**
   * How a path kept in another frame moves through the root's, m/s, root frame: the path's place
   * at another time than now is carried by it, so the rates asked include the frame's motion.
   */
  readonly drift?: Vec3;
  /** Identity of a moving path segment; changing it starts a new path. */
  readonly sequence?: number;
  /**
   * Whether the chain's fixed freedoms (an arm's trunk) are read where the body has them, not at the
   * posture's angles: the path is then the point's from the root as the trunk actually carries the
   * limb, and a trunk turning under a blow speeds its point rather than throwing it off its line.
   */
  readonly carried?: boolean;
  /** Independent segment turn since reference, in the root frame, on a smooth finite path. */
  readonly orientation?: { readonly target: readonly [number, number, number, number]; readonly seconds: number };
}

const sameNumbers = (a: readonly number[] | undefined, b: readonly number[] | undefined): boolean =>
  a === b || a !== undefined && b !== undefined && a.length === b.length && a.every((v, k) => v === b[k]);

/** Whether two endpoint goals ask the same path and tracking behaviour. */
export const sameEffectorGoal = (a: EffectorGoal, b: EffectorGoal): boolean =>
  a.seconds === b.seconds && a.through === b.through && a.follows === b.follows
  && a.response === b.response && a.firm === b.firm && a.unbend === b.unbend
  && a.sequence === b.sequence && a.carried === b.carried
  && sameNumbers(a.initialVelocity, b.initialVelocity) && sameNumbers(a.terminalVelocity, b.terminalVelocity)
  && sameNumbers(a.curve, b.curve) && sameNumbers(a.origin, b.origin) && sameNumbers(a.drift, b.drift)
  && (a.orientation === b.orientation || a.orientation !== undefined && b.orientation !== undefined
    && a.orientation.seconds === b.orientation.seconds && sameNumbers(a.orientation.target, b.orientation.target))
  && a.places.length === b.places.length
  && a.places.every((place, i) => place.point === b.places[i]!.point && sameNumbers(place.position, b.places[i]!.position));

/** A place's task as `solveReach` reads it: its point and target, written before each solve. */
interface Task {
  point: Vec3;
  readonly target: [number, number, number]
}

/** A fixed freedom of a chain: its joint's index in the chain, the freedom's, and its channel's name. */
interface FixedFreedom {
  readonly j: number;
  readonly k: number;
  readonly name: string
}

/** A declared chain and the endpoint path the tracker remembers. */
interface Effector {
  readonly orientation: ReachOrientation;
  readonly chain: ReadJoint[];
  readonly segment: ReadSegment;
  /** The endpoint's named rigid-body points in the reference root frame. */
  readonly points: ReadonlyMap<string, Vec3>;
  /** The declared chain's free joint coordinates, each drawn toward the posture's angle, which every step sets before it solves. */
  readonly free: Freedom[];
  /** The chain's fixed freedoms, in the chain's order. */
  readonly fixed: readonly FixedFreedom[];
  /** What its reach works in (`solveReach`). */
  readonly work: ReachWork;
  /** The tasks of a goal of one place and of two. */
  readonly tasks: readonly [readonly Task[], readonly Task[]];
  /** The angles solved a step before the path's time, at it and a step after, by chain joint. */
  readonly solved: readonly [number[][], number[][], number[][]];
  /** Each free freedom's goal angle, rate and acceleration, in `free`'s order: what `memory.goals` holds. */
  readonly goals: readonly [number, number, number][];
  readonly memory: EffectorMemory;
}

/** What the endpoint tracker remembers from one step to the next. */
interface EffectorMemory {
  goal: EffectorGoal | null;
  started: boolean;
  /** Where each place's point was when the path began, in the places' order. */
  from: Vec3[];
  time: number;
  fromRotation: [number, number, number, number];
  /** The angles last solved, by chain joint. */
  angles: number[][];
  /** Where the first place's path stands. */
  readonly point: Vector3;
  /** Goal angle, rate and acceleration by channel name. */
  readonly goals: Map<string, [number, number, number]>;
}

/** Endpoint solves since construction: their count, passes and capped solves. */
interface ReachMeter {
  solves: number;
  passes: number;
  capped: number
}

/**
 * How a tracker reads the body: `fromActual`, its fixed freedoms at their actual angles rather
 * than the posture's, unless a step says otherwise; `seedActual`, a goal's free freedoms begun
 * from their actual angles.
 */
interface TrackerSettings {
  readonly fromActual?: boolean;
  readonly seedActual?: boolean
}

/**
 * Named physical endpoint paths and bounded IK, independent of a body's support controller. An
 * effector is a segment, a named point on it and an ancestor base (`EffectorSpec`); only the
 * channels between the base and the segment are its reach. A foot's points (`sole`, `strike`) are
 * named points like a hand's, adding no mass, collision or strength.
 */
export function effectorTracker(built: ReadBody, root: ReadSegment, settings: TrackerSettings = {}) {
  const { fromActual: actualByDefault = false, seedActual = false } = settings;
  const names = (joint: ReadJoint) => joint.dofs.map((_, k) => channelName(joint, k));
  const descriptions = bodyEffectors(built);
  const limbOf = (description: typeof descriptions[number]): Effector => {
    const { segment, chain, free, points } = description;
    const fixed = chain.flatMap((joint, j) => free.some((f) => f.joint === j) ? [] : names(joint).map((name, k) => ({ j, k, name })));
    const task = (): Task => ({ point: [0, 0, 0], target: [0, 0, 0] });
    const first = task();
    const angles = () => chain.map((joint) => joint.dofs.map(() => 0));
    return { chain, segment, free, fixed, points, work: reachWork(free.length), tasks: [[first], [first, task()]],
      solved: [angles(), angles(), angles()], goals: free.map(() => [0, 0, 0] as [number, number, number]),
      orientation: { target: new Quaternion(), lever: distance(segment.spec.proximal.value, segment.spec.distal.value) },
      memory: { goal: null, started: false, from: [], time: 0, fromRotation: [0, 0, 0, 1],
        angles: chain.map(joint => joint.dofs.map(() => 0)), point: new Vector3(), goals: new Map() } };
  };
  const limbs = new Map(descriptions.map(d => [d.model.segment, limbOf(d)]));
  // In declared order: no two own a freedom (`bodyEffectors`), so the order decides nothing.
  const all = [...limbs.values()];
  // A measured path's place, start, target and the scalar path's sample (`along`).
  const finish: [number, number, number] = [0, 0, 0];
  const target: [number, number, number] = [0, 0, 0];
  const sample: [number, number, number] = [0, 0, 0];
  const start: { position: Vec3; velocity: Vec3 } = { position: STILL, velocity: STILL };
  const state = {
    effectors: Object.fromEntries([...limbs].map(([name, limb]) => [name, limb.memory])),
    reach: { solves: 0, passes: 0, capped: 0 } as ReachMeter,
  };
  /**
   * Where the path of place `i` is at `time`: minimum jerk, 10 s^3 - 15 s^4 + 6 s^5 of the way
   * from where the point began to its place, and on `through` beyond it along that line.
   * A supplied initial velocity uses the shared quintic Hermite path instead.
   */
  const along = (m: EffectorMemory, i: number, time: number, out: Vector3): Vector3 => {
    const { places, seconds: length, through = 0, drift } = m.goal!;
    const position = places[i]!.position;
    const from = m.goal!.origin ?? m.from[i]!;
    const carried = drift ? time - m.time : 0;
    if (m.goal!.initialVelocity || m.goal!.terminalVelocity || m.goal!.curve) {
      const way = hypot(position[0] - from[0], position[1] - from[1], position[2] - from[2]);
      const scale = way > 0 ? 1 + through / way : 1;
      for (let k = 0; k < 3; k++) finish[k] = from[k]! + scale * (position[k]! - from[k]!);
      const terminal = m.goal!.terminalVelocity;
      start.position = from;
      start.velocity = m.goal!.initialVelocity ?? STILL;
      pointPathTargetToRef(start, finish, Math.max(0, time), length, target, sample, terminal, m.goal!.curve);
      // Linear continuation preserves the endpoint rate in the IK finite differences.
      const after = terminal ? Math.max(0, time - length) : 0;
      return out.set(
        target[0] + after * (terminal?.[0] ?? 0) + carried * (drift?.[0] ?? 0),
        target[1] + after * (terminal?.[1] ?? 0) + carried * (drift?.[1] ?? 0),
        target[2] + after * (terminal?.[2] ?? 0) + carried * (drift?.[2] ?? 0),
      );
    }
    const s = Math.max(0, Math.min(1, time / length));
    let f = s * s * s * (10 - 15 * s + 6 * s * s);
    if (through !== 0) {
      const way = hypot(position[0] - from[0], position[1] - from[1], position[2] - from[2]);
      if (way > 0) f = f * (1 + through / way);
    }
    return out.set(
      from[0] + f * (position[0] - from[0]) + carried * (drift?.[0] ?? 0),
      from[1] + f * (position[1] - from[1]) + carried * (drift?.[1] ?? 0),
      from[2] + f * (position[2] - from[2]) + carried * (drift?.[2] ?? 0),
    );
  };
  const at = new Vector3();
  const end: ReachEnd = { passes: 0, still: false };
  const fromTurn = new Quaternion();
  const toTurn = new Quaternion();
  const turn = new Quaternion();
  const inverse = new Quaternion();
  /** The angles that put the path's places where they are at `time`, solved from the angles last solved, into `angles`. */
  const solveAt = (effector: Effector, time: number, angles: number[][]): number[][] => {
    const { chain, free, points, work, memory, orientation: rotational, tasks: lists } = effector;
    for (let j = 0; j < angles.length; j++) {
      const row = angles[j]!;
      const was = memory.angles[j]!;
      for (let k = 0; k < row.length; k++) row[k] = was[k]!;
    }
    const { places } = memory.goal!;
    const tasks = lists[places.length - 1]!;
    for (let i = 0; i < places.length; i++) {
      along(memory, i, time, at);
      const task = tasks[i]!;
      task.point = points.get(places[i]!.point)!;
      task.target[0] = at.x;
      task.target[1] = at.y;
      task.target[2] = at.z;
    }
    const orientation = memory.goal!.orientation;
    if (orientation) {
      const u = Math.max(0, Math.min(1, time / orientation.seconds));
      const amount = u * u * u * (10 - 15 * u + 6 * u * u);
      const was = memory.fromRotation;
      const to = orientation.target;
      fromTurn.set(was[0], was[1], was[2], was[3]);
      toTurn.set(to[0], to[1], to[2], to[3]);
      turnBetweenToRef(fromTurn, toTurn, amount, turn);
      rotational.target.copyFrom(turn);
    }
    solveReach(chain, angles, free, tasks, end, work, orientation ? rotational : undefined, memory.goal!.unbend ? UNBEND : undefined);
    state.reach.solves++;
    state.reach.passes += end.passes;
    if (!end.still) state.reach.capped++;
    return angles;
  };

  const reach = (segment: string, goal: EffectorGoal) => {
      const limb = limbs.get(segment);
      if (!limb) throw new Error(`no effector ${segment}`);
      const { memory: m, points } = limb;
      const { places } = goal;
      if (goal.response !== undefined && (!(goal.response > 0) || !Number.isFinite(goal.response))) {
        throw new Error("effector tracking needs finite positive response");
      }
      if (!(goal.seconds > 0) || !Number.isFinite(goal.seconds)) throw new Error("effector path needs finite positive time");
      if (goal.orientation && (places.length !== 1 || !(goal.orientation.seconds > 0)
        || !Number.isFinite(goal.orientation.seconds) || goal.orientation.target.length !== 4
        || !goal.orientation.target.every(Number.isFinite)
        || Math.abs(goal.orientation.target.reduce((s, v) => s + v * v, 0) - 1) > 1e-8)) throw new Error("invalid effector orientation");
      const measured = goal.initialVelocity || goal.terminalVelocity || goal.curve || goal.origin || goal.drift;
      if (measured && places.length !== 1) throw new Error("a measured point path requires one point");
      if (places.length !== 1 && places.length !== 2) throw new Error(`an effector goal is one place or two, not ${places.length}`);
      for (const place of places) {
        if (!points.has(place.point)) {
          throw new Error(`effector ${segment} has no point ${place.point}: it has ${[...points.keys()].join(", ")}`);
        }
      }
      if (places.length === 2) {
        const [a, b] = places as [Place, Place];
        const apart = distance(a.position, b.position);
        const built = distance(points.get(a.point)!, points.get(b.point)!);
        if (Math.abs(apart - built) > PLACES_SLACK) {
          const says = `${a.point} and ${b.point} are ${built.toFixed(3)} m apart and their places ${apart.toFixed(3)} m`;
          throw new Error(`${says}: one rigid body cannot be at both`);
        }
      }
      // A goal that follows keeps the path it is the next places of: the same points, time and run beyond.
      const was = m.goal;
      const follows = goal.follows === true && was?.follows === true
        && was.seconds === goal.seconds && was.through === goal.through && was.sequence === goal.sequence
        && was.places.length === places.length && was.places.every((place, i) => place.point === places[i]!.point);
      m.goal = goal;
      if (!follows) m.started = false;
  };
  /** The driver of the step last taken, whose channels `owned` reads by index. */
  let driving: MuscleReading | null = null;
  /** Channel `i`'s goal angle, rate and acceleration this step, if a limb's path owns it. */
  const owned = (i: number): [number, number, number] | undefined => {
    const name = driving!.channels[i]!.name;
    for (const limb of all) {
      const g = limb.memory.goals.get(name);
      if (g) return g;
    }
    return undefined;
  };
  return {
    state, models: Object.freeze(descriptions.map(d => d.model)), reach,
    response(channel: string) {
      for (const limb of all) if (limb.memory.goals.has(channel)) return limb.memory.goal?.response;
      return undefined;
    },
    /** Whether channel `i` is a free freedom of a goal driven firm (`EffectorGoal.firm`) this step. */
    firm(i: number): boolean {
      const name = driving!.channels[i]!.name;
      for (const limb of all) if (limb.memory.goals.has(name)) return limb.memory.goal?.firm === true;
      return false;
    },
    release(segment: string) {
      const limb = limbs.get(segment);
      if (!limb) throw new Error(`no effector ${segment}`);
      limb.memory.goal = null;
    },
    reset() { for (const limb of all) limb.memory.goal = null; },
    path(segment: string) {
      const limb = limbs.get(segment);
      return limb?.memory.goal ? limb.memory.point : null;
    },
    pointToRef(segment: string, point: string, out: Vector3) {
      const limb = limbs.get(segment);
      const at = limb?.points.get(point);
      if (!limb || !at) throw new Error(`no effector point ${segment}/${point}`);
      return pointNowToRef(limb.segment, root, at, out);
    },
    step(driver: MuscleReading, pose: Readonly<Record<string, number>>, dt: number, fromActual = actualByDefault) {
    driving = driver;
    for (const limb of all) {
      const m = limb.memory;
      // A limb with a goal sets every free freedom's goal below, so only one without clears them.
      if (!m.goal) {
        if (m.goals.size) m.goals.clear();
        continue;
      }
      // The fixed freedoms at the posture's angles, the free ones drawn toward it.
      const actual = fromActual || m.goal.carried;
      for (let h = 0; h < limb.fixed.length; h++) {
        const { j, k, name } = limb.fixed[h]!;
        m.angles[j]![k] = actual ? driver.angle(driver.channel(name)) : pose[name] ?? 0;
      }
      for (const f of limb.free) f.preferred = pose[f.name] ?? 0;
      if (!m.started) {
        if (seedActual) for (const f of limb.free) m.angles[f.joint]![f.k] = driver.angle(driver.channel(f.name));
        m.from = m.goal.places.map((place) => {
          pointNowToRef(limb.segment, root, limb.points.get(place.point)!, at);
          return [at.x, at.y, at.z] as Vec3;
        });
        if (m.goal.orientation) {
          root.rest.multiplyToRef(Quaternion.InverseToRef(root.pose.rotation, inverse), fromTurn);
          fromTurn.multiplyToRef(limb.segment.pose.rotation, turn);
          turn.multiplyToRef(Quaternion.InverseToRef(limb.segment.rest, inverse), fromTurn).normalize();
          m.fromRotation = [fromTurn.x, fromTurn.y, fromTurn.z, fromTurn.w];
        }
        m.time = 0;
        m.started = true;
      } else m.time += dt;
      const { solved } = limb;
      const before = solveAt(limb, m.time - dt, solved[0]);
      const now = solveAt(limb, m.time, solved[1]);
      const after = solveAt(limb, m.time + dt, solved[2]);
      for (let j = 0; j < now.length; j++) {
        const row = m.angles[j]!;
        const answer = now[j]!;
        for (let k = 0; k < answer.length; k++) row[k] = answer[k]!;
      }
      along(m, 0, m.time, m.point);
      for (let c = 0; c < limb.free.length; c++) {
        const f = limb.free[c]!;
        const goal = limb.goals[c]!;
        const q0 = before[f.joint]![f.k]!;
        const q1 = now[f.joint]![f.k]!;
        const q2 = after[f.joint]![f.k]!;
        goal[0] = q1;
        goal[1] = (q2 - q0) / (2 * dt);
        goal[2] = (q2 - 2 * q1 + q0) / (dt * dt);
        m.goals.set(f.name, goal);
      }
    }
      return owned;
    },
  };
}

/**
 * How far two places' distance apart may differ from their points', m, before the goal is refused:
 * a centimetre. A numeric setting: places made from the points' own distance miss it by rounding alone.
 */
const PLACES_SLACK = .01;

/** A point path's start velocity when its goal gives none: at rest. */
const STILL: Vec3 = Object.freeze([0, 0, 0] as const);

/** The solve's ways for a goal that unbends (`EffectorGoal.unbend`). */
const UNBEND: ReachWays = Object.freeze({ unbend: true });

/** What takes an effector along a path to a goal and gives its chain back to the posture: an effector tracker. */
interface EffectorPaths {
  readonly models: readonly EffectorModel[];
  reach(segment: string, goal: EffectorGoal): void;
  release(segment: string): void;
}

/**
 * **The effectors' goals as last commanded** over a tracker's paths. A goal equal to the one
 * before keeps its path (`sameEffectorGoal`): only a goal that differs begins a new one, and an
 * effector no longer named gives its chain back to the posture.
 */
export class CommandedEffectors {
  /** Each effector's goal as last commanded, by its segment, or null. This record is saved. */
  readonly goals: Record<string, EffectorGoal | null>;
  private readonly paths: EffectorPaths;

  constructor(paths: EffectorPaths) {
    this.paths = paths;
    this.goals = Object.fromEntries(paths.models.map((model) => [model.segment, null]));
  }

  /** Takes `asked`, each effector's goal by its segment, in place of the goals before. One not named has none. */
  take(asked: Readonly<Record<string, EffectorGoal | null>> | undefined): void {
    for (const segment in this.goals) {
      const goal = asked?.[segment] ?? null;
      const was = this.goals[segment];
      if (!goal) {
        if (was) this.paths.release(segment);
      } else if (!was || !sameEffectorGoal(goal, was)) {
        this.paths.reach(segment, goal);
      }
      this.goals[segment] = goal;
    }
  }

  /** Forgets every goal without touching the paths: for whoever has reset the tracker itself. */
  forget(): void {
    for (const segment in this.goals) this.goals[segment] = null;
  }
}
