import type { BodyView } from "../../../control/body.ts";
import type { BearingEnd } from "../../../core/bodies/spec/body.ts";
import { SUPPORT_REFERENCE } from "../../../control/support-reference.ts";
import { pendulumRate } from "../../../control/balance/step.ts";
import { endsAlong, squared, STEP, stepOver, stepping, type FootStep } from "./feet.ts";
import { retreat } from "./retreat.ts";
import { soleRefusal } from "../../../control/support.ts";
import { deepFreeze } from "../../../core/state.ts";
import { cos, sin } from "../../../core/math/real.ts";
import { wrap } from "../../../core/math/turn.ts";
import type { ExecutorMaking, ExecutorPart } from "../../framework/executor-part.ts";
import { varied, executorOf, type ExecutorVariations, type Varied } from "../../framework/variations.ts";
import {
  LEG_RESOURCE, segmentResource, type ActionAround, type ActionEnding, type Executor, type LifecycleUpdate, type Phase, type Readiness,
} from "../../framework/action.ts";
import type { LegsGoal } from "../../framework/skill.ts";
import type { CarriageName } from "../shared/locomotion.ts";

/**
 * **How the back step sways**, as its evaluation reads best: in the staggered carriage
 * (`carriage`), held back over the rear foot `out` s and brought back over the middle of the feet
 * in `back` s; the lead foot then stepping `stepIn` m in, the centre brought in as far past where
 * it began; turning toward the face asked at `turn` rad/s while it sways, as a sway asks no walk.
 */
export const SWAY = deepFreeze({ carriage: "staggered" satisfies CarriageName, out: .7, back: .5, stepIn: .1, turn: 2 });

/** How fast the centre comes in before the step in lifts, m/s; its step otherwise as `STEP`. */
const COMING = .05;

/**
 * **How long the back step is asked**, s: through its sway out and back (`swayed`), so the balance
 * is not let go with the body over its rear foot; and at most `held`, its step in and its stand
 * after, as the back step's evaluation reads best.
 */
export const BACK_STEP_SECONDS = deepFreeze({ swayed: SWAY.out + SWAY.back, held: 1.65 });

/**
 * **How long each variation is asked**, s (`BACK_STEP_SECONDS`); null where it is over as its
 * action ends, each stage ending as the body is ready.
 */
export const BACK_STEP_HELD: Readonly<Record<string, typeof BACK_STEP_SECONDS | null>> = deepFreeze({
  "back-step": BACK_STEP_SECONDS, retreat: null,
});

/** **The back step's config**: the skill, its variation the one its character holds. */
interface BackStepConfig extends Varied {
  readonly kind: "back-step";
}

/**
 * **A back step under way**: the request it carries out; its phase; whether it waits for the
 * balance to stand square; the rear sole's middle it sways over and where the centre is brought
 * back to, world (x, z), m; how long since the sway began, s; its step in under way, whether it has
 * stepped in, and how long it waited for the centre to come in, s; the heading it has turned to;
 * and the legs goal it asks this step.
 */
interface Swaying {
  readonly id: number;
  phase: Phase;
  armed: boolean;
  aim: readonly [number, number] | null;
  from: readonly [number, number] | null;
  seconds: number;
  step: FootStep | null;
  stepped: boolean;
  waited: number;
  facing: number | null;
  legs: LegsGoal;
}

/**
 * **Where the back step asks the centre while it sways out**, world (x, z), m: where its capture
 * point, the centre and its velocity over the pendulum's rate (Kajita et al. 2001), comes to `rear`,
 * the rear sole's middle: as far back as the body can sway and still stop over that foot, a body
 * going back already asked less far.
 */
function swayedTo(view: BodyView, rear: readonly [number, number], g: number): readonly [number, number] {
  const s = view.legs;
  const w = pendulumRate(g, s.centre.y - s.support.y);
  return [rear[0] - s.velocity.x / w, rear[1] - s.velocity.z / w];
}

