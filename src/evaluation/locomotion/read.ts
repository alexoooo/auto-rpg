import type { Reader } from "../evaluation.ts";
import type { BuiltBody } from "../../core/bodies/build/build-body.ts";
import type { BuiltLone } from "../lone.ts";
import { atan2, cos, hypot, sin } from "../../core/math/real.ts";
import { Vector3 } from "../../core/math/vector.ts";
import { massCentreToRef, massOf } from "../../core/bodies/read-motion.ts";
import { uprightness } from "../../control/ground.ts";
import { orderTime } from "../order-time.ts";
import { aboutReader, type AboutReading } from "./about.ts";
import {
  ABOUT_SECONDS, AFTER, HOLD, RUN_UP, scriptOf, START, toward, TURN_RATE, TURNING, WALK, type LocomotionCondition,
} from "./cases.ts";

/**
 * What a Locomotion trial came to: its kind (`LocomotionCondition`), whether the body fell and when, s; over a walk's last
 * `HELD` s, its speed along the way asked and across it as shares of the pace (`along`,
 * `across`); a run's or a turn's fastest speed over any second, m/s (`top`); whether it stopped
 * (`stopped`: standing, and over the trial's last second its root moved under `STILL` m); and how
 * far its root ended from where it stood when its last cue came, m (`moved`). The run's bar: its
 * slowest second, m/s, forward over the held run and along its path over a turning one (`held`);
 * how far the way it went lagged the way asked at most, rad, over a turning run past its first
 * second (`trail`); a stopped run's (one from a walk among them) speed over the second before the
 * stop, m/s (`speed`), and how long from the stop it took to go slower than `HALTED` over
 * `HALT_SPAN`, s (`halt`). A run to a place reads its time lost alone. A step's seconds from its
 * order until its centre of mass first stood within the order's `near` of the place (`arrived`,
 * null where it never did, and read of a step and of a leave alone). Of a leave, how many times a foot came to the ground until it fell
 * (`landings`), and at how many of them it then trod on the body lying (`trod`, `landingsOn`). Null where the trial does not read it. The
 * seconds lost against its orders, and how long it had been down at the end (`lost`, `downFor`:
 * `orderTime`).
 */
export type LocomotionReading = {
  readonly kind: LocomotionCondition["kind"];
  readonly fell: boolean;
  readonly fellAt: number | null;
  readonly along: number | null;
  readonly across: number | null;
  readonly top: number | null;
  readonly held: number | null;
  readonly trail: number | null;
  readonly speed: number | null;
  readonly halt: number | null;
  readonly arrived?: number | null;
  readonly landings?: number;
  readonly trod?: number;
  readonly about?: AboutReading;
  readonly stopped: boolean;
  readonly moved: number;
  readonly seconds: number;
  readonly lost: number;
  readonly downFor: number | null;
};

/**
 * The span of a walk read for its pace, s, ending as the stop is asked; and how far a stopped
 * body's root moves over the last second at most, m.
 */
const HELD = 2;
const STILL = .05;

/** Under what speed a run has stopped, m/s, read over how long, s; and how far apart the turning run's way is read, s. */
const HALTED = .15;
const HALT_SPAN = .25;
const TRAIL_SPAN = .5;

/** How long a foot touches nothing before its next touch is a landing, s: longer than a sole's bounce. */
const OFF = .1;

/** How far down a foot pushes on what it treads on, of the push: more down than aside. */
const DOWNWARD = Math.SQRT1_2;

/**
 * **How a body's feet land beside one lying**, read each step: a foot that touched nothing for `OFF` s and then touches has landed,
 * and has trodden on the body lying if that bears it from below before it next leaves.
 */
function landingsOn({ world, body }: BuiltLone, on: BuiltBody) {
  const under = new Set([...on.segments.values()].map((segment) => segment.body));
  const { spec, segments } = body.built;
  const feet = (spec.ends ?? []).filter((end) => end.kind === "foot")
    .map((end) => ({ sole: segments.get(end.segment)!.body, off: 0, trod: true }));
  let landings = 0;
  let trod = 0;
  return {
    step() {
      for (const foot of feet) {
        const touches = world.physics.contactsOf(foot.sole).filter((touch) => touch.impulse > 0);
        if (touches.length === 0) {
          foot.off++;
          continue;
        }
        if (foot.off >= OFF * world.hz) {
          landings++;
          foot.trod = false;
        }
        foot.off = 0;
        if (foot.trod || !touches.some(({ other, pairs }) => other !== null && under.has(other)
          && pairs.some(({ normal, impulse }) => impulse > 0 && normal[1] < -DOWNWARD))) continue;
        foot.trod = true;
        trod++;
      }
    },
    reading: () => ({ landings, trod }),
  };
}

/**
 * The reader of `condition`'s trial: the root segment's ground point every step, read when the trial has run `AFTER` s past its last cue.
 */
