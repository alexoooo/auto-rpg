/**
 * **What a person's walk and run have**, as ranges a motion's shape is read against (`shape.ts`).
 * Data alone, so the hub reads it without the physics.
 */

/** One reading of a shape: its name, what it reads, and the range a person's is in (`within`, its low and high). */
export interface ShapeReading {
  readonly name: ShapeName;
  readonly says: string;
  readonly within: readonly [number, number];
}

export type ShapeName =
  "flight" | "double support" | "lean" | "landing ahead" | "landing lead" | "stance knee" | "counter-swing" | "step time";

/** A motion's shape: the paces it is read at, m/s, its low and high (a run cell's slow trials walk, and are no run), and its readings. */
export interface MotionShape {
  readonly pace: readonly [number, number];
  readonly readings: readonly ShapeReading[];
}

/** A shape's readings over a body's travel, each its mean, null where it never travelled so. */
export type ShapeValues = Readonly<Record<ShapeName, number | null>>;

/**
 * **A person's walk and run**, by the table's cell: the shares of time in flight and on both feet,
 * the trunk's lean forward, deg, how far ahead of the centre of mass a foot lands, m, and over its
 * speed, s (`landing lead`: a runner's grows with speed, its time near one: the landing foot's centre
 * 0.29 to 0.37 m ahead at 3.9 to 4.8 m/s, Hanley, Bissas and Merlino 2020, and the man's own source
 * runs 0.22 at 2.8, 0.31 at 4.0, 0.35 at 4.7, each some 0.075 s of its speed), the most the
 * stance knee bends, deg, and how the arms swing against the legs (the correlation of the hands'
 * fore-and-aft about their shoulders with the opposite feet's, 1 where they swing opposite them), and the time from one
 * foot's landing to the other's, s: a person walks at some 70 to 130 steps a minute, slow to brisk
 * (100 a minute a moderate walk, Tudor-Locke and colleagues 2018), and runs at some 150 to 200.
 * Walking: no flight,
 * about a fifth of the stride on both feet, the trunk near upright, a heel landing ahead, the knee
 * bending some 15 deg on taking the weight. Running: a time in flight each stride, a lean of 5 to
 * 20 deg (the man's own source leans 14 to 19 deg running 2.8 to 4.4 m/s, read on this lean's own
 * line, the navel to the seventh cervical), the foot landing near under the body, the knee bending
 * to some 40 deg. A walk is read
 * from 0.3 m/s to 2, a run from 2.5, a person's walk turning to a run near 2.
 */
export const SHAPES: Readonly<Record<string, MotionShape>> = {
  walk: { pace: [.3, 2], readings: [
    { name: "flight", says: "the share of its travel with no foot on the ground", within: [0, .02] },
    { name: "double support", says: "the share of its travel on both feet", within: [.08, .4] },
    { name: "lean", says: "the trunk's lean forward, deg", within: [-5, 10] },
    { name: "landing ahead", says: "how far ahead of its centre of mass a sole's middle lands, m", within: [.05, .45] },
    { name: "stance knee", says: "the most the knee bends on a foot's stance, deg", within: [5, 30] },
    {
      name: "counter-swing", says: "how its hands swing about their shoulders against the opposite feet, 1 opposite them",
      within: [.2, 1],
    },
    { name: "step time", says: "the time from one foot's landing to the next, s", within: [.45, .85] },
  ] },
  run: { pace: [2.5, Infinity], readings: [
    { name: "flight", says: "the share of its travel with no foot on the ground", within: [.05, .5] },
    { name: "double support", says: "the share of its travel on both feet", within: [0, .05] },
    { name: "lean", says: "the trunk's lean forward, deg", within: [5, 20] },
    { name: "landing lead", says: "how far ahead of its centre of mass a sole's middle lands over its speed, s", within: [0, .09] },
    { name: "stance knee", says: "the most the knee bends on a foot's stance, deg", within: [20, 45] },
    {
      name: "counter-swing", says: "how its hands swing about their shoulders against the opposite feet, 1 opposite them",
      within: [.3, 1],
    },
    { name: "step time", says: "the time from one foot's landing to the next, s", within: [.3, .4] },
  ] },
};
