import type { BodyView } from "../../control/body.ts";

/**
 * **How an arm goes to the angles it is posed at**: `straight`, each of its freedoms by itself; or `round` its own body, where the
 * straight way would take what it holds through it (`WayRound`).
 */
export type ArmsWay = "straight" | "round";

/** Where an arm is going, and round by where. */
export interface RoundState {
  /** Its freedoms' angles where it is going, rad, in their order; null while nothing poses it. */
  to: number[] | null;
  /** Its freedoms' angles it goes round by; null while its way is straight. */
  by: number[] | null;
  /** Until when it keeps to its way round, s. */
  until: number;
  /** How near where it is going it has come, rad, its furthest freedom's; and when it last came nearer, s. */
  nearest: number;
  since: number;
}

/** **An arm's way to where it is posed that takes what it holds round its own body.** */
export interface WayRound {
  readonly hand: string;
  readonly state: RoundState;
  /** The channels of its freedoms, and of those that carry the hand: all but the wrist's, which only turns it. */
  readonly channels: readonly string[];
  readonly carrying: readonly string[];
  /**
   * Lead the arm, posed by `posture`: its angles there written over by those it goes to first, where the straight way is barred. Whether
   * it is.
   */
  lead(view: BodyView, posture: Record<string, number>): boolean;
  /** Something moves the arm otherwise: its way is forgotten. */
  leave(): void;
}
