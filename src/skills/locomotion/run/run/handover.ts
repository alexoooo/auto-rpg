import type { BodyView } from "../../../../control/body.ts";
import { sideOf, type Feet } from "../../../../control/support.ts";
import { atan2, cos, sin } from "../../../../core/math/real.ts";
import { wrap } from "../../../../core/math/turn.ts";
import { otherSide, type Side } from "../../../../core/bodies/bilateral.ts";

/**
 * Changing between the walk and the run as a foot lands, m/s: the run begins once the walk asked
 * is `past` over the run's pace, the body has faced the way asked within `facing` rad for `settled`
 * s, its pelvis's facing taken over the walk's sway (followed with the time constant `sway` s: a
 * walk swings the pelvis round past `facing` at every stride), and its pelvis faces it within
 * `swayed` rad as the foot lands (a run goes where its pelvis faces, and one begun with the body
 * still turning onto it falls), and goes that way no slower than `short` under the run's pace, or
 * under the walk's own pace where the walk's envelope holds it slower, or the walk asked has stood
 * there `top` s with the body facing that way (a walk whose legs cap it under its envelope's pace;
 * a body still turning round has not been capped, and a run begun from it standing falls). It takes
 * over from that foot once its sole bears alone, the other's off the ground: a sole that has only
 * touched down still leaves the body on the other, and a run that swings that other leg drops it.
 * Once it has landed `landings` times, it gives way to the walk once the pace asked has come down `below`
 * under it, and the body's ground speed, across its heading as well
 * as along it, has slowed to the run's pace, its landings braking it until then, or, asked to stand,
 * to a braking step's (`stepBrake`), which would stop it: a run's step braked to a standstill
 * vaults the body up over its sole and lands it behind, where the walk's step stops it on the ground; a walk handed a
 * body going faster than it walks cannot catch it, nor one still going sideways off a run that drifted. A run
 * that gives way at its first landing hands the walk a body just come down from the run's first
 * flight.
 */
export const RUN_SWITCH = {
  past: 0.05, short: 0.1, below: 0.2, top: 2, landings: 2, facing: 0.15, settled: 0.6, sway: 0.5, swayed: 0.2,
} as const;

/**
 * Forward alignment for run entry, rad: numerical heading mismatch is tolerated, while a
 * diagonal or sideways order retains its requested facing and uses the walking stride.
 */
export const RUN_WAY = 0.01;

/** **What the handover remembers**, within the walk and run's memory. */
export interface HandoverMemory {
  /** Whether it runs. */
  running: boolean;
  /** The foot the balance's walk swung at its last step until that sole is on the ground, its landing; null once it is. */
  swinging: Side | null;
  /** The sole the run takes over from, landed, until it bears alone (`RUN_SWITCH`); null when none waits. */
  bearing: Side | null;
  /**
   * How long the walk asked has stood past the run's pace a way it runs (`RUN_WAY`), s; and how
   * long of it the body has faced that way (`RUN_SWITCH.settled`, `RUN_SWITCH.top`).
   */
  capped: number;
  faced: number;
  /**
   * The pelvis's facing over the walk's sway, rad: followed with the time constant
   * `RUN_SWITCH.sway` while the walk asked stands past the run's pace, the pelvis's own until then.
   */
  facing: number;
  /** How many times the run has landed since it began (`RUN_SWITCH.landings`), and the sole that landed last: a sole that
   * touches down again before the other has landed has bounced in its stance, and has not landed. */
  ran: number;
  landed: Side;
}

/** What the handover reads of the run it hands over to. */
interface HandoverSettings {
  /** The walk asked forward past which it runs, m/s (`RunSettings.run`). */
  readonly run: number;
  /** Whether it runs at all: false where the run's envelope holds it no faster than the walk's. */
  readonly may: boolean;
  /** How the run is entered: at a walking landing, or at the first clear lift. */
  readonly entry: "landing" | "first-lift";
  /** A braking step's speed, m/s, which would stop the body (`RunCycleSettings.stepBrake`). */
  readonly stepBrake: number;
  /** How long the body has faced the way asked before the run takes over, s (`RUN_SWITCH.settled` where none is set). */
  readonly settled: number;
}

/** Where the walk goes this step, and the sole the run takes over from (null while it walks on). */
export interface Walking {
  readonly way: number;
  readonly from: Side | null;
}

