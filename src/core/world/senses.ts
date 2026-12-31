import { configurationCode, configurationAt } from "../bodies/build/configurations.ts";
import { NOTHING_SENSED, OFF_BODY, reactionSteps, sensedSpec, shownSegments } from "../bodies/senses.ts";
import type { BodySense, Senses, ShownSegments } from "../bodies/senses.ts";
import { Vector3 } from "../math/vector.ts";
import type { BuiltBody, BuiltSegment } from "../bodies/build/build-body.ts";
import { centreOfToRef } from "../bodies/read-motion.ts";
import { attachment } from "../bodies/read-body.ts";

import type { World } from "./world.ts";

import type { SolidSense } from "../bodies/object-senses.ts";

/**
 * A body the senses carry: who it is, whether it is out of the fight, whether it is down and its
 * life, each asked once a step, and the fixed geometry it is granted.
 */
interface Sensed {
  readonly id: string;
  readonly side: string;
  readonly built: BuiltBody;
  out(): boolean;
  /** Whether it is down; never, unless given. */
  down?(): boolean;
  /** Its life, a fraction of its full life (`Pool.bar`); whole, unless given. */
  life?(): number;
  /** Whether others go through it (`BodySense.passable`); never, unless given. */
  passable?(): boolean;
  readonly solids?: readonly SolidSense[];
}

export interface SensesHub {
  /**
   * Carry `sensed`. Returns what it senses: every body carried but itself, whether added before
   * it or after, each as late as its reaction time (`reactionSteps`). Until the next step the
   * others see it as it stands now, in the fight.
   */
  add(sensed: Sensed): () => Senses;
  /** Stop carrying a body before its physics is disposed. */
  remove(id: string): void;
  /** Its memory (`src/core/state.ts`): each body's frames and which of them is shown, by the body's id. */
  readonly state: object;
  /**
   * Show every body again from its frames. What the others are shown of a body is written each
   * step from its frames; after a load of the state it would show the step before the load until
   * the next step, so a load calls this (`loadWorld`).
   */
  show(): void;
  dispose(): void;
}

/** Senses that tell the time and nothing else: a body alone on a stand. */
export function clockSenses(world: World): () => Senses {
  const senses = { ...NOTHING_SENSED };
  return () => {
    senses.time = world.time;
    return senses;
  };
}

/**
 * A segment's numbers in a frame (`SEGMENT` apiece), each by where it starts: its position, turn,
 * centre, velocity and spin, then its configuration's code (`configurationCode`) or `OFF_BODY`.
 * A numeric layout.
 */
const SEGMENT_AT = { position: 0, rotation: 3, centre: 7, velocity: 10, spin: 13, configuration: 16 } as const;
const SEGMENT = 17;
/**
 * A body's own numbers in a frame, after its segments' (`BODY` in all), each by where it starts:
 * the centre of the parts on it and that centre's velocity, whether it is out, whether it is
 * down, its life, its observation time and whether others go through it. A numeric layout.
 */
const BODY_AT = { centre: 0, velocity: 3, out: 6, down: 7, life: 8, time: 9, passable: 10 } as const;
const BODY = 11;

/** How many numbers one frame of a body of `segments` segments holds: each segment's, then the body's own. */
function frameLength(segments: number): number {
  return SEGMENT * segments + BODY;
}

/**
 * **The one layer between the world and every mind's `Senses`.** In the step's sensing phase
 * (`World.sense`) it reads every body it carries as the last solver step left it, and shows each
 * to every other as late as that other's reaction time (`reactionSteps`). Every mind of one
 * reaction time in a step therefore sees the same moment, and none sees another through its view.
 *
 * `clock` is when the fight's clock started and when it gives its verdict at the latest
 * (`Senses.begins`, `Senses.ends`), none unless given. Each body's frames are its memory
 * (`Remembered`), plain numbers, and the hub's state.
 */
