/**
 * **How an overhead blow is read**: a club's blow at the head against the bar an overhead blow is held to
 * (`OverheadBar`), from the club as each step of its action left it and the limb's first touch on
 * the target (`OverheadWatch`).
 */
import { pointOfToRef } from "../../core/bodies/read-motion.ts";
import type { BuiltBody, BuiltSegment } from "../../core/bodies/build/build-body.ts";
import { rigidPoints } from "../../core/bodies/build/rigid.ts";
import { acos, asin } from "../../core/math/real.ts";
import { Vector3 } from "../../core/math/vector.ts";
import type { Vec3 } from "../../core/quantity.ts";
import { swellShapes } from "./swell.ts";

/**
 * **What an overhead blow is held to**: its `energy`, J; how high the club hand rises over the crown in the
 * chamber (`hand`), and the swell over the point it strikes (`rise`), m; the shaft's sweep from
 * the chamber to contact, its least and most, and its largest reversal, degrees; and how far
 * below horizontal the swell's path comes in, degrees.
 */
export type OverheadBar = {
  readonly energy: number;
  readonly hand: number;
  readonly rise: number;
  readonly sweep: readonly [number, number];
  readonly reversal: number;
  readonly descent: number;
};

/** An overhead blow's tests (`OverheadBar`), in the order a reading names those it fell short of. */
const TESTS = Object.freeze([
  "chamber", "one stroke", "descent", "swell on the head", "arm straight", "full strength", "back to guard",
] as const);

/** One of an overhead blow's tests, as the drill names one it fell short of. */
type OverheadTest = typeof TESTS[number];

/**
 * **An overhead blow's reading**: a club's blow at the head against `OverheadBar`. The chamber is the
 * swell's highest place between the action's start and the contact. It reads the club hand's
 * greatest height over the striker's crown up to the chamber (`hand`) and the swell's height there
 * over its place at contact (`rise`), m; the angle the shaft turned from the chamber to contact
 * (`sweep`), and the most it turned back from the farthest it had come (`reversal`), rad; how far
 * below horizontal the swell's last run in came (`descent`), rad; whether the limb's first
 * touch on the target was the swell's collider on the mark (`swell`); the contact's energy over
 * the bar's (`share`); and whether the hand came back to its guard (`back`). `short` names each
 * test it did not meet.
 */
export type Overhead = {
  readonly hand: number;
  readonly rise: number;
  readonly sweep: number;
  readonly reversal: number;
  readonly descent: number;
  readonly swell: boolean;
  readonly share: number;
  readonly back: boolean;
  readonly short: readonly OverheadTest[];
};

/** The club as one step of an overhead blow's action left it. */
interface ClubSample {
  readonly time: number;
  /** How high the club hand and the striker's crown are, world, m. */
  readonly hand: number;
  readonly crown: number;
  /** How high the swell is, world, m. */
  readonly swell: number;
  /** The way the shaft points, world, a unit vector. */
  readonly shaft: Vec3;
}

/**
 * Where the club is on its hand: the two ends of its shaft, each in the hand's frame at the
 * reference pose, and the swell's colliders (`swellShapes`).
 */
interface Club {
  readonly shaftFrom: Vec3;
  readonly shaftTo: Vec3;
  readonly swells: ReadonlySet<number>;
}

/** The club hand's first touch on the target: whether the swell's collider made it, and the segment it was on. */
interface FirstTouch {
  readonly swell: boolean;
  readonly on: string;
}

/**
 * **A contact an overhead blow is read at**: when it was and the energy it gave up, J, against the `bar` it
 * is held to, J; the swell's direction over its last run in, null where it travelled less; how
 * far the elbow was from straight, rad, and the most it may be (`bend`); and whether the hand came
 * back to its guard.
 */
interface OverheadContact {
  readonly time: number;
  readonly energy: number;
  readonly bar: number;
  readonly travel: { readonly direction: Vec3 } | null;
  readonly bent: number;
  readonly bend: number;
  readonly back: boolean;
}

/** Who an overhead blow is between: the striker's body and its club hand, the target's body and the segments of its mark. */
interface OverheadBodies {
  readonly striker: BuiltBody;
  readonly hand: BuiltSegment;
  readonly struck: BuiltBody;
  readonly marked: ReadonlySet<string>;
}

/** The angle between two unit vectors, rad. */
const between = (a: Vec3, b: Vec3): number => acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])));

/**
 * **An overhead blow's watch**: the club each step of its action (`take`), and the overhead blow's reading at a
 * contact (`reading`).
 */
export class OverheadWatch {
  private readonly bodies: OverheadBodies;
  private readonly bar: OverheadBar;
  private readonly head: BuiltSegment;
  /** The striker's crown, in its head's frame at the reference pose. */
  private readonly crown: Vec3;
  private readonly club: Club;
  /** The target's segments' names, by their bodies' ids. */
  private readonly struckSegments: ReadonlyMap<number, string>;
  /** The club at each step of the action, its first step among them. */
  private readonly samples: ClubSample[] = [];
  private touch: FirstTouch | null = null;
  private readonly grip = new Vector3();
  private readonly top = new Vector3();
  private readonly from = new Vector3();
  private readonly to = new Vector3();

