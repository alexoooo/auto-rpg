import { SERVO_SECONDS, type BodyView } from "../../../../control/body.ts";
import { standReady, type GroundReading } from "../../../../control/ground-reading.ts";
import { uprightness } from "../../../../control/ground.ts";
import { carrying } from "../../../../control/motor.ts";
import { SIDES, type Side } from "../../../../core/bodies/bilateral.ts";
import type { OwnBody } from "../../../../core/bodies/own-body.ts";
import { dataOf } from "../../../../core/data/store.ts";
import type { SkillRecords } from "../../../framework/records.ts";
import type { MotorAndGuard } from "../../../framework/motor-and-guard.ts";
import { mirrorPosture } from "../../../../core/bodies/mirror.ts";
import { bothSides } from "../../shared/bilateral.ts";
import { balanceRegain } from "../../shared/climb.ts";
import { turnRoom } from "../../shared/turn-room.ts";
import { onTrunk, poseDrive, type TechniqueEnd, type TechniqueRun } from "../../shared/technique.ts";
import { LIMIT, stepUpRecipe, stepUpTuning } from "../../shared/staged/records.ts";
import { stagedRise } from "../../shared/staged/staged.ts";
import { derivedRecipe, RISE, ROCK_UP } from "../../shared/staged/stages.ts";

declare module "../../../../core/data/store.ts" {
  interface DataOf {
    "kip-up": SkillRecords<{ readonly from: "turn" | "front"; readonly springAfter: "plant" | "sit back" }>;
  }
}

/** Where the body needs support before springing, use its calibrated roll and tuck up to the named stage. */
function supportedEntry(own: OwnBody, view: BodyView) {
  const record = dataOf("kip-up")[own.spec.model];
  if (!record) return null;
  const { springAfter } = record.settings;
  const approach = derivedRecipe(ROCK_UP, springAfter, () => {
    const last = ROCK_UP.rise.findIndex(stage => stage.name === springAfter);
    if (last < 0) throw new Error(`Unknown knee spring entry stage ${springAfter}`);
    return { ...RISE, rise: ROCK_UP.rise.slice(0, last + 1) };
  });
  const run = stagedRise(own, view, stepUpRecipe(stepUpTuning(own.spec), approach));
  return { settings: record.settings, run };
}

/** Tuck both heels against the thighs before opening the upper leg to clear the other body.
 * From the back, lift the legs together and carry them to one side instead. */
const TWIST = { "shoulder.left flexion": 2.95, "shoulder.right flexion": 1.6,
  "shoulder.right internal rotation": .95, "hip.right abduction": -.23, "lumbar flexion": .5 };
const UNHOOK_LEFT = { ...TWIST, "hip.left flexion": 1.65, "hip.left abduction": .48, "knee.left flexion": 2.52,
  "knee.right flexion": 2.52, "hip.right flexion": 2.2, "thoracic rotation right": .51, "lumbar rotation right": .18 };
const UNHOOK = { left: UNHOOK_LEFT, right: mirrorPosture(UNHOOK_LEFT) };
const REACH = { "shoulder.left flexion": 3, "shoulder.right flexion": 3,
  "hip.left flexion": -.2, "hip.right flexion": 1.25, "hip.right abduction": .5, "knee.right flexion": .2,
  "lumbar flexion": -.25, "thoracic flexion": -.2 };
const SWEEP_LEFT = { ...REACH, "hip.left flexion": -.58, "hip.right flexion": -.4, "hip.right abduction": .8, "hip.left abduction": .25,
  "lumbar flexion": -.21, "lumbar rotation right": .18, "thoracic rotation right": .55, "shoulder.right flexion": 2.26 };