export function createSenses(world: World, clock?: { readonly begins: number; readonly ends: number }): SensesHub {
  const carried: Carried[] = [];
  const state = new Map<string, Remembered>();
  const p = new Vector3();
  const v = new Vector3();
  const w = new Vector3();
  // The longest reaction time of any body carried, steps: every body's frames hold that many steps back.
  let longest = 0;

  /**
   * `entry`'s body as it stands, into `frame`: each segment's numbers (`SEGMENT_AT`), then the
   * body's own (`BODY_AT`), its centre and velocity those of the parts still on it.
   */
  const read = (entry: Carried, frame: Float64Array, out: boolean, down: boolean, life: number): void => {
    // The mass of the parts on the body, and their centres and velocities weighted by it. They are
    // scalars because this runs for every body in every step, and must allocate nothing.
    let mass = 0;
    let cx = 0;
    let cy = 0;
    let cz = 0;
    let vx = 0;
    let vy = 0;
    let vz = 0;
    for (let i = 0; i < entry.segments.length; i++) {
      const segment = entry.segments[i]!;
      const segmentAt = SEGMENT * i;
      centreOfToRef(segment, p);
      segment.body.linearVelocityToRef(v);
      segment.body.angularVelocityToRef(w);
      segment.pose.position.toArray(frame, segmentAt + SEGMENT_AT.position);
      segment.pose.rotation.toArray(frame, segmentAt + SEGMENT_AT.rotation);
      p.toArray(frame, segmentAt + SEGMENT_AT.centre);
      v.toArray(frame, segmentAt + SEGMENT_AT.velocity);
      w.toArray(frame, segmentAt + SEGMENT_AT.spin);
      if (!entry.attached(segment)) {
        frame[segmentAt + SEGMENT_AT.configuration] = OFF_BODY;
        continue;
      }
      frame[segmentAt + SEGMENT_AT.configuration] = configurationCode(segment.spec, segment.configuration?.applied);
      const m = segment.rigid.mass;
      mass += m;
      cx += m * p.x;
      cy += m * p.y;
      cz += m * p.z;
      vx += m * v.x;
      vy += m * v.y;
      vz += m * v.z;
    }
    const bodyAt = SEGMENT * entry.segments.length;
    frame[bodyAt + BODY_AT.centre] = cx / mass;
    frame[bodyAt + BODY_AT.centre + 1] = cy / mass;
    frame[bodyAt + BODY_AT.centre + 2] = cz / mass;
    frame[bodyAt + BODY_AT.velocity] = vx / mass;
    frame[bodyAt + BODY_AT.velocity + 1] = vy / mass;
    frame[bodyAt + BODY_AT.velocity + 2] = vz / mass;
    frame[bodyAt + BODY_AT.out] = out ? 1 : 0;
    frame[bodyAt + BODY_AT.down] = down ? 1 : 0;
    frame[bodyAt + BODY_AT.life] = life;
    frame[bodyAt + BODY_AT.time] = world.time;
    frame[bodyAt + BODY_AT.passable] = entry.sensed.passable?.() ? 1 : 0;
  };
  /** `frame` of `entry` into what one of its showings (`Shown`) shows: the numbers `read` wrote, each taken from where it wrote it. */
  const show = (entry: Carried, frame: Float64Array, { view, sense }: Shown): void => {
    for (let i = 0; i < view.all.length; i++) {
      const s = view.all[i]!;
      const segmentAt = SEGMENT * i;
      s.position.fromArray(frame, segmentAt + SEGMENT_AT.position);
      s.rotation.fromArray(frame, segmentAt + SEGMENT_AT.rotation);
      s.centre.fromArray(frame, segmentAt + SEGMENT_AT.centre);
      s.velocity.fromArray(frame, segmentAt + SEGMENT_AT.velocity);
      s.spin.fromArray(frame, segmentAt + SEGMENT_AT.spin);
      const pose = frame[segmentAt + SEGMENT_AT.configuration]!;
      view.mark(i, pose !== OFF_BODY);
      if (pose >= 0) s.configuration = configurationAt(entry.segments[i]!.spec, pose);
    }
    sense.segments = view.settle();
    const bodyAt = SEGMENT * view.all.length;
    sense.centre.fromArray(frame, bodyAt + BODY_AT.centre);
    sense.velocity.fromArray(frame, bodyAt + BODY_AT.velocity);
    sense.out = frame[bodyAt + BODY_AT.out] === 1;
    sense.down = frame[bodyAt + BODY_AT.down] === 1;
    sense.life = frame[bodyAt + BODY_AT.life]!;
    sense.time = frame[bodyAt + BODY_AT.time]!;
    sense.passable = frame[bodyAt + BODY_AT.passable] === 1;
  };
  /** Each of `entry`'s showings from the frame as many steps old as the reaction time it is shown at. */
  const showAll = (entry: Carried): void => {
    const memory = state.get(entry.sensed.id)!;
    for (const [steps, shown] of entry.shown) show(entry, aged(memory, steps), shown);
  };
  /** What `entry` is shown as to a body seeing `steps` late: made, and shown from its frames, the first time such a body is carried. */
  const shownAt = (entry: Carried, steps: number): BodySense => {
    let shown = entry.shown.get(steps);
    if (!shown) {
      const view = shownSegments(entry.names);
      const { id, side } = entry.sensed;
      shown = {
        view,
        sense: {
          id,
          side,
          spec: entry.spec,
          out: false,
          down: false,
          life: 1,
          time: world.time,
          centre: new Vector3(),
          velocity: new Vector3(),
          segments: view.settle(),
        },
      };
      entry.shown.set(steps, shown);
      show(entry, aged(state.get(id)!, steps), shown);
    }
    return shown.sense;
  };

  const hook = world.sense(() => {
    for (const entry of carried) {
      // The newest frame goes where the oldest was.
      const memory = state.get(entry.sensed.id)!;
      read(entry, memory.frames[memory.at]!, entry.sensed.out(), entry.sensed.down?.() ?? false, entry.sensed.life?.() ?? 1);
      memory.at = (memory.at + 1) % memory.frames.length;
      showAll(entry);
    }
  });

  return {
    state,
    remove(id) {
      const index = carried.findIndex((entry) => entry.sensed.id === id);
      if (index < 0) return;
      carried.splice(index, 1);
      state.delete(id);
      for (const entry of carried) {
        const other = entry.others.findIndex((body) => body.id === id);
        if (other >= 0) entry.others.splice(other, 1);
      }
    },
    show() { for (const entry of carried) showAll(entry); },
    add(sensed) {
      if (state.has(sensed.id)) throw new Error(`the senses carry a body called ${sensed.id} already`);
      const names = [...sensed.built.segments.keys()];
      const segments = [...sensed.built.segments.values()];
      const late = reactionSteps(sensed.built.spec, world.hz);
      const entry: Carried = {
        sensed,
        names,
        segments,
        attached: attachment(sensed.built),
        spec: sensedSpec(sensed.built.spec),
        late,
        shown: new Map(),
        others: [],
      };
      // A body that sees later than any before lengthens every body's frames by copies of its oldest, which were never kept: until the
      // steps catch up, it is shown each other body as it stood in the oldest frame kept of it.
      if (late > longest) {
        for (const memory of state.values()) {
          const oldest = Array.from({ length: late - longest }, () => memory.frames[memory.at]!.slice());
          memory.frames.splice(memory.at, 0, ...oldest);
        }
        longest = late;
      }
      // Every frame starts as the body stands, in the fight, up and with the life it has: `out` and `down` are first asked at the
      // next step.
      const standing = new Float64Array(frameLength(segments.length));
      const memory: Remembered = { at: 0, frames: [] };
      read(entry, standing, false, false, sensed.life?.() ?? 1);
      for (let i = 0; i <= longest; i++) memory.frames.push(standing.slice());
      state.set(sensed.id, memory);
      for (const other of carried) {
        other.others.push(shownAt(entry, other.late));
        entry.others.push(shownAt(other, late));
      }
      carried.push(entry);
      const senses: Senses = {
        get time() { return world.time; },
        side: sensed.side,
        get out() { return sensed.out(); },
        get life() { return sensed.life?.() ?? 1; },
        ...(clock === undefined ? {} : { begins: clock.begins, ends: clock.ends }),
        reaction: late / world.hz,
        others: entry.others,
      };
      if (sensed.solids) Object.defineProperty(senses, "solids", { enumerable: true, get: () => sensed.solids });
      return () => senses;
    },
    dispose() {
      hook.dispose();
      carried.length = 0;
    },
  };
}

