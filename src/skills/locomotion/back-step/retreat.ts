import { pendulumRate } from "../../../control/balance/step.ts";
import type { BodyView } from "../../../control/body.ts";
import type { BearingEnd } from "../../../core/bodies/spec/body.ts";
import { deepFreeze } from "../../../core/state.ts";
import { cos, exp, hypot, sin } from "../../../core/math/real.ts";
import {
  LEG_RESOURCE, segmentResource, type ActionAround, type ActionEnding, type Executor, type LifecycleUpdate, type Readiness,
} from "../../framework/action.ts";
import type { ExecutorMaking } from "../../framework/executor-part.ts";
import type { LegsGoal } from "../../framework/skill.ts";
import { CARRIAGES } from "../shared/locomotion.ts";
import { endsAlong, planted, squared, STEP, stepOver, stepping, type FootStep } from "./feet.ts";

/** **How the retreat steps**: in the staggered carriage (`carriage`), each foot `stride` m along the line of its feet, off its lead one. */
export const RETREAT = deepFreeze({ carriage: "staggered" as const, stride: .4 });

/** A place on the ground, m. */
type Place = Readonly<Record<"x" | "z", number>>;

/** What a retreat does now: waits for both feet to be down, or steps its rear foot, or its lead foot after it, until it stands. */
type Stage = "armed" | "rear" | "lead";

/**
 * **A retreat under way**: the request it carries out; its stage; the heading it faces and steps back along; the foot step
 * under way; whether that foot is to lift now, or its weight is still to be shifted off it; how long it has waited for its
 * feet or its balance, s; and the legs goal it asks this step.
 */
interface Retreating {
  readonly id: number;
  stage: Stage;
  heading: number;
  step: FootStep | null;
  lifts: boolean;
  seconds: number;
  legs: LegsGoal;
}

/**
 * **The retreat**: an executor that takes the body back out of reach by two steps, into its carriage's stance.
 * Begun once both its feet are down, a step of the balance's own that has yet to lift its foot given up, or while such a step has
 * a foot in the air (`coming`): that foot is its rear one, stepped back from where it is, unless it lands ahead of the other.
 * Asked only once that foot was down, the balance most often took a step more of its own first, to catch the body, 0.25 s of it.
 * Its rear foot lifts at once and goes `stride` m, or as far as the
 * body falls (`falls`), along the line from the lead foot through it: its weight between them, the body left on the lead foot
 * falls that way, back and out. Stepped straight back the rear foot left it 0.1 m off the line of its feet, and in each of 12
 * trials a recovery set that foot 0.3 m out to the side as the lead one landed.
 * Once that foot is down the lead foot goes to where its carriage has it stand from it (`ahead`), wherever that foot came
 * down: set as far from it as it stood before, a walk's narrow feet were then stepped apart for 0.7 s more. Its weight is
 * shifted off it first, until the body would fall no further past the rear foot than where the lead foot lands (`within`):
 * its feet a stride further apart, its lead leg can push the body no nearer the rear foot, and a shift waited for past that
 * was read as a push, whose catch set the lead foot down in line with the rear one. It is over as
 * the lead foot is down and the balance square again. No stage has a clock: a foot not down in
 * `STEP.most` s, or a balance not on both feet in as long, interrupts it, and it says so. It asks its
 * carriage throughout, and holds a foot and the legs.
 */
