import type { BodyView } from "../../../control/body.ts";
import type { Side } from "../../../core/bodies/bilateral.ts";
import type { ContactTarget } from "../../../core/bodies/contact-identity.ts";
import type { Vec3 } from "../../../core/quantity.ts";
import type { ActionAround, ActionClaim, ActionEnding, ActionRequest, Readiness, Resource } from "../../framework/action.ts";
import { enter, type Asked, type Movement, type Stroke } from "./strike-executor.ts";

/**
 * The longest a hand's strike prepares, s. A drive or a swing that has not begun its stroke this
 * long after it was admitted gives up, and ends stalled.
 */
const PREPARE_LIMIT = 6;

/**
 * The most one component of a target's velocity counts, m/s. A foe's lunge is under it. An aim
 * that jumps from one opening to another is cut to it.
 */
const AIM_SPEED = 4;

/** What every hand's stroke keeps: its hand, how long it has stood ready, and its hand's touch. */
export interface HandMotion {
  readonly hand: Side;
  /** How long it has been ready to begin its blow without a break, s. */
  quiet: number;
  /** When its hand first touched what counts as its touch, the bout's s; null before. */
  touched: number | null;
  /** Whether its hand touched last step. */
  touching: boolean;
}

/** What a stroke of `hand` starts from (`HandMotion`). */
export const handMotion = (hand: Side): HandMotion => ({ hand, quiet: 0, touched: null, touching: false });

/** How long ago `live`'s hand first touched, s; null before. */
export const sinceTouch = (view: BodyView, live: Stroke<HandMotion>): number | null =>
  live.motion.touched === null ? null : view.time - live.motion.touched;

/** Whether the hand `live` strikes with is touching something. */
export const handTouches = (view: BodyView, live: Stroke<HandMotion>): boolean =>
  (view.effectors[live.request.effector]?.feedback?.impulse ?? 0) > 0;

/** **A hand's own blow** (`handStroke`): what sets a swing apart from a drive. */
export interface HandBlow<M extends HandMotion> extends Pick<Movement<M>, "label" | "state" | "read" | "target" | "end"> {
  /** How long `hand` stands ready before its blow, s, and how long it takes to come back, s. */
  settle(hand: Side): number;
  recover(hand: Side): number;
  /** What it holds as each hand strikes. */
  readonly holds: Readonly<Record<Side, readonly Resource[]>>;
  /** Whether `hand` has what it strikes with. */
  strikesWith(hand: Side): boolean;
  readiness(view: BodyView, hand: Side, asked: Asked, around: ActionAround): Readiness;
  begin(view: BodyView, hand: Side, request: ActionRequest, around: ActionAround): { readonly motion: M; readonly aim: Vec3 };
  /** Follows its target to `at`, before the step's phase is read. */
  follow(view: BodyView, live: Stroke<M>, at: Vec3): void;
  /** Whether it is ready to begin its blow as it prepares, and which part of its preparation it is in (`Stroke.stage`). */
  prepares(view: BodyView, live: Stroke<M>, around: ActionAround): boolean;
  /** Why it is let go as its blow would begin, or null: it has nothing to strike; none, it never is. */
  drops?(view: BodyView, live: Stroke<M>): ActionEnding | null;
  /** Its blow begins. */
  strike(view: BodyView, live: Stroke<M>): void;
  /** Whether a touch on `met` is its touch. */
  touches(met: ContactTarget | undefined): boolean;
  /** How its blow has ended, its hand's first touch `touched` s ago (null before); null while it goes on. */
  over(live: Stroke<M>, touched: number | null): ActionEnding | null;
  /** Its blow is done or given up, and its hand comes back. */
  returns?(): void;
  command(view: BodyView, live: Stroke<M>, around: ActionAround): ActionClaim;
}

/**
 * **A hand's stroke as a movement** (`Movement`): it prepares until it has been ready for `settle`
 * s, or gives up after `PREPARE_LIMIT`; strikes until its blow is over, noting the first touch;
 * and comes back for `recover` s. The hand is free again as soon as nobody asks for it.
 */
export function handStroke<M extends HandMotion>(blow: HandBlow<M>): Movement<M> {
  const { label } = blow;
  const comeBack = (live: Stroke<M>, ending: ActionEnding): void => {
    live.ending = ending;
    enter(live, "release", "return");
    blow.returns?.();
  };
  const sideOf = (effector: string): Side => strikingHand(effector, label);
  return {
    label,
    effectors: ["hand.left", "hand.right"],
    yields: true,
    ...(blow.state ? { state: blow.state } : {}),
    holds: (effector) => blow.holds[sideOf(effector)],
    readiness(view, asked, around) {
      const hand = sideOf(asked.effector);
      return blow.strikesWith(hand) ? blow.readiness(view, hand, asked, around)
        : { kind: "blocked", reason: "the hand holds nothing it strikes with" };
    },
    begin: (view, request, around) => blow.begin(view, sideOf(request.effector), request, around),
    ...(blow.read ? { read: blow.read } : {}),
    target: blow.target,
    giveUp: comeBack,
    advance(view, live, at, around, dt) {
      const { motion } = live;
      if (at) blow.follow(view, live, at);
      switch (live.phase) {
        case "prepare": {
          const ready = blow.prepares(view, live, around);
          motion.quiet = ready ? motion.quiet + dt : 0;
          if (live.time >= PREPARE_LIMIT) comeBack(live, { kind: "stalled", reason: "settling deadline" });
          else if (ready && motion.quiet >= blow.settle(motion.hand)) {
            const dropped = blow.drops?.(view, live);
            if (dropped) {
              comeBack(live, dropped);
              return null;
            }
            enter(live, "commit", "swing");
            motion.touched = null;
            motion.touching = handTouches(view, live);
            blow.strike(view, live);
          }
          return null;
        }
        case "commit": {
          const touching = handTouches(view, live) && blow.touches(view.effectors[live.request.effector]?.feedback?.contact?.target);
          if (touching && !motion.touching) motion.touched ??= view.time;
          motion.touching = touching;
          const ending = blow.over(live, sinceTouch(view, live));
          if (ending) comeBack(live, ending);
          return null;
        }
        case "release": return live.time >= blow.recover(live.motion.hand) ? live.ending : null;
        default: {
          const never: never = live.phase;
          throw new Error(`unknown phase ${never}`);
        }
      }
    },
    command: blow.command,
    ...(blow.end ? { end: blow.end } : {}),
  };
}

/**
 * The hand that `effector` names (`hand.left`, `hand.right`). A hand's strike is bound to no other
 * effector, so another name is a defect, and the error names the strike by `label`.
 */
function strikingHand(effector: string, label: string): Side {
  if (effector === "hand.left") return "left";
  if (effector === "hand.right") return "right";
  throw new Error(`${label} has no effector ${effector}`);
}

/**
 * Moves an aim to `at`, world. `sensed` becomes `at`. `aimed` becomes how fast the aim moved over
 * the `dt` s since it was last set, m/s, each axis within `AIM_SPEED`, and rest where no time passed.
 */
export function moveAim(sensed: [number, number, number], aimed: [number, number, number], at: readonly number[], dt: number): void {
  for (let i = 0; i < 3; i++) {
    aimed[i] = dt > 0 ? Math.max(-AIM_SPEED, Math.min(AIM_SPEED, (at[i]! - sensed[i]!) / dt)) : 0;
    sensed[i] = at[i]!;
  }
}
