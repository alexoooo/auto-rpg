/**
 * **A motion's shape**: what a person's walk or run has, read from a body as it travels, whatever its
 * drill asks of it, against the range a person's falls in (`SHAPES`, `shapes.ts`). A look reads it (`research/look.mjs`),
 * and a skill whose shape is outside a person's is mended by hand before it is searched or a learned
 * actor is trained on it (the skill recipe's step 3): a motion broken at its root reads so in numbers
 * after each change, where a count of trials passed does not.
 */
import type { ReadBody } from "../core/bodies/read-body.ts";
import { Vector3 } from "../core/math/vector.ts";
import { headingOf, massCentreToRef, massOf } from "../core/bodies/read-motion.ts";
import { jointAngles } from "../core/bodies/build/joint-state.ts";
import { uprightness } from "../control/ground.ts";
import { footStatesOf, groundContact, soleMiddleToRef } from "../control/support.ts";
import { atan2, cos, hypot, sin } from "../core/math/real.ts";
import { SHAPES, type ShapeName, type ShapeReading, type ShapeValues } from "./shapes.ts";

export { SHAPES, type ShapeName, type ShapeValues } from "./shapes.ts";

/**
 * Seconds a body has been told one travel before its shape is read: a person's walk or run is its
 * steady travel. Its start, its stop and a step to a place are footwork, read by no walk's shape:
 * a fighter's stance walk takes short quick steps in its guard and strides once it goes steadily:
 * it is read so, by its pace.
 */
const AFTER = 1;
/**
 * The least cosine between the way a body travels and the way its trunk faces for its shape to be
 * read, within 45 deg: a person's walk and run, every range here, are measured going ahead. A step
 * to the side or back is footwork, quicker by rule (the stance walk's side and back steps keep its
 * gait's time), and a walk going so read as a shuffle.
 */
const AHEAD = Math.SQRT1_2;
/**
 * Seconds its travel is averaged over, about a stride: its pace and the way it goes. A walk's
 * centre sways from foot to foot, its velocity's way wobbling some 20 deg at 0.5 m/s; read along
 * that, the hands' and feet's spacing across the body read as a swing, against each other
 * (strides' counter-swing read -0.84 where along its mean way it was 0.57).
 */
const TRAVEL = 1;
/**
 * Seconds a foot is off the ground before its next touch is a landing, and its stance has ended: a
 * swing. A foot that slaps flat bounces, touching again 0.01 to 0.07 s after it landed and a little
 * further back each time, and each touch read as a landing read the upright walk's steps landing
 * 0.14 to 0.18 m ahead where its swung steps landed 0.26 to 0.29.
 */
const SWING = .1;
/**
 * The segments a trunk's lean is read between, and a body's hands and shoulders (its upper arms'
 * landmark), by side. A hand's swing is read about its shoulder, so a trunk that yaws over the steps
 * carrying arms that hang still is no swing: read about the trunk, the upright walk's arms held still
 * read 0.33 to 0.65.
 */
const TRUNK = ["lowerTrunk", "upperTrunk"] as const;
const HAND = (side: string) => `hand.${side}`;
const SHOULDER = (side: string) => `upperArm.${side}`;
const KNEE = (side: string) => `knee.${side}`;

/** What `shapeReader` makes: a reader told each step, the world's seconds and the travel the body is told, and summed up. */
interface ShapeReader {
  step(time: number, told: string | null): void;
  values(): ShapeValues;
}

/**
 * **A shape reader** of `body` travelling at `pace` (m/s, its low and high: a motion's, `SHAPES`),
 * its travel averaged over a stride (`TRAVEL`), read after each step (`step`, the world's seconds,
 * and the travel the body is told, its kind, pace and gait, none where it is told none: a shape is
 * a walk's or a run's as asked and held `AFTER` s, going ahead (`AHEAD`), never a shove's catch
 * steps, a start or a stop) and summed up (`values`). Null where the body has no trunk, hands and
 * knees by those names: a shape it does not read.
 */