/** Where each sole's middle stands now, world (x, z), m, by its end: a footing that steps no foot. */
const footingNow = (view: BodyView): Record<BearingEnd, readonly [number, number]> =>
  Object.fromEntries(Object.entries(view.legs.ends).map(([name, end]) => [name, [end.middle.x, end.middle.z]])) as
    Record<BearingEnd, readonly [number, number]>;

/**
 * **The back step**: an executor that sways the body back over its rear foot and in again by the
 * legs goal it asks of the walk the legs go by, as a kick sets its footing. Begun, once the balance
 * stands on both feet taking no step (`squared`), it asks the balance's centre (`LegsGoal.centre`)
 * where its capture point comes over the sole further back along the legs' heading (`swayedTo`)
 * for `out` s, and then where the centre began for `back` s, with no walk and no step: the balance
 * carries the whole body back over that foot, the head and trunk with the centre, and in again;
 * once the body comes forward again, the lead foot steps `stepIn` in (`STEP`) and the centre is
 * brought in as far past where it began. Then it stands its feet where they are until its request
 * ends. Throughout it asks its carriage (`SWAY.carriage`), which the walk holds while it is asked,
 * and while it sways it turns toward the face asked (`SWAY.turn`), asking the balance that heading
 * (`LegsGoal.heading`) until it ends. Its action is asked on either foot, and holds that foot and
 * the legs.
 */
function backStep(making: ExecutorMaking, _config: BackStepConfig): Executor {
  const g = -making.body.built.physics.gravity[1];
  const carriage = SWAY.carriage;
  const state = { live: null as Swaying | null };
  const holds = (effector: string) => [segmentResource(effector), LEG_RESOURCE];
  /** `goal` asked while it sways, facing the heading it has turned to (`SWAY.turn`). */
  const swaying = (live: Swaying, goal: LegsGoal, around: ActionAround, dt: number): LegsGoal => {
    const was = live.facing ?? around.heading;
    const rate = SWAY.turn * dt;
    live.facing = was + Math.max(-rate, Math.min(rate, wrap(around.face - was)));
    return { ...goal, heading: live.facing };
  };
  /**
   * The step in's legs goal once the body is back (`SWAY.stepIn`): the centre brought in until the
   * body comes forward on both feet, taking no step (`squared`; at most `STEP.most`), then the lead
   * foot's step; null once it has stepped. A step begun while the balance's own is under way would
   * bear on a foot in the air.
   */
  const steppingIn = (live: Swaying, view: BodyView, around: ActionAround, dt: number): LegsGoal | null => {
    if (live.seconds < SWAY.out || live.stepped) return null;
    const h = around.heading;
    const fx = sin(h);
    const fz = cos(h);
    if (!live.step && (view.legs.velocity.x * fx + view.legs.velocity.z * fz < COMING || !squared(view))) {
      live.waited += dt;
      if (live.waited < STEP.most) {
        const centre = [live.from![0] + SWAY.stepIn * fx, live.from![1] + SWAY.stepIn * fz] as const;
        return swaying(live, { walk: null, swing: null, centre }, around, dt);
      }
      live.stepped = true;
      return null;
    }
    if (!live.step) {
      const ends = endsAlong(view, h);
      const lead = ends[0]!;
      const rear = ends[ends.length - 1]!;
      live.step = {
        foot: lead.name,
        bearing: rear.name,
        to: [lead.middle.x + SWAY.stepIn * fx, lead.middle.z + SWAY.stepIn * fz],
        lifted: false,
        seconds: 0,
      };
      live.from = [live.from![0] + SWAY.stepIn * fx, live.from![1] + SWAY.stepIn * fz];
    }
    if (stepOver(live.step, view, dt)) {
      live.stepped = true;
      return null;
    }
    return swaying(live, stepping(live.step), around, dt);
  };
  /** The legs goal `live` asks this step, and its phase moved on. */
  const legsGoal = (live: Swaying, view: BodyView, around: ActionAround, dt: number): LegsGoal => {
    if (live.armed && squared(view)) {
      live.armed = false;
      live.phase = "commit";
      const rear = endsAlong(view, around.heading).at(-1)!.middle;
      live.aim = [rear.x, rear.z];
      live.from = [view.legs.centre.x, view.legs.centre.z];
    }
    if (live.armed) return { walk: null, carriage };
    if (live.seconds >= SWAY.out + SWAY.back) {
      live.phase = "release";
      return { walk: null, carriage, footing: footingNow(view), ...(live.facing === null ? {} : { heading: live.facing }) };
    }
    const stepped = steppingIn(live, view, around, dt);
    if (stepped) return { ...stepped, carriage };
    const centre = live.seconds < SWAY.out ? swayedTo(view, live.aim!, g) : live.from!;
    live.seconds += dt;
    return swaying(live, { walk: null, swing: null, centre, carriage }, around, dt);
  };
  const finish = (ending: ActionEnding): LifecycleUpdate => {
    const id = state.live!.id;
    state.live = null;
    return { id, ending };
  };
  return {
    state,
    needs: (_action, effector) => holds(effector),
    readiness(view, _action, _effector, _target, _around): Readiness {
      if (view.down) return { kind: "blocked", reason: "body is down" };
      return state.live ? { kind: "waiting", reason: "a back step is under way" } : { kind: "ready" };
    },
    start(_view, request) {
      if (state.live) throw new Error("two back steps at once");
      state.live = {
        id: request.id, phase: "prepare", armed: true, aim: null, from: null, seconds: 0,
        step: null, stepped: false, waited: 0, facing: null, legs: { walk: null, carriage },
      };
    },
    update(view, continued, around, dt): readonly LifecycleUpdate[] {
      const live = state.live;
      if (!live) return [];
      if (view.down) return [finish({ kind: "interrupted", reason: "body is down" })];
      const request = continued.find((one) => one.id === live.id);
      if (!request) return [finish(live.phase === "prepare" ? { kind: "cancelled" } : { kind: "completed" })];
      live.legs = legsGoal(live, view, around, dt);
      return [{ id: live.id, phase: live.phase, stage: live.armed ? "armed" : live.phase === "release" ? "standing" : "swaying",
        holds: holds(request.effector) }];
    },
    command(_view, id) {
      const live = state.live;
      if (!live || live.id !== id) throw new Error(`back step executor has no instance ${id}`);
      return { legs: live.legs };
    },
    interrupt(_view, id) { if (state.live?.id === id) state.live = null; },
    resume() { state.live = null; },
  };
}

