import { SERVO_SECONDS, type BodyView } from "../../../../control/body.ts";
import { standReady, type GroundReading } from "../../../../control/ground-reading.ts";
import { carrying } from "../../../../control/motor.ts";
import type { Side } from "../../../../core/bodies/bilateral.ts";
import type { OwnBody } from "../../../../core/bodies/own-body.ts";
import type { MotorAndGuard } from "../../../framework/motor-and-guard.ts";
import { mirrorPosture } from "../../shared/bilateral.ts";
import { balanceRegain } from "../../shared/climb.ts";
import { poseDrive, type TechniqueEnd, type TechniqueRun } from "../../shared/technique.ts";

/** Reach across the body with the free arm and throw the bent leg over the straight one. */
const PEEL = {
  "shoulder.left flexion": 2.95, "shoulder.right flexion": 1.6, "shoulder.right internal rotation": .95,
  "lumbar rotation right": -.08, "thoracic rotation right": -.4, "lumbar flexion": .5,
  "hip.right flexion": 1.9, "hip.right abduction": -.23, "knee.right flexion": 1.25, "hip.left flexion": -.2,
};

const UNHOOK_LEFT = { ...PEEL, "hip.left flexion": 1.65, "hip.left abduction": .48, "knee.left flexion": 2.52,
  "knee.right flexion": 2.52, "hip.right flexion": 2.2, "thoracic rotation right": .51, "lumbar rotation right": .18 };
const UNHOOK = { left: UNHOOK_LEFT, right: mirrorPosture(UNHOOK_LEFT) };
const REACH = { "shoulder.left flexion": 3, "shoulder.right flexion": 3,
  "hip.left flexion": -.2, "hip.right flexion": 1.25, "hip.right abduction": .5, "knee.right flexion": .2,
  "lumbar flexion": -.25, "thoracic flexion": -.2 };
const SWEEP_LEFT = { ...REACH, "hip.right flexion": -.42, "hip.right abduction": .8, "hip.left abduction": .25,
  "lumbar rotation right": .18, "thoracic rotation right": .55, "shoulder.right flexion": 2 };
const SWEEP = { left: SWEEP_LEFT, right: mirrorPosture(SWEEP_LEFT) };
const CURL_LEFT = { ...PEEL, "hip.left flexion": 1.2, "hip.left abduction": 1.25, "knee.left flexion": .1,
  "hip.right flexion": 1.25, "hip.right abduction": -.46, "knee.right flexion": .1, "thoracic rotation right": .52,
  "lumbar rotation right": .2, "lumbar lateral flexion right": -.35, "thoracic lateral flexion right": -.4,
  "lumbar flexion": .65, "thoracic flexion": .55 };
const CURL = { left: CURL_LEFT, right: mirrorPosture(CURL_LEFT) };
const CLEAR = { left: REACH, right: mirrorPosture(REACH) };

/** Draw both elbows back, pointing the toes into the floor. */
const LOAD = {
  "shoulder.left flexion": 2.95, "shoulder.right flexion": 2.95, "shoulder.left abduction": .35, "shoulder.right abduction": .35,
  "elbow.left flexion": .1, "elbow.right flexion": .1, "wrist.left flexion": -1.2, "wrist.right flexion": -1.2,
  "hip.left abduction": .42, "hip.right abduction": .42,
  "knee.left flexion": .9, "knee.right flexion": .9, "ankle.left dorsiflexion": .48, "ankle.right dorsiflexion": .48,
  "neck flexion": -.35,
};

/** Push into a pike on hands and toes. */
const WHIP = {
  ...LOAD, "shoulder.left flexion": 1.65, "shoulder.right flexion": 1.65, "elbow.left flexion": .05, "elbow.right flexion": .05,
  "hip.left flexion": 2.2, "hip.right flexion": 2.2, "hip.left abduction": .21, "hip.right abduction": .21,
  "hip.left internal rotation": 0, "hip.right internal rotation": 0,
  "knee.left flexion": 2.4, "knee.right flexion": 2.4, "ankle.left dorsiflexion": .79, "ankle.right dorsiflexion": .79,
  "lumbar flexion": .05, "shoulder.left abduction": .45, "shoulder.right abduction": .45,
};

const SPRING = {
  ...WHIP, "lumbar flexion": .25, "thoracic flexion": .12, "shoulder.left flexion": .78, "shoulder.right flexion": .78,
  "hip.left flexion": 2.2, "hip.right flexion": 2.2, "shoulder.left abduction": .2, "shoulder.right abduction": .2,
  "knee.left flexion": 2.26, "knee.right flexion": 2.26,
};
const RELEASE = {
  ...SPRING, "shoulder.left flexion": .1, "shoulder.right flexion": .1, "elbow.left flexion": 0, "elbow.right flexion": 0,
  "hip.left flexion": 2.2, "hip.right flexion": 2.2, "knee.left flexion": 2.56, "knee.right flexion": 2.56,
  "lumbar flexion": -.2, "thoracic flexion": -.14, "ankle.left dorsiflexion": .8, "ankle.right dorsiflexion": .8,
};
const SNAP = { within: .065, top: 10, activation: 1 };
type Phase = "curl" | "peel" | "load" | "whip" | "post" | "climb";