  private constructor(bodies: OverheadBodies, bar: OverheadBar, head: BuiltSegment, crown: Vec3, club: Club) {
    this.bodies = bodies;
    this.bar = bar;
    this.head = head;
    this.crown = crown;
    this.club = club;
    this.struckSegments = new Map([...bodies.struck.segments].map(([name, one]) => [one.body.id, name]));
  }

  /**
   * The watch of an overhead blow between `bodies`, held to `bar`; null where there is nothing to read it
   * by: the hand's item has no swell or no shaft, or the striker no head with a crown.
   */
  static of(bodies: OverheadBodies, bar: OverheadBar): OverheadWatch | null {
    const spec = bodies.striker.spec;
    const head = bodies.striker.segments.get("head");
    const crown = spec.segments.find((one) => one.name === "head")?.distal.value;
    const points = rigidPoints(spec, bodies.hand.spec);
    const shaftFrom = points.get("swellFrom")?.value;
    const shaftTo = points.get("swellTo")?.value;
    const swells = swellShapes(bodies.hand.rigid);
    if (swells.size === 0 || head === undefined || crown === undefined || shaftFrom === undefined || shaftTo === undefined) return null;
    return new OverheadWatch(bodies, bar, head, crown, { shaftFrom, shaftTo, swells });
  }

  /** Reads the club as this step left it, at `time`, its swell `swell` m high; and the hand's first touch on the target. */
  take(time: number, swell: number): void {
    const hand = this.bodies.hand;
    pointOfToRef(hand, hand.frame.origin, this.grip);
    pointOfToRef(this.head, this.crown, this.top);
    pointOfToRef(hand, this.club.shaftFrom, this.from);
    pointOfToRef(hand, this.club.shaftTo, this.to);
    const sx = this.to.x - this.from.x;
    const sy = this.to.y - this.from.y;
    const sz = this.to.z - this.from.z;
    const s = Math.sqrt(sx * sx + sy * sy + sz * sz) || 1;
    this.samples.push({ time, hand: this.grip.y, crown: this.top.y, swell, shaft: [sx / s, sy / s, sz / s] });
    this.touch ??= this.touching();
  }

  /** The hand's touch on the target that the solver pushed on in this step, the first of them; null where there is none. */
  private touching(): FirstTouch | null {
    for (const one of this.bodies.striker.physics.contactsOf(this.bodies.hand.body)) {
      const on = one.other ? this.struckSegments.get(one.other.id) : undefined;
      if (on === undefined || !one.pairs.some((pair) => pair.impulse > 0)) continue;
      return { swell: one.pairs.some((pair) => pair.impulse > 0 && this.club.swells.has(pair.mine)), on };
    }
    return null;
  }

  /** The overhead blow's reading at `contact` (`Overhead`). */
  reading(contact: OverheadContact): Overhead {
    const samples = this.samples;
    let end = samples.length - 1;
    while (end > 0 && samples[end]!.time > contact.time) end--;
    let chamber = 0;
    for (let k = 0; k <= end; k++) {
      if (samples[k]!.swell > samples[chamber]!.swell) chamber = k;
    }
    let hand = -Infinity;
    for (let k = 0; k <= chamber; k++) hand = Math.max(hand, samples[k]!.hand - samples[k]!.crown);
    const raised = samples[chamber]!;
    let farthest = 0;
    let reversal = 0;
    for (let k = chamber; k <= end; k++) {
      const now = between(raised.shaft, samples[k]!.shaft);
      farthest = Math.max(farthest, now);
      reversal = Math.max(reversal, farthest - now);
    }
    const rise = raised.swell - samples[end]!.swell;
    const sweep = between(raised.shaft, samples[end]!.shaft);
    const descent = contact.travel ? asin(Math.max(-1, Math.min(1, -contact.travel.direction[1]))) : 0;
    const swell = this.touch !== null && this.touch.swell && this.bodies.marked.has(this.touch.on);
    const share = contact.energy / contact.bar;
    const bar = this.bar;
    const rad = Math.PI / 180;
    const met: Record<OverheadTest, boolean> = {
      "chamber": hand >= bar.hand && rise >= bar.rise,
      "one stroke": sweep >= bar.sweep[0] * rad && sweep <= bar.sweep[1] * rad && reversal <= bar.reversal * rad,
      "descent": descent >= bar.descent * rad,
      "swell on the head": swell,
      "arm straight": contact.bent <= contact.bend,
      "full strength": share >= 1,
      "back to guard": contact.back,
    };
    return { hand, rise, sweep, reversal, descent, swell, share, back: contact.back, short: TESTS.filter((test) => !met[test]) };
  }
}
