import type { LegsDrive, Locomotion } from "../../framework/locomotion-part.ts";
import type { BodyView } from "../../../control/body.ts";
import { cos, hypot, sin } from "../../../core/math/real.ts";
import { envelopePace, type WalkEnvelope } from "../../../control/balance/walk-envelope.ts";
import { ALL_MET, FIELD_BIT, fieldsOf, maskOf, type LegsGoal, type GaitName } from "../../framework/skill.ts";

/** **A gait of Move**: its name (`Gait.name`) and the walk it walks by. Two gaits may share one walk. */
export interface MoveGait {
  readonly name: GaitName;
  readonly legs: Locomotion;
}

/** `walk`, no faster than `envelope` holds that way (`envelopePace`); as it is where `envelope` states no limits. */
function within(walk: readonly [number, number] | null, envelope: WalkEnvelope | null | undefined): readonly [number, number] | null {
  if (!walk || !envelope) return walk;
  const speed = hypot(walk[0], walk[1]);
  const most = envelopePace(envelope, walk[0], walk[1]);
  return speed > most ? [walk[0] * most / speed, walk[1] * most / speed] : walk;
}

/** Whether `envelope` holds the body's ground speed, read in the frame of `heading`: true where it states no limits. */
function holds(envelope: WalkEnvelope | null | undefined, view: BodyView, heading: number): boolean {
  if (!envelope) return true;
  const v = view.legs.velocity;
  const forward = v.x * sin(heading) + v.z * cos(heading);
  const right = v.x * cos(heading) - v.z * sin(heading);
  return hypot(forward, right) <= envelopePace(envelope, forward, right);
}

/** How slow the body goes, m/s, for a gait that holds its stop (`Locomotion.holdsStop`) to give up the legs. */
const STILL = 0.1;

/** Whether the body goes no faster than `STILL`. */
function still(view: BodyView): boolean {
  const v = view.legs.velocity;
  return hypot(v.x, v.z) < STILL;
}

/**
 * **Move**: a locomotion skill (`Locomotion`) that walks by one of `gaits`: the one a legs goal
 * names (`LegsGoal.gait`) where it has it, else `otherwise`. The gait changes only between steps
 * (the balance standing or shifting its weight, and taking no step of its own) with the body going
 * no faster than the one it changes to holds (`holds` its envelope), and the one it changes to
 * takes the body up as it is, moving, by the heading the one before walked by
 * (`Locomotion.resume`); the first is not resumed, since none has driven the body. While another
 * gait is wanted, a gait that drives the legs itself (`LegsDrive`) is asked to stand, and gives
 * them back to the balance at its next step, still moving; the balance's walk is then asked no
 * faster than the gait wanted holds (`within` its envelope), and the gait changes between its
 * steps, on the move. Two gaits of one walk change at once. Before the body's first step, and as
 * it is resumed, it walks by `otherwise`. A gait that holds its stop (`Locomotion.holdsStop`), asked
 * to stand, keeps the legs until the body is still (`still`), whichever gait is wanted. Its envelope,
 * which minds plan by, and its arms are the gait's it walks by; it says the limits of each of its
 * gaits (`limitsOf`).
 */
export function move(gaits: readonly MoveGait[], otherwise: number): Locomotion {
  const wanted = (named?: GaitName): number => {
    const asked = named === undefined ? -1 : gaits.findIndex((gait) => gait.name === named);
    return asked >= 0 ? asked : otherwise;
  };
  const memory = { chosen: false, gait: otherwise, wants: otherwise, driven: false, unmet: { ...ALL_MET } };
  const walks = [...new Set(gaits.map((gait) => gait.legs))];
  /** What each gait's legs say they leave undone (`Locomotion.leaves`), but its gait by name, which Move meets. */
  const leaves = gaits.map((gait) => Object.freeze(gait.legs.leaves.filter((field) => field !== "gait")));
  const state = { gaits: walks.map((walk) => walk.state), choice: memory };
  const now = (): Locomotion => gaits[memory.gait]!.legs;
  /** Whether the gait now is the one wanted, changing to it between steps if not: false while a gait that drives the legs has them. */
  const choose = (view: BodyView, named: GaitName | undefined, stands: boolean): boolean => {
    const s = view.legs;
    const wants = memory.wants = wanted(named);
    if (!memory.chosen) {
      memory.chosen = true;
      memory.gait = wants;
      return true;
    }
    if (wants === memory.gait) return true;
    if (gaits[wants]!.legs.state === now().state) {
      memory.gait = wants;
      return true;
    }
    if (stands && now().holdsStop === true && !still(view)) return false;
    const heading = now().heading;
    if (memory.driven || s.own || (s.phase !== "stand" && s.phase !== "shift") || !holds(gaits[wants]!.legs.envelope, view, heading)) {
      return false;
    }
    memory.gait = wants;
    now().resume(view, heading);
    return true;
  };
  /**
   * What of `goal` the gait walked by left undone, as `drive` it gave: its gait by name Move's to
   * meet, a gait by name not the one walked by, and a walk slowed while the gait changes.
   */
  const report = (goal: LegsGoal, drive: LegsDrive, chosen: boolean): LegsDrive => {
    const inner = now().unmet;
    const unmet = memory.unmet;
    unmet.fields = fieldsOf(maskOf(inner.fields) & ~FIELD_BIT.gait
      | (goal.gait !== undefined && gaits[memory.gait]!.name !== goal.gait ? FIELD_BIT.gait : 0)
      | (!chosen && goal.walk ? FIELD_BIT.walk : 0));
    unmet.centre = inner.centre;
    unmet.height = inner.height;
    return drive;
  };
  return {
    state,
    supports: Object.freeze([...new Set(walks.flatMap(walk => walk.supports))]),
    get lower() { return now().lower; },
    get envelope() { return now().envelope; },
    get turnsOnto() { return now().turnsOnto; },
    get stops() { return now().stops; },
    get slows() { return now().slows; },
    get heading() { return now().heading; },
    get pace() { return now().pace; },
    get reference() { return now().reference; },
    get placed() { return now().placed; },
    get unmet() { return memory.unmet; },
    get leaves() { return leaves[memory.gait]!; },
    // Legs that go by gaits by name of their own say which they go by, and each one's limits.
    get gait() { return now().gait ?? gaits[memory.gait]!.name; },
    gaits: Object.freeze(gaits.map((one) => one.name)),
    limitsOf: (name) => {
      const legs = gaits.find((one) => one.name === name)?.legs;
      return legs ? legs.limitsOf(name) ?? legs : null;
    },
    resume(view) {
      memory.chosen = true;
      memory.gait = memory.wants = otherwise;
      memory.driven = false;
      memory.unmet.fields = ALL_MET.fields;
      memory.unmet.centre = 0;
      memory.unmet.height = 0;
      now().resume(view);
    },
    goal(view, goal, dt) {
      if (goal.footing) {
        choose(view, goal.gait, false);
        memory.driven = false;
        return report(goal, now().goal(view, goal, dt), true);
      }
      // Not yet the gait wanted: one driving the legs stands, giving them back to the balance, whose
      // walk goes no faster than the one wanted holds.
      const chosen = choose(view, goal.gait, !goal.walk);
      const asked = chosen ? goal : { ...goal, walk: memory.driven ? null : within(goal.walk, gaits[memory.wants]!.legs.envelope) };
      const drive = now().goal(view, asked, dt);
      memory.driven = drive.kind === "drive";
      return report(goal, drive, chosen);
    },
  };
}
