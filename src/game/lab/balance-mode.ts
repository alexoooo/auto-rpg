import type { StepPhase } from "../../control/balance/goal.ts";
import { isRefused, type Refused } from "../../core/refusal.ts";
import { Quaternion, Vector3 } from "../../core/math/vector.ts";
import type { CommandedBody } from "../../minds/seat/hosted-body.ts";
import type { BuiltSegment } from "../../core/bodies/build/build-body.ts";
import { NO_COVER, type Intent } from "../../skills/framework/intent.ts";
import type { Script } from "../../minds/decider.ts";
import { BALANCE_LOWER } from "../../skills/locomotion/shared/locomotion.ts";
import type { Actor } from "./actor.ts";
import type { World } from "../../core/world/world.ts";
import { cos, hypot, sin } from "../../core/math/real.ts";

/**
 * **The lab's balance mode**: a human on its own feet under the core balance
 * (`src/control/balance/balance.ts`), commanded live from the page. The page's keys are its script
 * (`balanceScript`): what a person gives it is an intent, as any mind's -- a walk (a velocity across
 * the ground, in the body's own frame), a turn and a height, the hands guarding -- which the skills
 * carry out (`src/skills/framework/skills.ts`). The balance does the rest: its steps, and the steps that
 * catch a push.
 *
 * **It turns only while it walks**, at `LAB_TURN_RATE`, as the locomotion skill turns any body:
 * each step of a walk lands its foot facing the heading, so the feet come round with the pelvis.
 * Standing, the heading holds: the balance has no step that turns it on the spot, and a pelvis
 * turned a quarter over planted feet falls.
 *
 * A shove is the page's instrument, not a command: an impulse at the middle trunk's centre of
 * mass, level, as the shove sweep gives it (`BALANCE_RECOVERY`), applied before the next solver step.
 *
 * This module has no page-only imports, so the Node stand can run it.
 */

/** What the page asks of the balance; the page writes it, the balance reads it every control step. */
interface BalanceOrders {
  /** The walk's velocity, m/s: along the heading, and to its right. Zero stands. */
  forward: number;
  right: number;
  /** Turning while walking: -1 to the left, 1 to the right, 0 not. */
  turn: -1 | 0 | 1;
  /** How far under its reference height the centre of mass is held, m. */
  lower: number;
}

/** What the page shows of the balance, as the last control step left it. */
export interface BalanceFrame {
  readonly time: number;
  /** The pelvis's heading, rad about up; 0 faces +z as the reference pose does, and it grows to the right. */
  readonly heading: number;
  readonly phase: StepPhase;
  /** Steps taken to walk, and to catch a push, since the balance started. */
  readonly strides: number;
  readonly recoveries: number;
  /** The centre of mass's speed across the ground, m/s. */
  readonly speed: number;
  /** The centre of mass's height over the soles, m, and the goal's. */
  readonly height: number;
  readonly goal: number;
  /** The centre of mass's distance from the place the balance holds it toward, m (across the ground). */
  readonly off: number;
  /** Whether it is down (`BodyView.down`): its centre 25 cm under the goal's height. */
  readonly fallen: boolean;
}

interface BalanceSession {
  readonly state: { readonly actor: Actor["state"]; readonly orders: BalanceOrders; readonly shoving: { shove: Vector3 | null } };
  readonly body: CommandedBody;
  readonly orders: BalanceOrders;
  /** Shove the middle trunk by `impulse` N s, level, `degrees` about up from the heading (90 to its right). */
  shove(impulse: number, degrees: number): void;
  frame(): BalanceFrame;
  /** Where the capture point is over the ground (x, z), world: the centre plus its velocity over omega. */
  capturePointToRef(out: Vector3): Vector3;
  dispose(): void;
}

/** The orders a session starts with: standing, not turning, the lab's height (`BALANCE_LOWER`). */
const restOrders = (): BalanceOrders => ({ forward: 0, right: 0, turn: 0, lower: BALANCE_LOWER });

/**
 * How fast the Balance scenario's Q and E turn the heading while walking, rad/s, and with
 * `TURN_PACE` the radius of the shuttle's half-turns (`track.ts`): a lab setting, not the
 * balance's. It is inside every body's envelope at `TURN_PACE` (`turnAt`, `Body.envelope`);
 * walking faster, Q and E turn no faster than the body holds at that walk.
 */
