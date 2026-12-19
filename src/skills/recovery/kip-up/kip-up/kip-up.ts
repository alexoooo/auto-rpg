import { SERVO_SECONDS, type BodyView } from "../../../../control/body.ts";
import { standReady, type GroundReading } from "../../../../control/ground-reading.ts";
import { carrying } from "../../../../control/motor.ts";
import type { Side } from "../../../../core/bodies/bilateral.ts";
import type { OwnBody } from "../../../../core/bodies/own-body.ts";
import type { MotorAndGuard } from "../../../framework/motor-and-guard.ts";
import { mirrorPosture } from "../../shared/bilateral.ts";
import { balanceRegain } from "../../shared/climb.ts";
import { poseDrive, type TechniqueEnd, type TechniqueRun } from "../../shared/technique.ts";

/** Turn face up by drawing one knee outside the ribs and pushing with that arm, the other arm clear overhead. */
const PEEL = {
  "shoulder.left flexion": 2.9, "shoulder.right flexion": 1.2, "shoulder.right abduction": .45,
  "elbow.right flexion": .35, "wrist.right flexion": -.9, "lumbar rotation right": .38, "thoracic rotation right": .4,
  "hip.right flexion": 1.85, "hip.right abduction": .52, "knee.right flexion": 2.35, "knee.left flexion": .35,
};

const TURN = { left: PEEL, right: mirrorPosture(PEEL) };
const CURL = { "neck flexion": .45, "thoracic flexion": .35, "lumbar flexion": .82 };

/** Bring both legs high with the head tucked and hands wide alongside the hips. */
const LOAD = {
  ...CURL, "hip.left flexion": 2.2, "hip.right flexion": 2.2, "knee.left flexion": .55, "knee.right flexion": .55,
  "shoulder.left abduction": .45, "shoulder.right abduction": .45, "wrist.left flexion": -.9, "wrist.right flexion": -.9,
};

/** Strike down with the heels, pressing the arms back to lift the shoulders. */
const WHIP = {
  ...LOAD, "lumbar flexion": -.18, "thoracic flexion": -.1, "hip.left flexion": .8, "hip.right flexion": .8,
  "knee.left flexion": 1.8, "knee.right flexion": 1.8,
  "shoulder.left flexion": 3, "shoulder.right flexion": 3, "elbow.left flexion": 1.5, "elbow.right flexion": 1.5,
};

/** Pull the heels under the seat and reach past the knees to carry the weight forward. */
const LAND = {
  ...CURL, "hip.left flexion": 2.2, "hip.right flexion": 2.2, "hip.left abduction": .2, "hip.right abduction": .2,
  "knee.left flexion": 2.56, "knee.right flexion": 2.56, "ankle.left dorsiflexion": .62, "ankle.right dorsiflexion": .62,
  "shoulder.left flexion": 1.75, "shoulder.right flexion": 1.75, "shoulder.left abduction": .3, "shoulder.right abduction": .3,
};

/** With feet down, keep pushing through the hands while drawing the heels in. */
const POST = {
  ...WHIP, ...CURL, "hip.left flexion": 1.5, "hip.right flexion": 1.5,
  "knee.left flexion": 2.45, "knee.right flexion": 2.45,
  "wrist.left flexion": -1.25, "wrist.right flexion": -1.25,
};

const SNAP = { within: .065, top: 10, activation: 1 };
type Phase = "peel" | "load" | "whip" | "post" | "land" | "climb";

/** A kip from the back. The balance motor takes the squat only once the feet are carrying the body. */
export function kipUp(own: OwnBody, view: BodyView, fitted: MotorAndGuard): TechniqueRun<Side> {
  const drive = poseDrive(own.muscles);
  const motor = carrying(fitted.motor.make(own, { seconds: SERVO_SECONDS, posture: fitted.posture, assist: null }), ["balance"], "kip up");
  const climb = balanceRegain(own, view, motor, fitted.posture, 1.15);
  const state = {
    phase: "load" as Phase, side: "left" as Side, time: 0, loaded: 0, ended: null as TechniqueEnd | null,
    motor: motor.state, climb: climb.state,
  };
  function enter(phase: Phase) {
    state.phase = phase;
    state.time = 0;
    state.loaded = 0;
  }
  function beginFrom(g: GroundReading) {
    if (g.lie === "left" || g.lie === "right") state.side = g.lie;
    if (g.onFeet && g.upright > .55) {
      enter("climb");
      climb.begin(g);
    } else enter(g.lie === "back" ? "load" : "peel");
  }
  return {
    state,
    get phase() { return state.phase; },
    get yields() { return state.ended !== null; },
    admits: g => g.raw !== "standing" && g.spin < 3 && g.velocity.lengthSquared() < 1.5,
    reached: (g, to) => to === "standing" && standReady({ down: view.down, ground: g }),
    begin() {
      state.ended = null;
      motor.reset();
      beginFrom(view.ground!);
    },
    end() { state.ended = "interrupted"; },
    step(g, _senses, control, dt) {
      if (state.ended) return state.ended;
      state.time += dt;
      switch (state.phase) {
        case "peel":
          drive(control.muscles, TURN[state.side], SNAP);
          if (g.lie === "back") enter("load");
          else if (state.time > 1.25) {
            state.side = state.side === "left" ? "right" : "left";
            state.ended = "stalled";
          }
          break;
        case "load":
          drive(control.muscles, LOAD, SNAP);
          if (state.time > .6) enter("whip");
          break;
        case "whip":
          drive(control.muscles, WHIP, SNAP);
          if (g.footLoad[0]! + g.footLoad[1]! > .1 || state.time > .57) enter("post");
          break;
        case "post":
          drive(control.muscles, POST, SNAP);
          if (g.upright > .67 && state.time > .25) enter("land");
          else if (state.time > 1) state.ended = "failed";
          break;
        case "land":
          drive(control.muscles, LAND, SNAP);
          state.loaded = g.onFeet && g.footLoad[0]! + g.footLoad[1]! > .65 ? state.loaded + dt : 0;
          if (state.loaded > .05 && g.upright > .5) {
            enter("climb");
            climb.begin(g);
          } else if (state.time > 1) state.ended = "failed";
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
