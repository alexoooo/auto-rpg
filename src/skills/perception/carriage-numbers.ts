import { feetOf } from "../../control/support.ts";
import type { BodyView } from "../../control/body.ts";
import { otherSide } from "../../core/bodies/bilateral.ts";
import { frontOf } from "../../core/bodies/front.ts";
import type { BodySpec } from "../../core/bodies/spec/body.ts";
import type { BodySense } from "../../core/bodies/senses.ts";
import type { CarriageNumbers, Carriages } from "../framework/profile/profile.ts";

/** A point in the world, m. */
type Point = { readonly x: number; readonly y: number; readonly z: number };

/** Each number to the millimetre: what a profile's trial records. */
const mm = (value: number): number => Math.round(value * 1000) / 1000;

/**
 * **How a body of `spec` stands toward a point** (`CarriageNumbers`): its front and back feet's (`frontOf`)
 * segment origins (`foot`, by segment name, `feetOf`) against the line over the ground from its
 * centre of mass (`centre`) to `toward`: the front foot's lead along it over the back one's (the
 * stagger), their spread across it (the width), and the centre's height over their mean. Null where
 * it has not two feet, a foot is not read, or it stands on the point.
 */
export function carriageNumbers(
  spec: BodySpec,
  centre: Point,
  foot: (segment: string) => Point | undefined,
  toward: { readonly x: number; readonly z: number },
): CarriageNumbers | null {
  const feet = feetOf(spec);
  const ahead = frontOf(spec);
  const frontEnd = feet.find((one) => one.side === ahead);
  const backEnd = feet.find((one) => one.side === otherSide(ahead));
  if (!frontEnd || !backEnd) return null;
  const front = foot(frontEnd.end.segment);
  const back = foot(backEnd.end.segment);
  if (!front || !back) return null;
  const dx = toward.x - centre.x;
  const dz = toward.z - centre.z;
  const length = Math.sqrt(dx * dx + dz * dz);
  if (!(length > 0)) return null;
  const ux = dx / length;
  const uz = dz / length;
  const sx = front.x - back.x;
  const sz = front.z - back.z;
  return { stagger: mm(sx * ux + sz * uz), width: mm(Math.abs(sx * uz - sz * ux)), height: mm(centre.y - (front.y + back.y) / 2) };
}

/**
 * **How a body stands, read from its own view** (`carriageNumbers`): its segments' poses and its
 * balance's centre of mass; null where the view shows no segments.
 */
export const ownCarriage = (
  spec: BodySpec,
  view: Pick<BodyView, "segments" | "legs">,
  toward: { readonly x: number; readonly z: number },
): CarriageNumbers | null =>
  carriageNumbers(spec, view.legs.centre, (segment) => view.segments?.[segment]?.position, toward);

/**
 * **How a body of `spec` and `other` stand toward each other** (`Carriages`): its own from its view
 * (`ownCarriage`), the other's as sensed (`sensedCarriage`), each absent where not read.
 */
export function carriagesOf(spec: BodySpec, view: Pick<BodyView, "segments" | "legs">, other: BodySense): Carriages {
  const own = ownCarriage(spec, view, other.centre);
  const target = sensedCarriage(other, view.legs.centre);
  return own && target ? { own, target } : own ? { own } : target ? { target } : {};
}

/** **`carriages` from the other body's side**: its `own` the other's, its `target` this one's. */
export const turned = (carriages: Carriages): Carriages => {
  if (carriages.own && carriages.target) return { own: carriages.target, target: carriages.own };
  if (carriages.own) return { target: carriages.own };
  if (carriages.target) return { own: carriages.target };
  return {};
};

/** **How another body stands, as sensed** (`carriageNumbers`): its sensed segments' poses and centre of mass. */
export const sensedCarriage = (other: BodySense, toward: { readonly x: number; readonly z: number }): CarriageNumbers | null =>
  carriageNumbers(other.spec, other.centre, (segment) => other.segments.get(segment)?.position, toward);
