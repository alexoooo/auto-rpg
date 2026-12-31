import type { GaitLimits, LegsDrive, Locomotion } from "../../../framework/locomotion-part.ts";
import { supportHeight } from "../../../../control/support-reference.ts";
import { Quaternion, Vector3 } from "../../../../core/math/vector.ts";
import type { Body, BodyView } from "../../../../control/body.ts";
import type { SupportGoal } from "../../../../control/supported-motor.ts";
import { rootFrameToRef, intoFrameToRef } from "../../../../control/kinematics.ts";
import { withinSupport } from "../../../../control/support.ts";
import type { WalkEnvelope } from "../../../../control/balance/walk-envelope.ts";
import { cos, hypot, sin } from "../../../../core/math/real.ts";
import { motionAtToRef } from "../../../../core/bodies/read-motion.ts";
import { ALL_MET, type LegsAsked } from "../../../framework/skill.ts";
import { derive } from "../../../../core/quantity.ts";
import { deepFreeze } from "../../../../core/state.ts";
import { soleGoal } from "../../../../control/quadruped/motion.ts";
import { standAt, type TravelOrders } from "./travel.ts";
import { type Gait, type GaitReach } from "./parts.ts";
import { pawEndpoints, pawView } from "../../../../control/quadruped/paws.ts";
import { PAW_LEGS } from "./tuning.ts";
import { pawsOf } from "../../../../core/bodies/spec/body.ts";

/** The gaits the paw legs go by, by name (`LegsGoal.gait`), in the order a walk offers them. */
export const GAIT_NAMES = Object.freeze(["trot", "crawl"] as const);
export type PawGaitName = typeof GAIT_NAMES[number];

/** A walk of none that still steps (`TravelOrders.move`): each paw placed again where it stands. */
const IN_PLACE = Object.freeze({ x: 0, z: 0 });

/**
 * The way `reach` carries the body as the speed rule and a walk read it (`WalkEnvelope`): forward
 * at its travel, aside and back at its share of it, turning at its turn.
 */
function envelopeOf(name: PawGaitName, reach: GaitReach): WalkEnvelope {
  const forward = derive("m/s", `the ${name}'s fastest travel forward`, [], () => reach.forward);
  const aside = derive("m/s", `the ${name}'s travel aside and back: its share of its travel forward`, [forward], (f) => f * reach.aside);
  const turn = derive("rad/s", `the ${name}'s fastest turn`, [], () => reach.turn);
  return deepFreeze({ ways: { forward, right: aside, back: aside, left: aside }, turns: [{ speed: forward, turn }], tried: null });
}

/**
 * **The paw legs** of `body`: its paws (`pawEndpoints`) carried by its gaits, the trot to travel and
 * the crawl to creep, each step's support goal (`SupportGoal`) the body's paw motor carries out.
 *
 * - **The walk asked** (m/s, along the heading and to its right) is the gait's travel, a share of
 *   its selected gait's travel speed (`Gait.travel`), and the facing asked its heading. A gait named is the
 *   one it goes by, changing to it once the one it goes by settles; none named, it trots to walk
 *   and keeps its gait to stand. The height asked, a share of its standing height
 *   (`BodyView.standing`), is the gait's to carry (`TravelOrders.height`).
 * - **A centre asked** is leaned toward where every paw but one bears, held within their support
 *   (`withinSupport`, `PAW_LEGS.leanInset`).
 * - **Each paw** that bears and touches is the support's; any other is carried along its path to
 *   its place (`soleGoal`), in the root frame: kept on the ground from where it left the floor,
 *   against the trunk's motion there, by a gait that keeps it so (`Gait.grounded`).
 * - **Finding its footing** (`resume`): back from another, it crawls, standing where it stands, until
 *   each paw has been placed again and every paw bears flat and the body is slow for
 *   `PAW_LEGS.resumeHold` s.
 *
 * It holds the body still (the motor's holding response) where its gait holds it (`Gait.holding`),
 * and travels else. Its heading is the body's facing, it stops at the gait's braking and goes on nothing
 * once asked to slow, and it has placed its paws once its gait has settled and it is not finding
 * its footing. Its memory is its gaits', the gait it goes by, its footing and each paw's path.
 */