const SWEEP = { left: SWEEP_LEFT, right: mirrorPosture(SWEEP_LEFT) };
/** Off the back onto a side: the trunk curled up and twisted that way, the thigh on that side drawn half up. */
const CURL_LEFT = { ...TWIST, "shoulder.right flexion": 2.02, "hip.left flexion": 1.2, "hip.left abduction": 1.25, "knee.left flexion": .1,
  "hip.right flexion": .83, "hip.right abduction": -.47, "knee.right flexion": .1, "thoracic rotation right": .93,
  "lumbar rotation right": .2, "lumbar lateral flexion right": -.51, "thoracic lateral flexion right": -.4,
  "lumbar flexion": .91, "thoracic flexion": 1 };
const CURL = { left: CURL_LEFT, right: mirrorPosture(CURL_LEFT) };
const CLEAR = { left: REACH, right: mirrorPosture(REACH) };

/** Spread the thighs and lift the shins clear before the hands catch the floor. */
const LOAD = bothSides({
  "shoulder.@ flexion": 2.95, "shoulder.@ abduction": -.14, "elbow.@ flexion": .1, "wrist.@ flexion": -1.2,
  "hip.@ abduction": .42, "knee.@ flexion": .9, "ankle.@ dorsiflexion": .48, "neck flexion": -.35,
});

/** Push a low chest up on straight arms with the legs still behind, to level the hips. */
const PLANT = bothSides({
  ...LOAD, "shoulder.@ flexion": 2.44, "shoulder.@ abduction": .45, "elbow.@ flexion": .05,
  "hip.@ flexion": .07, "hip.@ abduction": .28, "knee.@ flexion": .73, "ankle.@ dorsiflexion": .79,
  "lumbar flexion": -.35, "thoracic flexion": .11,
});

/** Pull the knees toward the elbows as the straight arms sweep down. */
const WHIP = bothSides({
  ...LOAD, "shoulder.@ flexion": 1.57, "shoulder.@ abduction": .01, "elbow.@ flexion": .16,
  "hip.@ flexion": 2.87, "hip.@ abduction": .06, "knee.@ flexion": 2.4, "ankle.@ dorsiflexion": .79,
  "lumbar flexion": -.45,
});
/** The same from hands and shins, the hips folded less: pressed up from there, a low chest rises more often. */
const TUCK = bothSides({
  ...LOAD, "shoulder.@ flexion": 1.65, "shoulder.@ abduction": .45, "elbow.@ flexion": .05,
  "hip.@ flexion": 2.2, "hip.@ abduction": .21, "knee.@ flexion": 2.4, "ankle.@ dorsiflexion": .79,
  "lumbar flexion": .05,
});
const SPRING = bothSides({
  ...TUCK, "lumbar flexion": .25, "thoracic flexion": .12, "shoulder.@ flexion": .67,
  "shoulder.@ abduction": .2, "elbow.@ flexion": .16, "knee.@ flexion": 2.11,
});
const RELEASE = bothSides({
  ...SPRING, "shoulder.@ flexion": .1, "elbow.@ flexion": 0, "knee.@ flexion": 2.56,
  "lumbar flexion": -.2, "thoracic flexion": -.14, "ankle.@ dorsiflexion": .8,
});
const SHORT = bothSides({ ...LOAD, "shoulder.@ flexion": 2.73, "shoulder.@ abduction": -.17, "elbow.@ flexion": .2 });
const REPLANT = bothSides({ ...TUCK, "wrist.@ flexion": .6, "shoulder.@ abduction": .85,
  "lumbar flexion": -.2, "thoracic flexion": -.14, "knee.@ flexion": 2 });
/** How far an arm is raised before its hand comes in over the head, rad. */
const OVERHEAD = 2.3;
/**
 * `posture` with the hands of `arms` kept apart. An arm raised ahead and overhead comes in over the head, its hand past the middle of the
 * body, so both arms raised so lie across each other, and what the hands hold catches there. Raised less far and opened, a hand stays
 * before its own shoulder. It is not turned out as well: he could not press himself up on arms turned out.
 */