/** **A body as the others of one reaction time are shown it**: its segments' view, and the sense that view is settled into. */
interface Shown {
  readonly view: ShownSegments;
  readonly sense: { -readonly [K in keyof BodySense]: BodySense[K] };
}

interface Carried {
  readonly sensed: Sensed;
  readonly names: readonly string[];
  readonly segments: readonly BuiltSegment[];
  /** Whether a segment is on the body (`attachment`). */
  readonly attached: (segment: BuiltSegment) => boolean;
  /** Its spec as the others sense it (`sensedSpec`), the same in every showing. */
  readonly spec: BodySense["spec"];
  /** How many steps late it sees the others (`reactionSteps`). */
  readonly late: number;
  /** What the others are shown of it, one showing for each reaction time among them, by its steps. */
  readonly shown: Map<number, Shown>;
  /** What it is shown: each other's showing at its own reaction time. */
  readonly others: BodySense[];
}

/**
 * **What the senses remember of a body**: a frame for each step back to the longest reaction time
 * carried, and the next to be written over, the oldest. The newest is the one before it.
 */
interface Remembered {
  readonly frames: Float64Array[];
  at: number;
}

/** The frame of `memory` written `steps` steps ago: the newest is the one before `at`. */
const aged = (memory: Remembered, steps: number): Float64Array => {
  const count = memory.frames.length;
  return memory.frames[(memory.at + count - 1 - steps) % count]!;
};
