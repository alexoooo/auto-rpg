import { pendulumRate } from "../../../control/balance/step.ts";
import type { BodyView } from "../../../control/body.ts";
import type { BearingEnd } from "../../../core/bodies/spec/body.ts";
import { deepFreeze } from "../../../core/state.ts";
import { cos, exp, sin } from "../../../core/math/real.ts";
import {
  LEG_RESOURCE, segmentResource, type ActionAround, type ActionEnding, type Executor, type LifecycleUpdate, type Readiness,
} from "../../framework/action.ts";
import type { ExecutorMaking } from "../../framework/executor-part.ts";
import type { LegsGoal } from "../../framework/skill.ts";
import type { CarriageName } from "../shared/locomotion.ts";
import { endsAlong, squared, STEP, stepOver, stepping, type FootStep } from "./feet.ts";

/** **How the retreat steps**: in the staggered carriage (`carriage`), its rear foot `stride` m back. */
export const RETREAT = deepFreeze({ carriage: "staggered" satisfies CarriageName, stride: .3 });

/** What a retreat does now: waits for the balance to stand square, or steps its rear foot, or its lead foot after it. */
type Stage = "armed" | "rear" | "lead";

/**
 * **A retreat under way**: the request it carries out; its stage; the heading it faces and steps back along; the foot step
 * under way; whether that foot is to lift now, or its weight is still to be shifted off it; where its lead foot stood from its
 * rear foot as it began, m, the world's x and z; how long it has waited for the balance to stand square, s; and the legs goal
 * it asks this step.
 */
interface Retreating {
  readonly id: number;
  stage: Stage;
  heading: number;
  step: FootStep | null;
  lifts: boolean;
  apart: readonly [number, number];
  seconds: number;
  legs: LegsGoal;
}

/**
 * **The retreat**: an executor that takes the body straight back out of reach by two steps, its feet as far apart after as before.
 * Begun once the balance stands on both feet taking no step (`squared`), its rear foot lifts at once
 * and goes `stride` m back, or as far as the body falls: its weight behind and beside the lead foot it is
 * left on, it falls back and out, and is caught where its capture point will be as the foot lands (`falls`).
 * Once that foot is down the lead foot goes to where it stood from it before (`apart`), wherever
 * that foot came down, its weight shifted off it first, until the body would fall no further past the rear foot than where
 * the lead foot lands (`within`): its feet a stride further apart, its lead leg can push the body no nearer the rear foot,
 * and a shift waited for past that was read as a push, whose catch set the lead foot down in line with the rear one. It is over as
 * the lead foot is down and the balance square again. No stage has a clock: a foot not down in
 * `STEP.most` s, or a balance not square in as long, interrupts it, and it says so. It asks its
 * carriage throughout, and holds a foot and the legs.
 */
