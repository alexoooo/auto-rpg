import { carriedAt } from "../../core/bodies/spec/body.ts";
import { fistOn } from "../../core/bodies/human/endpoints.ts";
import { predictIntercept } from "../../control/whole-body/intercept.ts";
import { Vector3, type Quaternion } from "../../core/math/vector.ts";
import type { BodyView } from "../../control/body.ts";
import { rigidPoints } from "../../core/bodies/build/rigid.ts";
import { hypot } from "../../core/math/real.ts";
import { aimOf } from "../reach/hand.ts";
import { bellyOf, frameOf, segmentOf, type BodySpec } from "../../core/bodies/spec/body.ts";
import { defaultStrikeLimbs } from "./default-strike-limbs.ts";
import { effectorAim } from "../../control/effectors.ts";
import type { Vec3 } from "../../core/quantity.ts";
import { dot, sub } from "../../core/bodies/spec/vec.ts";
import type { Cover } from "../framework/intent.ts";
import type { BodySense } from "../../core/bodies/senses.ts";
import { lieBy, type Position } from "../../control/ground-reading.ts";

/**
 * **What counts as a threat**: a foe's striking point within `within` m of the head and closing
 * on it at over `closing` m/s.
 */
const THREAT: Threat = Object.freeze({ within: 1.5, closing: 2 });

/**
 * **What a ward covers** (`threatOf` with `hold`, `nearest` and `armed`): the foe's striking point
 * nearest the body within `within` m, however slowly it closes, so the cover stands between the
 * foe's weapon and the body before any blow begins; of a foe that holds a weapon, the hand that
 * holds it, which a blow with it turns about, and not a hand that holds nothing, which comes
 * nearer while the weapon is drawn back; read where it is now, carried on from where the senses
 * show it (`lead`): 2 m, an arm and a short blade with a step to spare.
 */
const WARD: Threat = Object.freeze({ within: 2, closing: -Infinity });

/** A blow predicted to land (`threatOf`): a threat's striking point crossing the plane `out` m ahead of the head within `horizon` s. */
const PREDICTION = Object.freeze({ out: .2, horizon: .4 });

/**
 * How a threat is read (`threatOf`): what counts as one; with `prediction`, its predicted crossing;
 * with `body`, the body's axis guarded in place of the head; with `hold`, a point with no
 * crossing covered where it is; with `nearest`, of the points that count the nearest the place
 * guarded, not the fastest closing; with `armed`, of a foe whose striking limb holds an item, those
 * limbs alone, each read at its own point (`Striking.grip`); with `lead`, each point carried along
 * its sensed velocity for as long as the senses show it late (`BodySense.time`), to where it is now.
 */
interface ThreatReading {
  readonly counts: Threat;
  readonly prediction?: { readonly out: number; readonly horizon: number };
  readonly body?: boolean;
  readonly hold?: boolean;
  readonly nearest?: boolean;
  readonly armed?: boolean;
  readonly lead?: boolean;
}

/** The readings minds use: the threat as it stands, its predicted contact on the head or on the body, and the weapon warded off. */
export const READINGS = Object.freeze({
  threat: Object.freeze({ counts: THREAT }),
  predicted: Object.freeze({ counts: THREAT, prediction: PREDICTION }),
  body: Object.freeze({ counts: THREAT, prediction: PREDICTION, body: true }),
  ward: Object.freeze({ counts: WARD, prediction: PREDICTION, body: true, hold: true, nearest: true, armed: true, lead: true }),
}) satisfies Readonly<Record<string, ThreatReading>>;

/** What counts as a threat (`THREAT`). */
interface Threat {
  readonly within: number;
  readonly closing: number;
}

/**
 * A limb a threat is read from, and in its own frame the point it strikes with and, where it holds
 * an item, its own point (its effector's), which holds the item; null where it holds none.
 */
interface Striking {
  readonly limb: string;
  readonly local: Vec3;
  readonly grip: Vec3 | null
}

/**
 * **What a blow of a body of `spec` is read from**: each limb in its default attack model (`defaultStrikeLimbs`) but
 * the feet it stands on, whose steps are no blow (a human's hands, a reptile's mouth), and the point
 * each strikes with, in its own frame: a hand's aim (`aimOf`: what it holds, else its knuckles),
 * another limb's (`effectorAim`). A limb with no such point is left out.
 */