export function readLocomotion(built: BuiltLone, condition: LocomotionCondition): Reader<LocomotionReading> {
  const { world, body, lying } = built;
  const spec = body.built.spec;
  const rootName = spec.segments.find((segment) => !spec.joints.some((joint) => joint.child === segment.name))!.name;
  const root = body.built.segments.get(rootName)!.pose;
  const hz = world.hz;
  const { cues, last } = scriptOf(condition);
  const parts = [...body.built.segments.values()];
  const mass = massOf(parts);
  const upright = uprightness(body.built);
  const orders = orderTime(cues, hz);
  const centre = new Vector3();
  const velocity = new Vector3();
  const work = new Vector3();
  const end = Math.round((last + AFTER) * hz);
  const path: number[] = [];
  const feet = lying ? landingsOn(built, lying) : null;
  // A step's or a leave's place and how near it the order is met: its first cue's.
  const asked = condition.kind === "step" || condition.kind === "leave" ? cues[0]!.orders?.move : null;
  const place = asked?.kind === "place" ? asked : null;
  const about = condition.kind === "about"
    ? aboutReader(built, { from: condition.at, seconds: ABOUT_SECONDS, way: toward(condition.way), pace: condition.pace }) : null;
  let fellAt: number | null = null;
  let arrived: number | null = null;
  let steps = 0;
  const at = (seconds: number) => 2 * Math.min(path.length / 2 - 1, Math.max(0, Math.round(seconds * hz) - 1));
  return {
    afterStep() {
      steps++;
      path.push(root.position.x, root.position.z);
      if (fellAt === null && body.body.down) fellAt = world.time;
      massCentreToRef(parts, mass, centre, work, velocity);
      orders.step(centre, velocity, upright.fallen());
      if (fellAt === null) feet?.step();
      about?.step(centre);
      if (place && arrived === null && steps > START * hz && steps <= last * hz && !upright.fallen()
        && hypot(centre.x - place.points[0]!.x, centre.z - place.points[0]!.z) <= place.near) arrived = steps / hz - START;
    },
    get ended() { return steps >= end; },
    reading() {
      const x = (seconds: number) => path[at(seconds)]!;
      const z = (seconds: number) => path[at(seconds) + 1]!;
      const gap = (a: number, b: number) => {
        const dx = x(b) - x(a);
        const dz = z(b) - z(a);
        return Math.sqrt(dx * dx + dz * dz);
      };
      const ended = world.time;
      const standing = !body.body.down;
      let along: number | null = null;
      let across: number | null = null;
      let top: number | null = null;
      if (condition.kind === "walk") {
        const way = condition.way * Math.PI / 180;
        const from = START + WALK - HELD;
        const to = START + WALK;
        const dx = (x(to) - x(from)) / HELD;
        const dz = (z(to) - z(from)) / HELD;
        along = (dx * sin(way) + dz * cos(way)) / condition.pace;
        across = (dx * cos(way) - dz * sin(way)) / condition.pace;
      }
      if (condition.kind === "run" || condition.kind === "turn") {
        top = 0;
        for (let step = (START + 1) * hz; step <= last * hz; step++) top = Math.max(top, gap(step / hz - 1, step / hz));
      }
      let held: number | null = null;
      let trail: number | null = null;
      let speed: number | null = null;
      let halt: number | null = null;
      // The slowest second between `from` and `to`, s: forward (+z), or along the path.
      const slowest = (from: number, to: number, forward: boolean) => {
        let least = Infinity;
        for (let step = Math.round((from + 1) * hz); step <= Math.round(to * hz); step++) {
          least = Math.min(least, forward ? z(step / hz) - z(step / hz - 1) : gap(step / hz - 1, step / hz));
        }
        return least;
      };
      if (condition.kind === "run-held") held = slowest(START + RUN_UP, START + RUN_UP + HOLD, true);
      if (condition.kind === "run-turn") {
        const from = START + RUN_UP;
        held = slowest(from, from + TURNING, false);
        trail = 0;
        for (let step = Math.round((from + 1) * hz); step <= Math.round((from + TURNING - TRAIL_SPAN / 2) * hz); step++) {
          const time = step / hz;
          const asked = condition.way * TURN_RATE * (time - from);
          const dx = x(time + TRAIL_SPAN / 2) - x(time - TRAIL_SPAN / 2);
          const dz = z(time + TRAIL_SPAN / 2) - z(time - TRAIL_SPAN / 2);
          const ax = sin(asked);
          const az = cos(asked);
          trail = Math.max(trail, Math.abs(atan2(dx * az - dz * ax, dx * ax + dz * az)));
        }
      }
      if (condition.kind === "run-stop" || condition.kind === "run") {
        speed = gap(last - 1, last);
        for (let step = Math.round(last * hz); step <= Math.round((ended - HALT_SPAN) * hz); step++)
          if (gap(step / hz, step / hz + HALT_SPAN) / HALT_SPAN < HALTED) {
            halt = step / hz - last;
            break;
          }
      }
      return {
        kind: condition.kind,
        fell: fellAt !== null,
        fellAt,
        along,
        across,
        top,
        held,
        trail,
        speed,
        halt,
        ...(place ? { arrived } : {}),
        ...feet?.reading(),
        ...(about ? { about: about.reading() } : {}),
        stopped: standing && gap(ended - 1, ended) < STILL,
        moved: gap(last, ended),
        seconds: ended,
        ...orders.reading(),
      };
    },
  };
}