/**
 * **The handover between the walk and the run** (`RUN_SWITCH`), deciding as a foot lands, by the
 * walk's steps and the cycle's landings, over `memory`:
 * - `fromWalk`, walking: the way the walk goes, toward the way asked while it would run, and the sole
 *   the run takes over from once it may (the optional first-lift entry takes the first clear swinging
 *   foot after facing settles, beginning the cycle on the opposite planted sole; landing entry waits
 *   for a walking landing);
 * - `toWalk`, running, given the sole the cycle landed on: whether the run gives the legs back.
 */
export function handover(
  feet: Feet,
  touching: (view: BodyView, side: Side) => boolean,
  settings: HandoverSettings,
  memory: HandoverMemory,
) {
  /** Whether the way `asked` is one it runs (`RUN_WAY`): along the legs' heading. */
  const runsWay = (asked: readonly [number, number] | null): boolean =>
    asked !== null && Math.abs(atan2(asked[1], asked[0])) <= RUN_WAY;
  return {
    fromWalk(view: BodyView, asked: readonly [number, number] | null, face: number, heading: number, pace: number,
      dt: number): Walking {
      const s = view.legs;
      const v = s.velocity;
      const along = v.x * sin(heading) + v.z * cos(heading);
      const speed = asked ? Math.sqrt(asked[0] * asked[0] + asked[1] * asked[1]) : 0;
      memory.capped = settings.may && runsWay(asked) && speed > settings.run + RUN_SWITCH.past ? memory.capped + dt : 0;
      // A step of the balance's walk ends as its foot lands: the run takes over from that foot. A step
      // whose landing was given up in the air has not landed until its sole is on the ground.
      let landed: Side | null = null;
      if (s.phase === "swing") memory.swinging = s.own ? sideOf(feet, s.own.foot)! : null;
      else if (memory.swinging !== null && touching(view, memory.swinging)) {
        landed = memory.swinging;
        memory.swinging = null;
      }
      // Entering the run, the walk keeps its requested world direction while turning to face it.
      memory.facing = memory.capped > 0 ? memory.facing + wrap(s.facing - memory.facing) * Math.min(1, dt / RUN_SWITCH.sway) : s.facing;
      const way = memory.capped > 0 ? heading + atan2(asked![1], asked![0]) : face;
      const facing = Math.abs(wrap(way - memory.facing)) <= RUN_SWITCH.facing;
      memory.faced = memory.capped > 0 && facing ? memory.faced + dt : 0;
      if (landed && memory.capped > 0 && memory.faced >= settings.settled && Math.abs(wrap(way - s.facing)) <= RUN_SWITCH.swayed
        && (along >= Math.min(settings.run, pace) - RUN_SWITCH.short || memory.faced >= RUN_SWITCH.top)) {
        memory.bearing = landed;
      }
      if (settings.entry === "first-lift" && memory.bearing === null && memory.capped > 0 && memory.faced >= settings.settled
        && Math.abs(wrap(way - s.facing)) <= RUN_SWITCH.swayed && s.phase === "swing" && s.own) {
        const swung = sideOf(feet, s.own.foot);
        if (swung && touching(view, otherSide(swung)) && !touching(view, swung)) memory.bearing = otherSide(swung);
      }
      // A sole that leaves the ground again before it bears alone has not landed; one asked no longer to run waits no more.
      if (memory.bearing !== null && !touching(view, memory.bearing)) {
        memory.swinging = memory.bearing;
        memory.bearing = null;
      }
      if (memory.capped === 0) memory.bearing = null;
      if (memory.bearing === null || touching(view, otherSide(memory.bearing))) return { way, from: null };
      const from = memory.bearing;
      memory.bearing = null;
      return { way, from };
    },
    toWalk(view: BodyView, landed: Side | null, pace: number): boolean {
      const v = view.legs.velocity;
      const landing = landed !== null && landed !== memory.landed;
      if (landing) {
        memory.landed = landed;
        memory.ran += 1;
      }
      return landing && memory.ran >= RUN_SWITCH.landings && pace <= settings.run - RUN_SWITCH.below
        && Math.sqrt(v.x * v.x + v.z * v.z) <= Math.max(settings.run, pace === 0 ? settings.stepBrake : 0);
    },
  };
}
