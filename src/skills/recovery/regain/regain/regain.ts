import type { StanceGoal } from "../../../../control/stance/goal.ts";
import type { MotorAndGuard } from "../../../framework/motor-and-guard.ts";
import { supportHeight } from "../../../../control/support-reference.ts";
import { standingFooting } from "../../../../control/support.ts";
import { Quaternion, Vector3 } from "../../../../core/math/vector.ts";
import { stanceFeetOf, stanceSegmentsOf } from "../../../locomotion/shared/stance-feet.ts";
import { carrying, NO_PUSHES } from "../../../../control/motor.ts";
import { turnOfToRef } from "../../../../core/bodies/read-motion.ts";
import { atan2, cos, sin } from "../../../../core/math/real.ts";
import { SERVO_SECONDS, type BodyView } from "../../../../control/body.ts";
import { locomotion, STANCE_LOWER, stanceOf } from "../../../locomotion/shared/locomotion.ts";
import { deepFreeze } from "../../../../core/state.ts";
import type { OwnBody } from "../../../../core/bodies/own-body.ts";
import { quietOnFeet } from "../../../../control/ground-reading.ts";
import { scalarPathToRef } from "../../../../control/point-path.ts";
import type { BodyControl } from "../../../../core/bodies/body-control.ts";

/**
 * **The climb** from a crouch quiet on both feet (`quietOnFeet`, lower than `below` of standing
 * height): the centre of mass carried from where it is, at its speed, to standing height over the
 * feet's middle at rest on a quintic over `seconds`, the pelvis from its pitch to upright, the
 * posture from the crouch's angles to the guard's on a minimum-jerk path, the feet planted
 * (`StanceGoal.pose`, followed at `response` s); then the stance's own goal at standing height.
 */
const CLIMB = deepFreeze({ seconds: .6, response: .08, below: .9 });

/**
 * **The regain**: a body on its feet held by its own stance (its mind's motor, `fitted`, carrying the
 * stance alone), standing in place at its heading, and climbed to standing height from a quiet
 * crouch (`CLIMB`). Its memory is the climb's, the posture it last asked of its motor, the
 * motor's and the legs'.
 */
export function regaining(own: OwnBody, view: BodyView, fitted: MotorAndGuard) {
  const motor = carrying(
    fitted.motor.make(own, { seconds: SERVO_SECONDS, posture: fitted.posture, assist: own.assist }),
    ["stance"],
    "the regain",
  );
  const feet = stanceFeetOf(own.spec);
  const legs = locomotion(feet, null, { segments: stanceSegmentsOf(own.spec), builtFooting: standingFooting(own.built) });
  const both = Object.freeze(Object.keys(feet));
  const state = {
    begun: null as number | null,
    climb: { on: false, done: false, time: 0, centre: [0, 0], velocity: [0, 0], to: [0, 0], height: 0, rise: 0, pitch: 0,
      from: new Float64Array(own.muscles.channels.length) },
    posture: fitted.posture,
    motor: motor.state, legs: legs.state,
  };
  const turn = new Quaternion();
  const up = new Vector3();
  const climbPose: Record<string, number> = {};
  /** The command its motor is given each step: the posture last asked and the step's stance, written into one record. */
  const command = { posture: fitted.posture, pushes: NO_PUSHES, stance: null as StanceGoal | null };
  /** The regain's goal this step: `goal`, or the climb's while it runs (`CLIMB`), beginning it where the body allows. */
  const climbing = (goal: StanceGoal, dt: number): StanceGoal => {
    const c = state.climb;
    const r = motor.stance.reading;
    const h = legs.heading;
    const top = supportHeight(view) - STANCE_LOWER;
    if (c.done) return { ...goal, height: top };
    if (!c.on) {
      const g = view.ground;
      if (!g || !quietOnFeet(g) || g.height >= CLIMB.below) return goal;
      turnOfToRef(motor.root, turn);
      up.set(0, 1, 0).applyRotationQuaternionToRef(turn, up);
      c.on = true;
      c.time = 0;
      c.centre[0] = r.centre.x;
      c.centre[1] = r.centre.z;
      c.velocity[0] = r.velocity.x;
      c.velocity[1] = r.velocity.z;
      c.to[0] = r.support.x;
      c.to[1] = r.support.z;
      c.height = r.centre.y - r.support.y;
      c.rise = r.velocity.y;
      c.pitch = atan2(up.x * sin(h) + up.z * cos(h), up.y);
      for (let i = 0; i < c.from.length; i++) c.from[i] = own.muscles.angle(i);
    }
    if (c.time >= CLIMB.seconds) {
      c.on = false;
      c.done = true;
      state.posture = fitted.posture;
      return { ...goal, height: top };
    }
    const u = c.time / CLIMB.seconds;
    const k = u * u * u * (10 - 15 * u + 6 * u * u);
    const T = CLIMB.seconds;
    own.muscles.channels.forEach((channel, i) => {
      climbPose[channel.name] = c.from[i]! + ((fitted.posture[channel.name] ?? 0) - c.from[i]!) * k;
    });
    state.posture = climbPose;
    const at = c.time;
    c.time += dt;
    // A quintic from where each is, at its speed, to its end at rest (`scalarPathToRef`): its place now.
    const along = (from: number, rate: number, to: number): number => {
      scalarPathToRef(from, rate, to, at, T, PLACE);
      return PLACE[0];
    };
    return { feet: both, heading: h, centre: [along(c.centre[0]!, c.velocity[0]!, c.to[0]!), along(c.centre[1]!, c.velocity[1]!, c.to[1]!)],
      height: along(c.height, c.rise, top), pose: { pitch: along(c.pitch, 0, 0), seconds: CLIMB.response } };
  };
  return {
    state,
    /** Forget what its motor had under way (`Carrying.reset`). */
    reset(): void { motor.reset(); },
    /** Begin where the body stands: no climb yet, the guard's posture, the legs at the body's heading. */
    begin(): void {
      state.begun = view.time;
      state.climb.on = false;
      state.climb.done = false;
      state.posture = fitted.posture;
      motor.stance.read();
      legs.resume({ ...view, born: Math.min(view.born, state.begun ?? view.born), stance: motor.stance.reading });
    },
    /** Hold the body a step of `dt` s; whether it is climbing. */
    step(control: BodyControl, dt: number): boolean {
      state.begun ??= view.time;
      motor.stance.read();
      const goal = stanceOf(legs.goal(
        { ...view, born: Math.min(view.born, state.begun ?? view.born), stance: motor.stance.reading },
        { walk: null, face: legs.heading, feet: both },
        dt,
      ));
      // The climb may ask another posture, so the stance is read before the posture is.
      command.stance = goal && climbing(goal, dt);
      command.posture = state.posture;
      motor.step(command, control, dt);
      return state.climb.on;
    },
  };
}

/** A climb path's place, rate and acceleration, as `scalarPathToRef` writes them: scratch. */
const PLACE: [number, number, number] = [0, 0, 0];