export function retreat(making: ExecutorMaking): Executor {
  const g = -making.body.built.physics.gravity[1];
  const { carriage, stride } = RETREAT;
  const state = { live: null as Retreating | null };
  const holds = (effector: string) => [segmentResource(effector), LEG_RESOURCE];
  /**
   * Where the capture point (the centre and its velocity over the pendulum's rate; Kajita et al. 2001) comes in a step's time
   * with the body on `bearing` alone, from the world's place (`x`, `z`), m: how far back along `heading`, and to its right.
   */
  const falls = (view: BodyView, bearing: BearingEnd, heading: number, x: number, z: number) => {
    const s = view.legs;
    const w = pendulumRate(g, s.centre.y - s.support.y);
    const pivot = s.ends[bearing]!.middle;
    const grows = exp(w * STEP.seconds);
    const dx = pivot.x + (s.centre.x + s.velocity.x / w - pivot.x) * grows - x;
    const dz = pivot.z + (s.centre.z + s.velocity.z / w - pivot.z) * grows - z;
    return { back: -(dx * sin(heading) + dz * cos(heading)), right: dx * cos(heading) - dz * sin(heading) };
  };
  /** Which side of `bearing` the place (`x`, `z`) is on, across `heading`: 1 its right, -1 its left. */
  const sideOf = (view: BodyView, bearing: BearingEnd, heading: number, x: number, z: number) => {
    const pivot = view.legs.ends[bearing]!.middle;
    return (x - pivot.x) * cos(heading) - (z - pivot.z) * sin(heading) < 0 ? -1 : 1;
  };
  /** Whether the body, falling over the foot `step` bears on, comes by its landing no further than where it lands, ahead or aside. */
  const within = (view: BodyView, step: FootStep, heading: number): boolean => {
    const [x, z] = step.to;
    const fall = falls(view, step.bearing, heading, x, z);
    return fall.back >= 0 && fall.right * sideOf(view, step.bearing, heading, x, z) <= 0;
  };
  /** The rear foot's step, `foot`, bearing on `bearing`: `stride` back, or as far as the body falls onto it. */
  const back = (view: BodyView, foot: BearingEnd, bearing: BearingEnd, heading: number): FootStep => {
    const { middle } = view.legs.ends[foot]!;
    const fall = falls(view, bearing, heading, middle.x, middle.z);
    const side = sideOf(view, bearing, heading, middle.x, middle.z);
    const far = Math.max(stride, fall.back);
    const out = side * Math.max(0, side * fall.right);
    const to = [middle.x - far * sin(heading) + out * cos(heading), middle.z - far * cos(heading) - out * sin(heading)] as const;
    return { foot, bearing, to, lifted: false, seconds: 0 };
  };
  const finish = (ending: ActionEnding): LifecycleUpdate => {
    const id = state.live!.id;
    state.live = null;
    return { id, ending };
  };
  /** `live` moved on `dt` s: how it ended, or null while it goes on, its legs goal set. */
  const advance = (live: Retreating, view: BodyView, around: ActionAround, dt: number): ActionEnding | null => {
    live.seconds += dt;
    if (!live.step) {
      if (!squared(view)) {
        live.legs = { walk: null, carriage };
        return live.seconds > STEP.most ? { kind: "interrupted", reason: "the balance does not stand square" } : null;
      }
      if (live.stage === "lead") return { kind: "completed" };
      const ends = endsAlong(view, around.heading);
      const lead = ends[0]!.name;
      const rear = ends.at(-1)!.name;
      const stood = view.legs.ends[lead]!.middle;
      const from = view.legs.ends[rear]!.middle;
      live.stage = "rear";
      live.heading = around.heading;
      live.apart = [stood.x - from.x, stood.z - from.z];
      live.step = back(view, rear, lead, live.heading);
      live.lifts = true;
    } else if (stepOver(live.step, view, dt)) {
      if (live.step.seconds > STEP.most) return { kind: "interrupted", reason: `its ${live.stage} foot is not down` };
      const { foot, bearing } = live.step;
      live.seconds = 0;
      if (live.stage === "lead") {
        live.step = null;
        live.legs = { walk: null, carriage };
        return null;
      }
      const { middle } = view.legs.ends[foot]!;
      live.stage = "lead";
      live.step = { foot: bearing, bearing: foot, to: [middle.x + live.apart[0], middle.z + live.apart[1]], lifted: false, seconds: 0 };
      live.lifts = false;
    }
    // The rear foot lifts at once, for the body to fall back onto it; the lead foot once its landing will hold the body.
    if (!live.step.lifted && within(view, live.step, live.heading)) live.lifts = true;
    live.legs = { ...stepping(live.step, !live.lifts), carriage, heading: live.heading };
    return null;
  };
  return {
    state,
    needs: (_action, effector) => holds(effector),
    readiness(view): Readiness {
      if (view.down) return { kind: "blocked", reason: "body is down" };
      return state.live ? { kind: "waiting", reason: "a retreat is under way" } : { kind: "ready" };
    },
    start(_view, request) {
      if (state.live) throw new Error("two retreats at once");
      const legs = { walk: null, carriage };
      state.live = { id: request.id, stage: "armed", heading: 0, step: null, lifts: false, apart: [0, 0], seconds: 0, legs };
    },
    update(view, continued, around, dt): readonly LifecycleUpdate[] {
      const live = state.live;
      if (!live) return [];
      if (view.down) return [finish({ kind: "interrupted", reason: "body is down" })];
      const request = continued.find((one) => one.id === live.id);
      if (!request) return [finish({ kind: "cancelled" })];
      const ending = advance(live, view, around, dt);
      if (ending) return [finish(ending)];
      return [{ id: live.id, phase: live.stage === "armed" ? "prepare" : "commit", stage: live.stage, holds: holds(request.effector) }];
    },
    command(_view, id) {
      const live = state.live;
      if (!live || live.id !== id) throw new Error(`retreat executor has no instance ${id}`);
      return { legs: live.legs };
    },
    interrupt(_view, id) { if (state.live?.id === id) state.live = null; },
    resume() { state.live = null; },
  };
}
