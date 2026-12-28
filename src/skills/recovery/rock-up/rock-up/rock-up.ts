import { SERVO_SECONDS, type BodyView } from "../../../../control/body.ts";
import { standReady, type GroundReading, type Position } from "../../../../control/ground-reading.ts";
import { carrying } from "../../../../control/motor.ts";
import { type Side, otherSide } from "../../../../core/bodies/bilateral.ts";
import type { OwnBody } from "../../../../core/bodies/own-body.ts";
import type { MotorAndGuard } from "../../../framework/motor-and-guard.ts";
import { balanceRegain } from "../../shared/climb.ts";
import { LIMIT, LOW, rollSide, stepUpRecipe, type StepUpTuning } from "../../shared/staged/records.ts";
import { stagedRise } from "../../shared/staged/staged.ts";
import { derivedRecipe, ROCK_UP, type Recipe } from "../../shared/staged/stages.ts";
import { REACHED_SECONDS, type TechniqueEnd, type TechniqueRun } from "../../shared/technique.ts";

/** The positions it is begun from. */
export const FROM: readonly Position[] = Object.freeze(["back", "left", "right", "front"] as const);

/** The most the pelvis may turn, rad/s, for the attempt to begin, or its roll to hand the body on. */
const SPIN = 2;

/** Whether the body lies stiller than `tuning` reads its lie at (`settle`). */
const still = (tuning: StepUpTuning, g: GroundReading): boolean =>
  g.velocity.lengthSquared() < tuning.settle.speed * tuning.settle.speed && g.spin < SPIN;

/** The roll and the rise it plays by `tuning`: the roll its body's side takes, the one over the other, and the rise with none. */
export function recipesOf(tuning: StepUpTuning): { readonly whole: Recipe; readonly other: Recipe; readonly rise: Recipe } {
  const rolled = stepUpRecipe(tuning);
  const risen = stepUpRecipe(tuning, ROCK_UP);
  const across = otherSide(rollSide(tuning));
  return {
    whole: derivedRecipe(rolled, "roll", () => ({ ...rolled, rise: [] })),
    other: derivedRecipe(tuning, `roll over ${across}`, () => ({ ...stepUpRecipe({ ...tuning, over: across }), rise: [] })),
    rise: derivedRecipe(risen, "rise", () => ({ ...risen, roll: { back: [], left: [], right: [] } })),
  };
}

/** A part of the attempt: its roll, or its rise. */
type Part = Pick<TechniqueRun, "state" | "phase" | "stage" | "yields" | "end" | "step"> & { begin(): void };

/**
 * **Rock up**: turned onto its front (`rollPart`), then over its hands and knees and back onto its
 * feet (`risePart`), in one attempt. A blocked turn still changes sides, and hands over only once
 * the body is settled on its front.
 */
export function rockUp(own: OwnBody, view: BodyView, fitted: MotorAndGuard, tuning: StepUpTuning): TechniqueRun<Side> {
  const rise = risePart(own, view, fitted, tuning);
  const roll = rollPart(own, view, tuning);
  const state = { turning: false, roll: roll.state, rise: rise.state };
  const active = (): Part => state.turning ? roll : rise;
  return {
    state, get phase() { return active().phase; }, get stage() { return active().stage ?? active().phase; },
    get yields() { return active().yields; },
    admits: (g, side) => side === "left" && g.raw !== "standing" && (FROM.includes(g.raw) || FROM.includes(g.position)) && still(tuning, g),
    reached: (g, to) => to === "standing" && standReady({ down: view.down, ground: g }),
    begin() {
      state.turning = view.ground?.lie !== "front";
      active().begin();
    },
    end: why => active().end(why),
    step(g, senses, control, dt) {
      const result = active().step(g, senses, control, dt);
      if (!state.turning || result !== "done") return result;
      state.turning = false;
      rise.begin();
      return null;
    },
  };
}

/**
 * **The roll**: the roll of the lie it reads at once, the attempt after one that failed over the
 * other side, or after one let go against an object (`obstructed`); lies slack after it and reads
 * again, rolling again where it is not on its front, over the other side where it reads on its back
 * again; and is done once its rolled body has been read on its front, slow enough to rise
 * (`still`), for `REACHED_SECONDS`. It yields only while it lies slack before it has turned the
 * body: a roll's settling and rolling again are its own until it reads on its front.
 */