function handsApart(posture: Readonly<Record<string, number>>, arms: readonly Side[]): Readonly<Record<string, number>> {
  const raised = arms.filter((side) => (posture[`shoulder.${side} flexion`] ?? 0) > OVERHEAD);
  return Object.assign({ ...posture }, ...raised.map((side) => ({
    [`shoulder.${side} flexion`]: OVERHEAD, [`shoulder.${side} abduction`]: .8,
  })));
}
const SNAP = { within: .065, top: 10, activation: 1 };
const TUCK_SECONDS = .34;
type Phase = "gather" | "curl" | "peel" | "load" | "whip" | "post" | "climb";

/** Spring from the knees. Hand over to balance once the feet take weight under an upright trunk. */
export function kipUp(own: OwnBody, view: BodyView, fitted: MotorAndGuard, hands: "across" | "apart"): TechniqueRun<Side> {
  const spring: Record<string, number> = { ...RELEASE };
  const support = uprightness(own.built);
  const lain = onTrunk(own.spec);
  const roomTo = turnRoom(own.spec);
  const pose = poseDrive(own.muscles);
  /** The arms kept off each other: as he turns over, the upper alone, since he rolls over the lower one laid overhead; then both. */
  const opened = (): readonly Side[] => {
    if (hands === "across" || state.phase === "curl" || state.phase === "peel" && state.time < TUCK_SECONDS) return [];
    return state.phase === "peel" ? [state.side === "left" ? "right" : "left"] : SIDES;
  };
  const drive: typeof pose = (command, posture, driving) => pose(command, handsApart(posture, opened()), driving);
  const entry = supportedEntry(own, view);
  const seated = entry?.settings.springAfter === "sit back";
  const motor = carrying(fitted.motor.make(own, { seconds: SERVO_SECONDS, posture: fitted.posture, assist: null }), ["balance"], "kip up");
  const climb = balanceRegain(own, view, motor, fitted.posture, .55);
  const state = {
    phase: "load" as Phase, side: "left" as Side, time: 0, stretch: false,
    loaded: 0, fold: 0, ended: null as TechniqueEnd | null,
    motor: motor.state, climb: climb.state, entry: entry?.run.state ?? null,
  };
  function enter(phase: Phase) {
    if (phase === "load" && entry) {
      phase = "gather";
      // Let a fast turn finish before bringing the elbows in under the chest.
      if (view.ground!.spin > 2) entry.run.begin();
      else entry.run.beginRising();
    }
    // During a fast turn get the lower arm overhead so the trunk can roll past it.
    if (phase === "load") state.stretch = view.ground!.spin > 2 * Math.PI;
    state.phase = phase;
    state.time = 0;
    state.loaded = 0;
    state.fold = 2.1;
  }
  function beginFrom(g: GroundReading) {
    // World height of the local right axis. Positive means the left hip is lower.
    const q = view.root.rotation;
    const bank = 2 * (q.x * q.y + q.w * q.z);
    // With a forearm pinned under the chest, clear the other shoulder on the next attempt.
    if (state.ended === "failed" && g.lie === "front") state.side = state.side === "left" ? "right" : "left";
    else if (state.ended !== "stalled" && Math.abs(bank) > .36) state.side = bank > 0 ? "left" : "right";
    // A turn would throw him flat off the hands and knees he already bears on.
    if (g.position === "fours") {
      enter("post");
      return;
    }
    // Off his back he turns over the ground beside him: to the side with more of it free.
    if (g.lie === "back") {
      const more = roomTo(view, "left") - roomTo(view, "right");
      if (more !== 0) state.side = more > 0 ? "left" : "right";
      enter("curl");
    } else enter(g.lie === "front" && state.ended !== "failed" && Math.abs(bank) < .55 ? "load" : "peel");
  }
  return {
    state,
    get phase() { return state.phase; },
    get stage() { return state.phase === "gather" ? `${entry!.run.state.phase} ${entry!.run.state.stage}` : state.phase; },
    get yields() { return state.ended !== null; },
    // A dip at the waist alone need not be a fall. Wait for the body to come down off its feet, to the floor or across a body.
    admits: g => view.down && !g.onFeet && g.spin < 2 && g.velocity.lengthSquared() < .5 * .5 && (support.fallen() || lain(g)),
    reached: (g, to) => to === "standing" && standReady({ down: view.down, ground: g }),
    begin() {
      motor.reset();
      if (entry?.settings.from === "turn") {
        enter("gather");
        entry.run.beginRolling();
      } else beginFrom(view.ground!);
      state.ended = null;
    },
    end() { state.ended = "interrupted"; },
    step(g, senses, control, dt) {
      if (state.ended) return state.ended;
      state.time += dt;
      switch (state.phase) {
        case "gather": {
          const { run, settings } = entry!;
          run.step(senses, control, dt);
          if (run.state.phase === "idle") enter("post");
          else if (state.time > LIMIT || settings.from === "front" && run.state.phase === "roll") state.ended = "stalled";
          break;
        }
        case "curl":
          drive(control.muscles, CURL[state.side], SNAP);
          if (state.time > 1.65 || g.lie === "front") {
            enter("peel");
            // The curl has already raised the feet. Go straight to the reach.
            state.time = TUCK_SECONDS;
          }
          break;
        case "peel":
          drive(control.muscles, (state.time < TUCK_SECONDS ? UNHOOK : state.time < .64 ? CLEAR : SWEEP)[state.side], SNAP);
          if (g.lie === "front" && state.time > .67) enter("load");
          else if (state.time > 1.25) {
            state.side = state.side === "left" ? "right" : "left";
            state.ended = "stalled";
          }
          break;
        case "load":
          drive(control.muscles, state.stretch ? LOAD : SHORT, SNAP);
          // Give the Mind another choice if the turn slipped back onto a side.
          if (g.lie !== "front" && state.time > .4) state.ended = "failed";
          else if (state.time > .6 && (g.spin < .35 || state.time > 1.12)) enter("whip");
          break;
        case "whip":
          if (state.time < .77) drive(control.muscles, state.time < .17 ? PLANT : WHIP, { ...SNAP, top: 8 });
          else drive(control.muscles, SPRING, { within: .15, top: 4, activation: 1 });
          if (state.time > 1.25 || (state.time > .3 && g.lie !== "front" && g.upright < .1)) state.ended = "failed";
          // On hands and shins the chest may still be low. Press from there
          // instead of repeatedly throwing the legs back out and tucking them in again.
          else if ((g.upright > .13 && state.time > .62) || (g.raw === "fours" && state.time > .85)) enter("post");
          break;
        case "post":
          if (!seated && state.time < .17) drive(control.muscles, SPRING, SNAP);
          else if (g.upright < 0 && state.time > .9 && state.time < 1.28) drive(control.muscles, TUCK, SNAP);
          else if (g.upright >= 0 && state.time > .48 && state.time < .83 && g.upright < .4) drive(control.muscles, REPLANT, SNAP);
          else {
            // Keep the hips folded until both soles turn toward the ground.
            const heel = Math.min(g.sole[0]!, g.sole[1]!);
            state.fold = Math.max(.8, state.fold - (heel > .45 ? 2.6 : 0) * dt);
            const fold = state.fold + Math.max(0, .44 - heel) * 4;
            spring["hip.left flexion"] = fold;
            spring["hip.right flexion"] = fold;
            drive(control.muscles, spring, { within: .12, top: 4, activation: 1 });
          }
          state.loaded = g.upright > .95 && g.footLoad[0]! + g.footLoad[1]! > .4 ? state.loaded + dt : 0;
          if (state.loaded > .06) {
            enter("climb");
            climb.begin(g);
          } else if (state.time > 4 || (g.lie !== "front" && g.upright < .2)
              || (state.time > 1.6 && g.upright < .1)) state.ended = "failed";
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