export function retreat(making: ExecutorMaking): Executor {
  const g = -making.body.built.physics.gravity[1];
  const { carriage, stride } = RETREAT;
  const state = { live: null as Retreating | null };
  const holds = (effector: string) => [segmentResource(effector), LEG_RESOURCE];
  /**
   * Where the capture point (the centre and its velocity over the pendulum's rate; Kajita et al. 2001) comes in a step's time
   * with the body on one foot alone, its middle at `pivot`, from the world's place (`x`, `z`), m.
   */
  const falls = (view: BodyView, pivot: Place, x: number, z: number): readonly [number, number] => {
    const s = view.legs;
    const w = pendulumRate(g, s.centre.y - s.support.y);
    const grows = exp(w * STEP.seconds);
    return [
      pivot.x + (s.centre.x + s.velocity.x / w - pivot.x) * grows - x,
      pivot.z + (s.centre.z + s.velocity.z / w - pivot.z) * grows - z,
    ];
  };
  /** Whether the body, falling over the foot `step` bears on, is by its landing no further along the line there than where it lands. */
  const within = (view: BodyView, step: FootStep): boolean => {
    const [x, z] = step.to;
    const pivot = view.legs.ends[step.bearing]!.middle;
    const [dx, dz] = falls(view, pivot, x, z);
    return dx * (x - pivot.x) + dz * (z - pivot.z) <= 0;
  };
  /** Where its carriage has `foot` stand from `bearing`, ahead of it (`way` 1) or behind (-1), on the side it is on. */
  const carried = (view: BodyView, foot: BearingEnd, bearing: BearingEnd, heading: number, way: 1 | -1): Place => {
    const { middle } = view.legs.ends[bearing]!;
    const stood = view.legs.ends[foot]!.middle;
    const { stagger, width } = CARRIAGES[carriage];
    const out = Math.sign((stood.x - middle.x) * cos(heading) - (stood.z - middle.z) * sin(heading)) * width;
    const along = way * stagger;
    return { x: middle.x + along * sin(heading) + out * cos(heading), z: middle.z + along * cos(heading) - out * sin(heading) };
  };
  /**
   * The rear foot's step, `foot`, from `from`, bearing on `bearing`, whose middle stands at `stood`: `stride` along the line from
   * that foot through it, or as far as the body falls.
   */
  const back = (view: BodyView, foot: BearingEnd, from: Place, bearing: BearingEnd, stood: Place): FootStep => {
    const [dx, dz] = falls(view, stood, from.x, from.z);
    const apart = hypot(from.x - stood.x, from.z - stood.z);
    const ux = (from.x - stood.x) / apart;
    const uz = (from.z - stood.z) / apart;
    const far = Math.max(stride, dx * ux + dz * uz);
    return { foot, bearing, to: [from.x + far * ux, from.z + far * uz], lifted: false, seconds: 0 };
  };
  /**
   * The rear foot's step, facing `heading`, asked while the balance has a foot in the air of a step of its own: of that foot at
   * once, from where its carriage has it, where it would land behind the one that stands, else of the one that stands, once that
   * foot lands. Null where none is.
   */
  const coming = (view: BodyView, heading: number): FootStep | null => {
    const { own, phase } = view.legs;
    if (!own || phase !== "swing") return null;
    const { name, middle } = endsAlong(view, heading).find((end) => end.name !== own.foot)!;
    const [x, z] = own.to;
    const leads = (x - middle.x) * sin(heading) + (z - middle.z) * cos(heading) > 0;
    if (leads) return back(view, name, middle, own.foot, { x, z });
    return back(view, own.foot, carried(view, own.foot, name, heading, -1), name, middle);
  };
  /** The lead foot's step, `foot`, bearing on `bearing`: to where its carriage has it stand from that foot, on the side it is on. */
  const ahead = (view: BodyView, foot: BearingEnd, bearing: BearingEnd, heading: number): FootStep => {
    const { x, z } = carried(view, foot, bearing, heading, 1);
    return { foot, bearing, to: [x, z], lifted: false, seconds: 0 };
  };
  const finish = (ending: ActionEnding): LifecycleUpdate => {
    const id = state.live!.id;
    state.live = null;
    return { id, ending };
  };
  /** `live` moved on `dt` s: how it ended, or null while it goes on, its legs goal set. */
  const advance = (live: Retreating, view: BodyView, around: ActionAround, dt: number): ActionEnding | null => {
    live.seconds += dt;
    // Its rear foot's step asked with a walk's foot in the air (`coming`), and taken: the swing under way is that one.
    const taken = live.stage === "armed" && live.step !== null && view.legs.phase === "swing" && !view.legs.own;
    if (taken) live.stage = "rear";
    if (live.stage === "armed" || !live.step) {
      const lead = live.stage === "lead";
      if (!(lead ? squared(view) : planted(view))) {
        live.heading = around.heading;
        live.step = lead ? null : coming(view, live.heading);
        live.legs = live.step ? { ...stepping(live.step, false), carriage, heading: live.heading } : { walk: null, carriage };
        return live.seconds > STEP.most ? { kind: "interrupted", reason: "the balance does not stand on both feet" } : null;
      }
      if (lead) return { kind: "completed" };
      const ends = endsAlong(view, around.heading);
      live.stage = "rear";
      live.heading = around.heading;
      const rear = ends.at(-1)!;
      live.step = back(view, rear.name, rear.middle, ends[0]!.name, ends[0]!.middle);
    } else if (stepOver(live.step, view, dt)) {
      if (live.step.seconds > STEP.most) return { kind: "interrupted", reason: `its ${live.stage} foot is not down` };
      const { foot, bearing } = live.step;
      live.seconds = 0;
      if (live.stage === "lead") {
        live.step = null;
        live.legs = { walk: null, carriage };
        return null;
      }
      live.stage = "lead";
      live.step = ahead(view, bearing, foot, live.heading);
      live.lifts = false;
    }
    // The rear foot lifts at once, for the body to fall back onto it; the lead foot once its landing will hold the body.
    if (live.stage === "rear" || !live.step.lifted && within(view, live.step)) live.lifts = true;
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
      state.live = { id: request.id, stage: "armed", heading: 0, step: null, lifts: false, seconds: 0, legs };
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