/** A kip from the front. The balance motor takes the squat only once the feet are carrying the body. */
export function kipUp(own: OwnBody, view: BodyView, fitted: MotorAndGuard): TechniqueRun<Side> {
  const spring = { ...RELEASE };
  const drive = poseDrive(own.muscles);
  const motor = carrying(fitted.motor.make(own, { seconds: SERVO_SECONDS, posture: fitted.posture, assist: null }), ["balance"], "kip up");
  const climb = balanceRegain(own, view, motor, fitted.posture, .95);
  const state = {
    phase: "load" as Phase, side: "left" as Side, time: 0, loaded: 0, fold: 0, ended: null as TechniqueEnd | null,
    motor: motor.state, climb: climb.state,
  };
  function enter(phase: Phase) {
    state.phase = phase;
    state.time = 0;
    state.loaded = 0;
    state.fold = 2.1;
  }
  function beginFrom(g: GroundReading) {
    const q = view.root.rotation;
    const bank = 2 * (q.x * q.y + q.w * q.z);
    if (state.ended !== "stalled" && Math.abs(bank) > .36) state.side = bank > 0 ? "left" : "right";
    if (g.onFeet && g.upright > .9) {
      enter("climb");
      climb.begin(g);
    } else if (g.lie === "back") enter("curl");
    else enter(g.lie === "front" && Math.abs(bank) < .55 ? "load" : "peel");
  }
  return {
    state,
    get phase() { return state.phase; },
    get yields() { return state.ended !== null; },
    admits: g => g.raw !== "standing" && g.spin < 3 && g.velocity.lengthSquared() < 1.5,
    reached: (g, to) => to === "standing" && standReady({ down: view.down, ground: g }),
    begin() {
      motor.reset();
      beginFrom(view.ground!);
      state.ended = null;
    },
    end() { state.ended = "interrupted"; },
    step(g, _senses, control, dt) {
      if (state.ended) return state.ended;
      state.time += dt;
      switch (state.phase) {
        case "curl":
          drive(control.muscles, CURL[state.side], SNAP);
          if (state.time > 1.7 || (g.lie !== "back" && state.time > .4)) {
            enter("peel");
            state.time = .64;
          }
          break;
        case "peel":
          drive(control.muscles, state.time < .34 ? UNHOOK[state.side] : state.time < .64 ? CLEAR[state.side] : SWEEP[state.side], SNAP);
          if (g.lie === "front" && state.time > .67) enter("load");
          else if (state.time > 1.25) {
            state.side = state.side === "left" ? "right" : "left";
            state.ended = "stalled";
          }
          break;
        case "load":
          drive(control.muscles, LOAD, SNAP);
          if (g.lie !== "front" && state.time > .4) beginFrom(g);
          else if (state.time > .6 && (g.spin < .35 || state.time > 1.12)) enter("whip");
          break;
        case "whip":
          drive(control.muscles, state.time < .65 ? WHIP : SPRING, state.time < .65 ? SNAP : { within: .15, top: 4, activation: 1 });
          if (state.time > 1.5 || (state.time > .3 && g.lie !== "front" && g.upright < .1)) state.ended = "failed";
          else if (g.upright > .13 && state.time > .62) {
            enter("post");
          }
          break;
        case "post":
          if (state.time < .17) drive(control.muscles, SPRING, SNAP);
          else if (state.time > .9 && state.time < 1.28 && g.upright < .4) drive(control.muscles, WHIP, SNAP);
          else {
            const heel = Math.min(g.sole[0]!, g.sole[1]!);
            state.fold = Math.max(.8, state.fold - (heel > .45 ? 1.45 : 0) * dt);
            const fold = state.fold + Math.max(0, .44 - heel) * 4;
            spring["hip.left flexion"] = fold;
            spring["hip.right flexion"] = fold;
            drive(control.muscles, spring, { within: .12, top: 4, activation: 1 });
          }
          state.loaded = g.upright > .95 && g.footLoad[0]! + g.footLoad[1]! > .4 ? state.loaded + dt : 0;
          if (state.loaded > .06) {
            enter("climb");
            climb.begin(g);
          } else if (state.time > 4) state.ended = "failed";
          break;
        case "climb":
          state.ended = climb.step(g, control, dt);
          break;
        default: {
          const never: never = state.phase;
          throw new Error(`unknown kip phase ${never}`);
        }
      }
      return state.ended;
    },
  };
}
