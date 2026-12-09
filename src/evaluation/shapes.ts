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

export type ShapeName = "flight" | "double support" | "lean" | "landing ahead" | "stance knee" | "counter-swing";

/** A shape's readings over a body's travel, each its mean, null where it never travelled so. */
export type ShapeValues = Readonly<Record<ShapeName, number | null>>;

/**
 * **A person's walk and run**, by the table's cell: the shares of time in flight and on both feet,
 * the trunk's lean forward, deg, how far ahead of the centre of mass a foot lands, m, the most the
 * stance knee bends, deg, and how the arms swing against the legs (the correlation of the hands'
 * fore-and-aft with the opposite feet's, 1 where they swing opposite them). Walking: no flight,
 * about a fifth of the stride on both feet, the trunk near upright, a heel landing ahead, the knee
 * bending some 15 deg on taking the weight. Running: a time in flight each stride, a lean of 5 to
 * 15 deg, the foot landing near under the body, the knee bending to some 40 deg.
 */
export const SHAPES: Readonly<Record<string, readonly ShapeReading[]>> = {
  walk: [
    { name: "flight", says: "the share of its travel with no foot on the ground", within: [0, .02] },
    { name: "double support", says: "the share of its travel on both feet", within: [.08, .4] },
    { name: "lean", says: "the trunk's lean forward, deg", within: [-5, 10] },
    { name: "landing ahead", says: "how far ahead of its centre of mass a foot lands, m", within: [.05, .45] },
    { name: "stance knee", says: "the most the knee bends on a foot's stance, deg", within: [5, 30] },
    { name: "counter-swing", says: "how its hands swing against the opposite feet, 1 opposite them", within: [.2, 1] },
  ],
  run: [
    { name: "flight", says: "the share of its travel with no foot on the ground", within: [.05, .5] },
    { name: "double support", says: "the share of its travel on both feet", within: [0, .05] },
    { name: "lean", says: "the trunk's lean forward, deg", within: [5, 15] },
    { name: "landing ahead", says: "how far ahead of its centre of mass a foot lands, m", within: [0, .3] },
    { name: "stance knee", says: "the most the knee bends on a foot's stance, deg", within: [20, 45] },
    { name: "counter-swing", says: "how its hands swing against the opposite feet, 1 opposite them", within: [.3, 1] },
  ],
};
