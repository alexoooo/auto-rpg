import type { BodyView } from "../../../control/body.ts";
import type { Vec3 } from "../../../core/quantity.ts";
import type {
  ActionAround, ActionClaim, ActionEnding, ActionRequest, Executor, LifecycleUpdate, Phase, Readiness, Resource,
} from "../../framework/action.ts";

/** **A strike under way**: what the shared executor keeps of it, with what its own movement keeps (`motion`). */
export interface Stroke<M> {
  readonly request: ActionRequest;
  phase: Phase;
  /** What its movement calls the part it is in. */
  stage: string;
  /** How long it has been in its phase or its stage, s, as its movement starts the count again (`enter`). */
  time: number;
  /** The last control step's length, s. */
  step: number;
  /** How far below its support's height it was asked to stand as it began, m. */
  readonly lower: number;
  /** Where it says it aims, world; null before it does. */
  aim: Vec3 | null;
  /** Whether its request is gone: whoever asked for it asks no more. */
  withdrawn: boolean;
  /** How it ends once its body has come back. */
  ending: ActionEnding;
  readonly motion: M;
}

/** What is asked of a strike before it begins: the action, the limb it strikes with, and its target. */
export type Asked = Omit<ActionRequest, "id">;

/**
 * **A strike's own movement** (`strikeExecutor`): what sets one strike apart from another. The
 * executor calls it with the body standing, and with a stroke only between its `begin` and its end.
 */
export interface Movement<M> {
  /** What the strike is called in its errors. */
  readonly label: string;
  /** The limbs it strikes with. */
  readonly effectors: readonly string[];
  /**
   * Whether it can be let go at once: as it recovers, or by whoever takes what it holds. A hand
   * can. A foot still in the air, or a jaw still closed on what it bit, cannot.
   */
  readonly yields: boolean;
  /** What it keeps beyond one stroke (`src/core/state.ts`); none where absent. */
  readonly state?: object;
  /** What it holds as `effector` strikes. */
  holds(effector: string): readonly Resource[];
  /** Whether it can begin from where the body stands, or where the body would stand for it. */
  readiness(view: BodyView, asked: Asked, around: ActionAround): Readiness;
  /**
   * What it keeps of the stroke that `request` begins, where that aims, and the stage it begins in
   * (`admitting` where it names none). A target it cannot aim at is a defect: it was ready.
   */
  begin(view: BodyView, request: ActionRequest, around: ActionAround): {
    readonly motion: M; readonly aim: Vec3 | null; readonly stage?: string;
  };
  /** Read every step, a stroke under way or not; none where absent. */
  read?(view: BodyView, around: ActionAround, dt: number): void;
  /** Where its target is this step, `request` the newest asked of it; null where it has no aim at it. */
  target(view: BodyView, live: Stroke<M>, request: ActionRequest): Vec3 | null;
  /** Its preparation is given up, to end as `ending`: it goes into its recovery. */
  giveUp(live: Stroke<M>, ending: ActionEnding): void;
  /** One step of it, its target `at`, moving it on through its phases (`enter`): how it ended, or null while it goes on. */
  advance(view: BodyView, live: Stroke<M>, at: Vec3 | null, around: ActionAround, dt: number): ActionEnding | null;
  /** What it asks of the body this step. */
  command(view: BodyView, live: Stroke<M>, around: ActionAround): ActionClaim;
  /** The stroke is over, however it ended; nothing where absent. */
  end?(): void;
}

/** `live` goes into `phase` and `stage`, its time counted from now. */
export function enter(live: Stroke<unknown>, phase: Phase, stage: string): void {
  live.phase = phase;
  live.stage = stage;
  live.time = 0;
}

/**
 * **A strike's executor**: what every strike does alike, around the `movement` that is its own.
 *
 * - It carries out one stroke at a time, of the `actions` it is bound to, and refuses another
 *   action, a limb it does not strike with, and a body that is down.
 * - A stroke whose request is gone, or whose target can no longer be aimed at, is given up while it
 *   prepares. Once it has begun its blow it is thrown to the end.
 * - A body that goes down ends it at once, interrupted.
 * - As it recovers, a stroke no longer asked for is let go at once where its movement can be
 *   (`Movement.yields`): what it held goes back to the defaults.
 * - It says each step which phase and stage it is in, what it holds, and where it aims.
 *
 * What a save holds of it is `state`: the stroke under way, and what the movement keeps beyond one.
 */
export function strikeExecutor<M>(movement: Movement<M>, actions: readonly string[]): Executor {
  const { label } = movement;
  const state: { live: Stroke<M> | null; readonly movement?: object } =
    { live: null, ...(movement.state ? { movement: movement.state } : {}) };
  const end = (): void => {
    state.live = null;
    movement.end?.();
  };
  const ended = (live: Stroke<M>, ending: ActionEnding): readonly LifecycleUpdate[] => {
    end();
    return [{ id: live.request.id, ending }];
  };
  return {
    state,
    needs: (_action, effector) => movement.holds(effector),
    readiness(view, action, effector, target, around) {
      if (!actions.includes(action)) return { kind: "blocked", reason: "unknown action" };
      if (!movement.effectors.includes(effector)) return { kind: "blocked", reason: "unsupported effector" };
      if (view.down) return { kind: "blocked", reason: "body is down" };
      return movement.readiness(view, { action, effector, target }, around);
    },
    resume: end,
    ...(movement.yields ? { interrupt(_view: BodyView, id: number) { if (state.live?.request.id === id) end(); } } : {}),
    start(view, request, around) {
      if (state.live) throw new Error(`${label} already owns an instance`);
      const { motion, aim, stage = "admitting" } = movement.begin(view, request, around);
      state.live = { request: { ...request }, phase: "prepare", stage, time: 0, step: 0, lower: around.lower, aim,
        withdrawn: false, ending: { kind: "completed" }, motion };
    },
    update(view, continued, around, dt) {
      movement.read?.(view, around, dt);
      const live = state.live;
      if (!live) return [];
      if (view.down) return ended(live, { kind: "interrupted", reason: "body is down" });
      const request = continued.find((one) => one.id === live.request.id);
      if (!request) live.withdrawn = true;
      if (live.phase === "release" && live.withdrawn && movement.yields) return ended(live, live.ending);
      const at = movement.target(view, live, request ?? live.request);
      if (live.phase === "prepare" && (live.withdrawn || !at)) {
        movement.giveUp(live, at ? { kind: "cancelled" } : { kind: "lost", reason: "target is no longer sensed" });
      }
      live.time += dt;
      live.step = dt;
      const ending = movement.advance(view, live, at, around, dt);
      if (ending) return ended(live, ending);
      return [{ id: live.request.id, phase: live.phase, stage: live.stage, holds: movement.holds(live.request.effector),
        ...(live.aim ? { aim: live.aim } : {}) }];
    },
    command(view, id, around) {
      const live = state.live;
      if (!live || live.request.id !== id) throw new Error(`${label} has no instance ${id}`);
      return movement.command(view, live, around);
    },
  };
}