/** The back step's variations: the sway, and the step out of reach (`retreat`). */
const VARIATIONS: ExecutorVariations<BackStepConfig> = { "back-step": backStep, retreat };

/**
 * **The back step** (`backStep`): an executor its Option and a person's orders ask on the body
 * itself, on a body whose character holds it, over the walk its legs go by.
 */
export const BACK_STEP_PART = deepFreeze<ExecutorPart<BackStepConfig>>({
  // A footprint, and an arrow back.
  icon: "M8 3.3a2.8 4.2 0 0 1 0 8.4a2.8 4.2 0 0 1 0-8.4ZM8 12.6a1.9 1.9 0 0 1 0 3.8a1.9 1.9 0 0 1 0-3.8ZM15 5h3v9h3l-4.5 6.5L12 14h3Z",
  role: "executor",
  requires: [SUPPORT_REFERENCE],
  label: "Back step",
  fields: [],
  slots: [],
  defaults: { kind: "back-step" },
  keys: { kind: true, variation: true },
  effectors: ["foot.left", "foot.right"],
  aims: false,
  ...varied({
    skill: "back-step",
    label: "back step",
    variations: VARIATIONS,
    of: executorOf,
    fits: [soleRefusal],
  }),
  faults: () => [],
  asSkill: { group: "Travel", ends: ["standing"] },
});

declare module "../../config.ts" {
  interface ExecutorConfigs {
    readonly "back-step": BackStepConfig;
  }
}