function rollPart(own: OwnBody, view: BodyView, tuning: StepUpTuning): Part {
  const recipes = recipesOf(tuning);
  const rises = { whole: stagedRise(own, view, recipes.whole), other: stagedRise(own, view, recipes.other) };
  // `flip`: this roll goes over the other side, the last attempt having failed or the last roll
  // having left the body on its back. `rolled`: the roll has begun turning the body.
  const state = {
    entry: "whole" as "whole" | "other",
    flip: false,
    rolled: false,
    ended: null as TechniqueEnd | null,
    elapsed: 0,
    reached: 0,
    rises: { whole: rises.whole.state, other: rises.other.state },
  };
  const finish = (end: TechniqueEnd) => {
    state.ended = end;
    return end;
  };
  return {
    state, get phase() { return rises[state.entry].state.phase; },
    get stage() {
      const now = rises[state.entry].state;
      return `${now.phase} ${now.stage}`;
    },
    get yields() { return state.ended !== null || rises[state.entry].state.phase === "settle" && !state.rolled; },
    begin() {
      state.flip = state.ended === "failed" || state.ended === "timed-out" || state.ended === "obstructed" ? !state.flip : false;
      state.entry = state.flip ? "other" : "whole";
      state.rolled = false;
      state.ended = null;
      state.elapsed = 0;
      state.reached = 0;
      rises[state.entry].beginRolling();
    },
    end(why = "interrupted") { if (state.ended === null) {
      rises[state.entry].end();
      finish(why);
    } },
    step(g, senses, control, dt) {
      if (state.ended !== null) return state.ended;
      state.elapsed += dt;
      if (state.elapsed > LIMIT) {
        rises[state.entry].end();
        return finish("timed-out");
      }
      const settled = rises[state.entry].state.phase === "settle";
      rises[state.entry].step(senses, control, dt);
      // A roll that left the body on its back again has failed: the next one goes over the other side.
      if (settled && state.rolled && rises[state.entry].state.phase === "roll" && rises[state.entry].state.lie === "back") {
        rises[state.entry].end();
        state.flip = !state.flip;
        state.entry = state.flip ? "other" : "whole";
        rises[state.entry].beginRolling();
      }
      // Already on its front at entry, or rolled there: slow enough to rise.
      const now: string = rises[state.entry].state.phase;
      if (now === "roll") state.rolled = true;
      state.reached = now !== "roll" && g.position === "front" && still(tuning, g) ? state.reached + dt : 0;
      if (state.reached + 1e-9 < REACHED_SECONDS) return null;
      rises[state.entry].end();
      return finish("done");
    },
  };
}

/**
 * **The rise**: its stages from the front to the feet, then its climb, the balance's regain
 * (`balanceRegain`), once the feet bear the body (`Recipe.handover`) or its stages are over. One that falls
 * back to lying slack, or onto its back, fails; one longer than a whole attempt (`LIMIT`) times
 * out. It yields only while it lies slack: its climb is its own until the body stands ready or falls.
 */
function risePart(own: OwnBody, view: BodyView, fitted: MotorAndGuard, tuning: StepUpTuning): Part {
  const recipe = recipesOf(tuning).rise;
  const rise = stagedRise(own, view, recipe);
  const motor = carrying(
    fitted.motor.make(own, { seconds: SERVO_SECONDS, posture: fitted.posture, assist: null }),
    ["balance"],
    "rock up",
  );
  const regain = balanceRegain(own, view, motor, fitted.posture, tuning.climb);
  const state = { phase: "rise" as "rise" | "regain", rose: false, ended: null as TechniqueEnd | null, elapsed: 0, handover: 0,
    rise: rise.state, regain: regain.state, motor: motor.state };
  const finish = (end: TechniqueEnd) => {
    state.ended = end;
    return end;
  };
  return {
    state, get phase() { return state.phase === "regain" ? "regain" : rise.state.phase; },
    get stage() { return state.phase === "regain" ? "regain" : `${rise.state.phase} ${rise.state.stage}`; },
    get yields() { return state.ended !== null || rise.state.phase === "settle"; },
    begin() {
      state.phase = "rise";
      state.rose = false;
      state.ended = null;
      state.elapsed = 0;
      state.handover = 0;
      rise.beginRising();
      motor.reset();
    },
    end() { if (state.ended === null) {
      rise.end();
      finish("interrupted");
    } },
    step(g, senses, control, dt) {
      if (state.ended !== null) return state.ended;
      state.elapsed += dt;
      if (state.phase === "rise") {
        if (state.elapsed > LIMIT) {
          rise.end();
          return finish("timed-out");
        }
        // The rise lies slack again once an attempt has failed.
        if (rise.state.phase === "rise") state.rose = true;
        else if (state.rose && rise.state.phase === "settle") {
          rise.end();
          return finish("failed");
        }
        if (rise.state.phase === "rise" && g.raw === "back" && g.height < LOW) {
          rise.end();
          return finish("failed");
        }
        const { handover } = recipe;
        if (handover && rise.state.phase === "rise" && rise.state.stage === recipe.rise.length - 1) {
          const load = g.footLoad.reduce((sum, value) => sum + value, 0);
          const ready = g.onFeet && load >= handover.load && g.upright >= handover.upright
            && g.velocity.lengthSquared() < handover.speed * handover.speed;
          state.handover = ready ? state.handover + dt : 0;
          if (ready && state.handover + 1e-9 >= handover.seconds) rise.end();
        }
        if (rise.state.phase !== "idle") {
          rise.step(senses, control, dt);
          return null;
        }
        // The rise is over: the balance takes the body from the height it was left at.
        regain.begin(g);
        state.phase = "regain";
      }
      const end = regain.step(g, control, dt);
      return end === null ? null : finish(end);
    },
  };
}