export function pawLegs(body: Body, gaits: Readonly<Partial<Record<PawGaitName, Gait>>>): Locomotion {
  const { built, view } = body;
  const paws = pawEndpoints(built);
  const seen = pawView(built, view);
  const feet = seen.feet;
  const root = body.muscles.dynamics.root.segment;
  const names = GAIT_NAMES.filter(name => gaits[name] !== undefined);
  const creep = gaits.crawl;
  if (!names.length) throw new Error("paw legs need an enabled gait");
  const envelopes = Object.fromEntries(names.map(name => [name, envelopeOf(name, gaits[name]!.reach)]));
  // A paw gait's stop is set, not measured: braked at its travel's rate, it is taken to stop on its place.
  const stops = Object.fromEntries(names.map(name =>
    [name, deepFreeze([{ below: Infinity, lag: 0, rates: [{ stopping: gaits[name]!.travel.stopping, past: 0 }] }])]));
  const limits: Readonly<Record<string, GaitLimits>> = Object.freeze(Object.fromEntries(names.map(name =>
    [name, Object.freeze({ envelope: envelopes[name]!, stops: stops[name]!, slows: stops[name]!, turnsOnto: false })])));
  const state = {
    kind: names[0]!, reacquire: false, homeAt: 0, stable: 0, pace: 0,
    /** The support's count (`SupportGoal.sequence`): a gait changed or the footing sought afresh. */
    support: 0,
    // Where each paw's travel path began, on the ground, and which path that was (its gait's sequence, twice, and whether it bears).
    swing: { key: paws.map(() => -1), start: paws.map(() => [0, 0, 0] as [number, number, number]) },
    trot: gaits.trot?.state ?? null, crawl: creep?.state ?? null,
  };
  const frame = { position: new Vector3(), rotation: new Quaternion() };
  const target = new Vector3();
  const inverse = new Quaternion();
  const desired = new Quaternion();
  const flat = new Quaternion();
  const lift = new Vector3();
  const descending = new Vector3();
  const still = new Vector3();
  const carried = new Vector3();
  const spin = new Vector3();
  const origin = new Vector3();
  const drift = new Vector3();
  const grounded = { origin, drift, firm: false, response: 0 };
  const support = paws.map(() => ({ corners: [new Vector3()] }));
  const loaded: typeof support = [];
  const resumeGaits = (): void => {
    for (const name of names) gaits[name]!.resume(seen);
    state.support++;
  };
  /** The orders `goal` asks of a gait, `view` as it stands: its walk a share of that gait's travel, world, its facing and its height. */
  const ordersOf = (goal: LegsAsked, view: BodyView, speed: number): TravelOrders => {
    const walk = goal.walk;
    const s = sin(view.legs.facing);
    const c = cos(view.legs.facing);
    return { move: walk ? { x: (walk[0] * s + walk[1] * c) / speed, z: (walk[0] * c - walk[1] * s) / speed } : null,
      face: { x: sin(goal.face), z: cos(goal.face) }, height: goal.height === undefined ? null : goal.height / supportHeight(view) };
  };
  const goalOf = (view: BodyView, goal: LegsAsked, dt: number): SupportGoal => {
    const placing = !!creep && creep.state.placed < state.homeAt;
    if (state.reacquire && creep && !placing && creep.state.phase === "settle") {
      const stable = seen.feet.every((foot) => foot.contact && foot.flat)
        && seen.velocity.lengthSquared() < PAW_LEGS.resumeSpeed * PAW_LEGS.resumeSpeed;
      state.stable = stable ? state.stable + dt : 0;
      if (state.stable >= PAW_LEGS.resumeHold) state.reacquire = false;
    }
    const named = names.find(name => name === goal.gait);
    const wanted: PawGaitName = state.reacquire ? "crawl" : named ?? (goal.walk && gaits.trot ? "trot" : state.kind);
    const asked = ordersOf(goal, view, gaits[wanted]!.travel.speed);
    const movement: TravelOrders = state.reacquire
      ? placing ? { move: IN_PLACE, face: asked.face, height: asked.height } : standAt(asked.height)
      : asked;
    let active = gaits[state.kind]!;
    if (wanted !== state.kind && active.state.phase === "settle") {
      state.kind = wanted;
      active = gaits[wanted]!;
      active.resume(seen);
      state.support++;
    }
    const T = active.settings;
    const walking = wanted !== state.kind ? standAt(asked.height) : movement;
    state.pace = walking.move ? hypot(walking.move.x, walking.move.z) * active.travel.speed : 0;
    const command = active.command(seen, walking, dt);
    const centre: [number, number, number] = [command.centre[0], command.centre[1], command.centre[2]];
    if (goal.centre) {
      let bearing = 0;
      support.forEach((sole, i) => { if (feet[i]!.contact) {
        sole.corners[0]!.copyFrom(feet[i]!.at);
        loaded[bearing++] = sole;
      } });
      loaded.length = bearing;
      if (bearing >= support.length - 1) {
        const placed = withinSupport(loaded, goal.centre[0], goal.centre[1], PAW_LEGS.leanInset);
        centre[0] = placed[0];
        centre[2] = placed[1];
      }
    }
    rootFrameToRef(root, frame);
    desired.set(...command.rotation).multiplyToRef(Quaternion.InverseToRef(root.rest, inverse), desired);
    Quaternion.InverseToRef(frame.rotation, inverse).multiplyToRef(desired, flat).normalize();
    lift.set(0, T.lift, 0).applyRotationQuaternionToRef(inverse, lift);
    descending.set(0, -T.plantSpeed, 0).applyRotationQuaternionToRef(inverse, descending);
    const ends = command.endpoints.map((end, i) => {
      const paw = paws[i]!;
      const swing = state.swing;
      if (end.bearing && feet[i]!.contact) {
        swing.key[i] = -1;
        return { target: end.target, bearing: end.bearing, rotation: end.rotation, swing: null };
      }
      const response = active.grounded;
      if (response !== null) {
        // Kept on the ground: the path begins where the paw left the floor and moves through
        // the root frame against the root's motion at the target.
        motionAtToRef(root, target.set(...end.target), carried, spin);
        const key = active.state.sequence * 2 + (end.bearing ? 1 : 0);
        const foot = feet[i]!.at;
        if (swing.key[i] !== key) {
          swing.key[i] = key;
          swing.start[i]!.splice(0, 3, foot.x, foot.y, foot.z);
        }
        intoFrameToRef(frame, swing.start[i]!, origin);
        drift.copyFrom(carried).scaleInPlace(-1).applyRotationQuaternionToRef(inverse, drift);
        grounded.firm = !end.bearing;
        grounded.response = response;
      }
      intoFrameToRef(frame, end.target, target);
      return { target: end.target, bearing: end.bearing, rotation: end.rotation,
        swing: soleGoal(
          paw.point,
          target,
          end.bearing ? T.plant : T.swing,
          active.state.sequence,
          descending,
          flat,
          end.bearing ? still : lift,
          response === null ? undefined : grounded,
        ),
      };
    });
    return {
      centre,
      velocity: [command.velocity[0], command.velocity[1], command.velocity[2]],
      rotation: command.rotation,
      ends,
      hold: active.holding,
      sequence: state.support,
    };
  };
  return {
    state,
    supports: Object.freeze(pawsOf(built.spec).map(paw => paw.name)),
    lower: 0,
    get heading() { return view.legs.facing; },
    get stops() { return stops[state.kind]!; },
    get slows() { return stops[state.kind]!; },
    get pace() { return state.pace; },
    get placed() { return !state.reacquire && gaits[state.kind]!.state.phase === "settle"; },
    get gait() { return state.kind; },
    get envelope() { return envelopes[state.kind]; },
    gaits: names,
    limitsOf: name => limits[name] ?? null,
    reference: null, turnsOnto: false, unmet: ALL_MET, leaves: [],
    resume() {
      resumeGaits();
      state.kind = creep ? "crawl" : names[0]!;
      state.reacquire = !!creep;
      state.homeAt = (creep?.state.placed ?? 0) + paws.length;
      state.stable = 0;
    },
    goal(view: BodyView, goal: LegsAsked, dt: number): LegsDrive {
      return { kind: "support", goal: goalOf(view, goal, dt) };
    },
  };
}