export function shapeReader(body: ReadBody, hz: number, pace: readonly [number, number]): ShapeReader | null {
  const feet = footStatesOf(body);
  const trunk = TRUNK.map((name) => body.segments.get(name));
  const sides = ["left", "right"] as const;
  const hands = sides.map((side) => body.segments.get(HAND(side)));
  const shoulders = sides.map((side) => body.segments.get(SHOULDER(side)));
  const knees = sides.map((side) => body.joints.get(KNEE(side)));
  const missing = trunk.some((s) => !s) || hands.some((s) => !s) || shoulders.some((s) => !s) || knees.some((j) => !j);
  if (feet.length !== 2 || missing) return null;
  const parts = [...body.segments.values()];
  const mass = massOf(parts);
  const upright = uprightness(body);
  const centre = new Vector3();
  const velocity = new Vector3();
  const work = new Vector3();
  const travel = { x: 0, z: 0 };
  const sole = new Vector3();
  const angles: number[] = [];
  const touching = (side: "left" | "right") => feet.find((f) => f.side === side)!.contactParts.some((part) =>
    part.chain.every((joint) => joint.attached())
    && body.physics.contactsOf(part.segment.body).some((contact) => groundContact(contact, .5)));
  const off = { left: 0, right: 0 };
  const kneeMost = { left: 0, right: 0 };
  let time = 0;
  let flight = 0;
  let both = 0;
  let lean = 0;
  let landed = 0;
  let lead = 0;
  let landings = 0;
  let knee = 0;
  let stances = 0;
  let stepped = 0;
  let steps = 0;
  let lastLanding = -Infinity;
  let readSince = Infinity;
  let was: string | null = null;
  let toldAt = 0;
  // The correlation's sums: the hands' fore-and-aft difference about their shoulders against the feet's, opposite.
  let n = 0;
  let sa = 0;
  let sb = 0;
  let saa = 0;
  let sbb = 0;
  let sab = 0;
  const along = (v: Vector3, dx: number, dz: number) => v.x * dx + v.z * dz;
  return {
    step(now, told) {
      if (told !== was) {
        was = told;
        toldAt = now;
      }
      massCentreToRef(parts, mass, centre, work, velocity);
      const share = Math.min(1, 1 / (hz * TRAVEL));
      travel.x += (velocity.x - travel.x) * share;
      travel.z += (velocity.z - travel.z) * share;
      const speed = hypot(travel.x, travel.z);
      const on = { left: touching("left"), right: touching("right") };
      const facing = headingOf(trunk[0]!);
      const ahead = sin(facing) * travel.x + cos(facing) * travel.z >= AHEAD * speed;
      const reading = told !== null && now - toldAt >= AFTER && speed >= pace[0] && speed <= pace[1] && ahead && !upright.fallen();
      if (!reading) readSince = Infinity;
      else readSince = Math.min(readSince, now);
      if (reading) {
        const dx = travel.x / speed;
        const dz = travel.z / speed;
        time += 1 / hz;
        if (!on.left && !on.right) flight += 1 / hz;
        if (on.left && on.right) both += 1 / hz;
        const [low, high] = [trunk[0]!.pose.position, trunk[1]!.pose.position];
        const up = high.y - low.y;
        const ahead = along(high, dx, dz) - along(low, dx, dz);
        lean += atan2(ahead, up) * 180 / Math.PI / hz;
        for (const [k, side] of sides.entries()) {
          // Where the sole lands, its middle: the foot segment's own origin stands some 0.14 m
          // behind it, about the ankle, which read a step landing half a step ahead as landing
          // under the body.
          if (on[side] && off[side] >= SWING) {
            soleMiddleToRef(feet.find((f) => f.side === side)!, sole);
            const ahead = along(sole, dx, dz) - along(centre, dx, dz);
            landed += ahead;
            lead += ahead / speed;
            landings++;
            // A step's time, from the last landing where both were read in one travel: one before a
            // pause, a stop or a gap out of its paces is no step's start.
            if (lastLanding >= readSince) {
              stepped += now - lastLanding;
              steps++;
            }
            lastLanding = now;
          }
          if (on[side]) kneeMost[side] = Math.max(kneeMost[side], jointAngles(knees[k]!, angles)[0]! * 180 / Math.PI);
          else if (off[side] + 1 / hz >= SWING && kneeMost[side] > 0) {
            knee += kneeMost[side];
            stances++;
            kneeMost[side] = 0;
          }
        }
        const footAt = (side: "left" | "right") => along(feet.find((f) => f.side === side)!.segment.pose.position, dx, dz);
        const swung = (k: number) => along(hands[k]!.pose.position, dx, dz) - along(shoulders[k]!.pose.position, dx, dz);
        const a = swung(0) - swung(1);
        const b = footAt("right") - footAt("left");
        n++;
        sa += a;
        sb += b;
        saa += a * a;
        sbb += b * b;
        sab += a * b;
      }
      for (const side of sides) off[side] = on[side] ? 0 : off[side] + 1 / hz;
    },
    values() {
      const spread = (n * saa - sa * sa) * (n * sbb - sb * sb);
      return {
        flight: time > 0 ? flight / time : null,
        "double support": time > 0 ? both / time : null,
        lean: time > 0 ? lean / time : null,
        "landing ahead": landings > 0 ? landed / landings : null,
        "landing lead": landings > 0 ? lead / landings : null,
        "step time": steps > 0 ? stepped / steps : null,
        "stance knee": stances > 0 ? knee / stances : null,
        "counter-swing": n > 2 && spread > 0 ? (n * sab - sa * sb) / Math.sqrt(spread) : null,
      };
    },
  };
}

/** `values` of many trials as one: each reading's mean over those that read it, weighted alike. */
export function meanShape(values: readonly ShapeValues[]): ShapeValues {
  const names = Object.keys(values[0] ?? {}) as ShapeName[];
  return Object.fromEntries(names.map((name) => {
    const read = values.map((one) => one[name]).filter((v): v is number => v !== null);
    return [name, read.length ? read.reduce((s, v) => s + v, 0) / read.length : null];
  })) as ShapeValues;
}

/** One of a cell's shape readings with its value and whether a person's range holds it (`shapeAgainst`). */
interface ShapeMet extends ShapeReading {
  readonly value: number | null;
  readonly met: boolean;
}

/** Each of `cell`'s readings with its value and whether a person's range holds it; none where the cell has no shape. */
export function shapeAgainst(cell: string, values: ShapeValues): ShapeMet[] {
  return (SHAPES[cell]?.readings ?? []).map(({ name, says, within }) => {
    const value = values[name] === null || values[name] === undefined ? null : +values[name]!.toFixed(3);
    return { name, says, value, within, met: value !== null && value >= within[0] && value <= within[1] };
  });
}