function strikingPoints(spec: BodySpec): readonly Striking[] {
  const feet = (spec.ends ?? []).flatMap((end) => end.kind === "foot" ? [end.segment] : []);
  return defaultStrikeLimbs(spec).filter((limb) => !feet.includes(limb)).flatMap((limb): Striking[] => {
    const segment = segmentOf(spec, limb);
    const hand = fistOn(spec, "left") === limb ? "left" : fistOn(spec, "right") === limb ? "right" : null;
    const points = segment && rigidPoints(spec, segment);
    const at = points && points.get(hand ? aimOf(spec, hand) : effectorAim(spec, limb));
    if (!segment || !points || !at) return [];
    const own = carriedAt(spec, limb) !== undefined ? spec.effectors?.find((effector) => effector.segment === limb)?.point : undefined;
    const grip = own === undefined ? undefined : points.get(own);
    const { origin, x, y, z } = frameOf(segment);
    const local = (point: Vec3): Vec3 => {
      const from = sub(point, origin);
      return [dot(from, x), dot(from, y), dot(from, z)];
    };
    return [{ limb, local: local(at.value), grip: grip ? local(grip.value) : null }];
  });
}

/** Each spec's striking points, found once: a spec is immutable, and so is what is read from it. */
const STRIKING = new WeakMap<BodySpec, readonly Striking[]>();

/** The vectors a threat reading works in, which carry nothing between calls. */
interface ThreatWork {
  readonly point: Vector3;
  readonly velocity: Vector3;
  readonly lever: Vector3
}

/**
 * **A threat read with its blow** (`threatOf`): what to cover, the speed its striking point closes
 * on the head at, m/s, its time to contact, s, and whose limb it is.
 */
export interface Blow {
  cover: Cover;
  closing: number;
  seconds: number;
  foe: BodySense;
  limb: string;
}

/** A mind's own threat readings (`threatOf`, `incomingThreat`), working in vectors no other mind shares. */
/** What a threat is read from (`threatOf`): the body's senses, its head and its centre of mass. */
interface ThreatView {
  readonly senses: BodyView["senses"];
  readonly head: BodyView["head"];
  readonly balance: Pick<BodyView["balance"], "centre">;
}

export function threatReader() {
  const work: ThreatWork = { point: new Vector3(), velocity: new Vector3(), lever: new Vector3() };
  return {
    threatOf: (view: ThreatView, reading: ThreatReading = READINGS.threat) => threatOf(view, work, reading)?.cover ?? null,
    /**
     * The threat (`threatOf`), with the speed its striking point closes on the head at, m/s, its time to contact, s, and whose limb it is.
     */
    blowOf: (view: ThreatView, reading: ThreatReading = READINGS.threat) => threatOf(view, work, reading),
    incomingThreat: (view: BodyView, ownVelocity: Vec3, counts?: Threat) => incomingThreat(view, ownVelocity, work, counts),
  };
}

/**
 * **What a foe's body is doing**, read from what is sensed of it: striking, a blow of its predicted
 * to reach the head (`READINGS.predicted`); down by its spec's rule (`BodySense.down`), and rising,
 * down with its centre of mass going up faster than `RISING`; else clear. What a profile's trials are
 * read by (`Start.phase`).
 */
export type FoePhase = "striking" | "down" | "rising" | "clear";

/** Where `local` (a direction in a segment's own frame) points now, by its turn `rotation`, world: its y. */
const upOf = (rotation: Quaternion, local: Vec3): number =>
  new Vector3(local[0], local[1], local[2]).applyRotationQuaternionToRef(rotation, SCRATCH).y;
const SCRATCH = new Vector3();

/**
 * **A sensed body's posture** (`Position`'s names): standing while it is not down; down, how it
 * lies by its base (`marks.base`, `lieBy`): its reference belly (`bellyOf`) and left carried into
 * its base's frame (`frameOf`) and turned as the base is turned now; between where its base is not
 * sensed.
 */
export function sensedPosture(other: BodySense): Position {
  if (!other.down) return "standing";
  const base = segmentOf(other.spec, other.spec.marks.base);
  const rotation = other.segments.get(other.spec.marks.base)?.rotation;
  if (!base || !rotation) return "between";
  const { x, y, z } = frameOf(base);
  const [bx, by, bz] = bellyOf(other.spec);
  return lieBy(upOf(rotation, [x[0] * bx + x[1] * by + x[2] * bz, y[0] * bx + y[1] * by + y[2] * bz, z[0] * bx + z[1] * by + z[2] * bz]),
    upOf(rotation, [-x[0], -y[0], -z[0]]));
}