export const LAB_TURN_RATE = 1;

/**
 * **The page's keys as a script**: `orders`, as the page last wrote them, made an intent each
 * control step. Walking, it asks to face `LAB_TURN_RATE` a second further round than the body's
 * heading, the way the keys turn; the locomotion skill turns no faster than the body's envelope at
 * its walk.
 */
function balanceScript(orders: BalanceOrders): Script {
  return {
    state: { orders },
    decide({ report }, dt): Intent {
      const walking = orders.forward !== 0 || orders.right !== 0;
      return {
        move: walking ? [orders.forward, orders.right] : null,
        face: report.legs.heading + orders.turn * LAB_TURN_RATE * dt,
        guard: NO_COVER,
        actions: [],
        lower: orders.lower,
      };
    },
  };
}

/**
 * Stand `actor`'s body, a human in its reference pose on the ground, facing +z, on its feet,
 * driven by the page's orders. `pushed` is told of each shove as it is applied: the segment
 * pushed, the impulse, N s, and where, world.
 */
export function startBalance(
  actor: Actor,
  pushed?: (segment: BuiltSegment, impulse: Vector3, at: Vector3) => void,
): BalanceSession | Refused {
  const { body, world } = actor;
  const orders = restOrders();
  const driven = actor.drive(balanceScript(orders));
  if (isRefused(driven)) return driven;
  const { report } = driven.skills;
  const shoving = shoveBody(body, world, () => report.legs.heading, pushed);
  if (isRefused(shoving)) return shoving;

  const frame = (): BalanceFrame => {
    const s = body.commanded.view.balance;
    const height = s.centre.y - s.support.y;
    return {
      time: body.commanded.view.time,
      heading: report.legs.heading,
      phase: s.phase,
      strides: s.strides,
      recoveries: s.recoveries,
      speed: hypot(s.velocity.x, s.velocity.z),
      height,
      goal: report.legs.reference === null ? height : report.legs.reference - orders.lower,
      off: hypot(s.centre.x - s.place.x, s.centre.z - s.place.z),
      fallen: body.commanded.view.down,
    };
  };

  const push = shoving.shove;
  return {
    state: { actor: actor.state, orders, shoving: shoving.state }, body, orders, frame,
    shove: push,
    capturePointToRef(out) {
      const g = -world.physics.gravity[1];
      const s = body.commanded.view.balance;
      const w = Math.sqrt(g / Math.max(s.centre.y - s.support.y, 0.1));
      return out.set(s.centre.x + s.velocity.x / w, 0, s.centre.z + s.velocity.z / w);
    },
    dispose() {
      shoving.dispose();
      actor.dispose();
    },
  };
}

/** Queue a level impulse on the middle trunk before physics, relative to the supplied heading. */
export function shoveBody(body: Pick<CommandedBody, "built">, world: World, heading: () => number,
  pushed?: (segment: BuiltSegment, impulse: Vector3, at: Vector3) => void) {
  const built = body.built;
  const trunk = built.segments.get("middleTrunk");
  if (!trunk) return { refused: `${built.spec.model} has no middle trunk to shove` };
  const state = { shove: null as Vector3 | null };
  const turn = new Quaternion();
  const at = new Vector3();
  // After the body's control, before the solver: the page's hand on the world, not the body's.
  const shoving = world.beforeStep(() => {
    if (!state.shove) return;
    trunk.pose.rotation.multiplyToRef(Quaternion.Inverse(trunk.rest), turn);
    const com = trunk.rigid.centre;
    const o = trunk.frame.origin;
    at.set(com[0] - o[0], com[1] - o[1], com[2] - o[2]).applyRotationQuaternionToRef(turn, at).addInPlace(trunk.pose.position);
    trunk.body.applyImpulse(state.shove, at);
    pushed?.(trunk, state.shove, at);
    state.shove = null;
  });

  const push = (impulse: number, degrees: number): void => {
    const a = heading() + degrees * Math.PI / 180;
    state.shove = new Vector3(impulse * sin(a), 0, impulse * cos(a));
  };
  return { state, shove: push, dispose: () => shoving.dispose() };
}
