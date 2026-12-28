import { SIDES, type Side } from "../../../core/bodies/bilateral.ts";
import type { StrikingFace } from "./carried-face.ts";

/** **Something each hand that strikes has of its own**, by the hand; a hand that does not strike has none. */
export type Hands<T> = Readonly<Partial<Record<Side, T>>>;

/** What `make` makes of each hand's own in `hands`. */
export function eachHand<T, U>(hands: Hands<T>, make: (one: T, hand: Side) => U): Hands<U> {
  const made: Partial<Record<Side, U>> = {};
  for (const hand of SIDES) {
    const one = hands[hand];
    if (one !== undefined) made[hand] = make(one, hand);
  }
  return made;
}

/**
 * **What one hand strikes with**: its settings, as that hand throws them; the face of what it carries that meets the target,
 * none for a fist; and its steer from what it reads, where a network steers it.
 */
export interface StrikingHand<S> {
  readonly settings: S;
  readonly face?: StrikingFace;
  readonly policy?: (inputs: readonly number[]) => number[];
}

/**
 * **`settings` as `hand` throws them.** A strike's settings are stored once, for the right hand, whichever hand they were
 * trained on; the left's are their mirror (`mirrored`).
 */
export const handed = <S>(settings: S, hand: Side, mirrored: (settings: S) => S): S => hand === "right" ? settings : mirrored(settings);

/** Whether every hand that steers has a network to steer it: where one has not, its learner waits on a trainer. */
export const trainedHands = (hands: Hands<StrikingHand<{ readonly steered?: boolean }>>): boolean =>
  SIDES.every((hand) => hands[hand]?.settings.steered !== true || hands[hand].policy !== undefined);