/** How fast a fallen body's centre of mass goes up for it to read as rising, m/s. */
const RISING = 0.2;

/** The phase (`FoePhase`) of `focus`, `blow` the blow predicted to reach the head (`blowOf`); clear with no focus. */
export function foePhase(focus: BodySense | null, blow: Blow | null): FoePhase {
  if (!focus) return "clear";
  if (focus.down) return focus.velocity.y > RISING ? "rising" : "down";
  return blow?.foe.id === focus.id ? "striking" : "clear";
}

/**
 * **The phase of the body `focus` names to a body that senses as `view` does** (`foePhase`, the
 * blow predicted, `READINGS.predicted`): the rule a reader outside the mind reads it by, a drill's
 * record of where its strike began.
 */
export function sensedPhase(view: ThreatView, focus: string): FoePhase {
  return foePhase(view.senses.others.find((other) => other.id === focus) ?? null, threatReader().blowOf(view, READINGS.predicted));
}

/**
 * The cover a body's senses ask for: of every other side's body still in the fight, the point
 * of each limb it strikes with (`strikingPoints`: a hand's aim, a reptile's mouth; placed by the
 * limb's sensed frame, moving with its sensed velocity and spin) that closes fastest on this body's
 * head, if it is a threat (`counts`:
 * `THREAT`, unless an experiment passes another); guarded, the head. Null with none. The closing
 * speed is the point's own toward the head as the head stands. What is sensed is as old as the
 * senses' delay; only `lead` carries a point on by it. With `prediction`, a constant-velocity
 * crossing of the plane ahead of the head replaces the current point; a threat already inside
 * the plane is covered immediately. No crossing in the horizon means no candidate. With `body`, what
 * is guarded against each point is not the head but the point of the body's axis, from its centre
 * of mass to its head, nearest it, so a blow at the trunk or an arm is read as one at the head is.
 * With `hold`, a point the prediction finds no crossing for is covered where it is. Its time to
 * contact is the crossing's, or with none its distance at its closing speed.
 */
function threatOf(
  view: ThreatView,
  { point, velocity, lever }: ThreatWork,
  { counts, prediction, body = false, hold = false, nearest = false, armed = false, lead = false }: ThreatReading,
): Blow | null {
  const { senses, head } = view;
  let threat: Vec3 | null = null;
  let guarded: Vec3 | null = null;
  let fastest = counts.closing;
  let soon = Infinity;
  let nearestFar = Infinity;
  let chosen = 0;
  let by: { foe: BodySense; limb: string } | null = null;
  for (const other of senses.others) {
    if (other.side === senses.side || other.out) continue;
    let striking = STRIKING.get(other.spec);
    if (!striking) STRIKING.set(other.spec, striking = strikingPoints(other.spec));
    const weapons = armed && striking.some(({ grip }) => grip !== null);
    for (let k = 0; k < striking.length; k++) {
      const { limb, grip } = striking[k]!;
      const local = weapons ? grip : striking[k]!.local;
      const sensed = other.segments.get(limb);
      if (!sensed || !local) continue;
      point.set(local[0], local[1], local[2]).applyRotationQuaternionToRef(sensed.rotation, point).addInPlace(sensed.position);
      // The point moves with the hand's centre of mass, and with its spin about that centre.
      point.subtractToRef(sensed.centre, lever);
      Vector3.CrossToRef(sensed.spin, lever, velocity).addInPlace(sensed.velocity);
      if (lead && other.time !== undefined) {
        const late = senses.time - other.time;
        point.addInPlaceFromFloats(velocity.x * late, velocity.y * late, velocity.z * late);
      }
      const at = body ? axisPoint(view.balance.centre, head, point) : [head.x, head.y, head.z] as const;
      const dx = point.x - at[0];
      const dy = point.y - at[1];
      const dz = point.z - at[2];
      const far = hypot(dx, dy, dz);
      if (far > counts.within || far === 0) continue;
      const closing = -(dx * velocity.x + dy * velocity.y + dz * velocity.z) / far;
      if (nearest ? closing <= counts.closing || far >= nearestFar : closing <= fastest) continue;
      let candidate: Vec3 = [point.x, point.y, point.z];
      let seconds = far / closing;
      if (prediction && far > prediction.out) {
        const normal: Vec3 = [dx / far, dy / far, dz / far];
        const crossing = predictIntercept({ time: senses.time, position: candidate, velocity: [velocity.x, velocity.y, velocity.z] },
          [0, 0, 0], { normal, point: [at[0] + normal[0] * prediction.out, at[1] + normal[1] * prediction.out,
            at[2] + normal[2] * prediction.out] }, senses.time, prediction.horizon);
        if (crossing) {
          candidate = crossing.position;
          seconds = crossing.seconds;
        }
        else if (!hold) continue;
      }
      fastest = nearest ? fastest : closing;
      nearestFar = far;
      chosen = closing;
      soon = seconds;
      threat = candidate;
      guarded = [at[0], at[1], at[2]];
      by = { foe: other, limb };
    }
  }
  return threat && guarded && by && { cover: { threat, guarded }, closing: chosen, seconds: soon, ...by };
}

/** The point of the segment from `from` to `to` nearest `point`. */
function axisPoint(
  from: { readonly x: number; readonly y: number; readonly z: number },
  to: { readonly x: number; readonly y: number; readonly z: number },
  point: Vector3,
): readonly [number, number, number] {
  const ax = to.x - from.x;
  const ay = to.y - from.y;
  const az = to.z - from.z;
  const length = ax * ax + ay * ay + az * az;
  const along = ((point.x - from.x) * ax + (point.y - from.y) * ay + (point.z - from.z) * az) / length;
  const t = length === 0 ? 0 : Math.min(1, Math.max(0, along));
  return [from.x + t * ax, from.y + t * ay, from.z + t * az];
}

/**
 * **Predictive cover** (`incomingThreat`): a striking point counts when its sensed ray, closing on
 * the guarded point, enters `out` m of it within `horizon` s; the cover is asked to be in place in
 * that time, never under `minimum` s. Planning inputs only: physics decides what is blocked.
 */
const DEFENSE = Object.freeze({ out: .3, horizon: .3, minimum: .05 });

/** Detached constant-motion threat, corrected for sample age and the guarded point's own motion. */
function incomingThreat(view: BodyView, ownVelocity: Vec3, { point, velocity, lever }: ThreatWork, counts: Threat = THREAT) {
  let best: { cover: Cover; seconds: number; closing: number; foe: string; limb: string } | null = null;
  for (const foe of view.senses.others) {
    if (foe.side === view.senses.side || foe.out) continue;
    let striking = STRIKING.get(foe.spec);
    if (!striking) STRIKING.set(foe.spec, striking = strikingPoints(foe.spec));
    for (let k = 0; k < striking.length; k++) {
      const { limb, local } = striking[k]!;
      const sensed = foe.segments.get(limb);
      if (!sensed) continue;
      point.set(...local).applyRotationQuaternionToRef(sensed.rotation, point).addInPlace(sensed.position);
      point.subtractToRef(sensed.centre, lever);
      Vector3.CrossToRef(sensed.spin, lever, velocity).addInPlace(sensed.velocity);
      const age = Math.max(0, view.time - (foe.time ?? view.time));
      const position: Vec3 = [point.x + age * velocity.x, point.y + age * velocity.y, point.z + age * velocity.z];
      const relative: Vec3 = [velocity.x - ownVelocity[0], velocity.y - ownVelocity[1], velocity.z - ownVelocity[2]];
      const dx = position[0] - view.head.x;
      const dy = position[1] - view.head.y;
      const dz = position[2] - view.head.z;
      const far = hypot(dx, dy, dz);
      if (far === 0 || far > counts.within) continue;
      const closing = -(dx * relative[0] + dy * relative[1] + dz * relative[2]) / far;
      if (closing <= counts.closing) continue;
      const speedSquared = relative[0] * relative[0] + relative[1] * relative[1] + relative[2] * relative[2];
      const inward = dx * relative[0] + dy * relative[1] + dz * relative[2];
      const offset = far * far - DEFENSE.out * DEFENSE.out;
      const discriminant = inward * inward - speedSquared * offset;
      if (discriminant < 0) continue;
      const seconds = offset <= 0 ? 0 : offset / (-inward + Math.sqrt(discriminant));
      if (seconds > DEFENSE.horizon || (best && seconds >= best.seconds)) continue;
      const threat: Vec3 = [position[0] + seconds * velocity.x, position[1] + seconds * velocity.y, position[2] + seconds * velocity.z];
      const guarded: Vec3 = [
        view.head.x + seconds * ownVelocity[0],
        view.head.y + seconds * ownVelocity[1],
        view.head.z + seconds * ownVelocity[2],
      ];

      best = { cover: { threat, guarded, seconds: Math.max(DEFENSE.minimum, seconds) }, seconds, closing, foe: foe.id, limb };
    }
  }
  return best;
}
