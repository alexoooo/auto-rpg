import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import type { Scene } from "@babylonjs/core/scene.js";
import type { MindConfig } from "../../../minds/catalog/config.ts";
import { HOLD_AT_OPTION } from "../../../minds/option/options/kinds.ts";
import { isOptionMind } from "../../../minds/option/assembly/config.ts";
import { hypot } from "../../../core/math/real.ts";
import { recordHistory } from "./history.ts";
import type { LabScenario, ScenarioRun } from "./lab-scenario.ts";
import { createPlayer } from "../../../game/lab/player.ts";
import { groundDisc } from "./ground-disc.ts";
import { legend, readings } from "../ui/controls.ts";
import { isRefused } from "../../../core/refusal.ts";

/**
 * **The Reach scenario**: the body alone on the floor, no foe and no orders, its mind deciding for
 * itself; a mind whose objective is reaching a place (`reach-place`, the Walker's) walks there and
 * stands. The place its objective names is marked on the ground, at the reach it holds there
 * from. The readout is what the mind is doing, how far its centre is from the place, its speed and
 * when it first got there. The last 30 seconds are recorded (`history.ts`).
 */

/** Seconds of the run the page keeps to scrub back through. */
const HISTORY_SECONDS = 30;

const MARKS = {
  place: { colour: new Color3(0.35, 0.8, 0.45), name: "the place its objective names" },
  centre: { colour: new Color3(0.95, 0.75, 0.4), name: "centre of mass" },
};

/** A place on the ground and how near it counts as there, m. */
interface Place {
  readonly x: number;
  readonly z: number;
  readonly within: number
}

/**
 * The place `mind`'s objective names, if it is one of reaching a place (`reach-place` in its
 * chooser's objective slot), at the reach its holding at a place holds there (`hold-at-place`).
 */
function placeOf(mind: MindConfig): Place | null {
  if (!isOptionMind(mind)) return null;
  const objective = "objective" in mind.chooser ? mind.chooser.objective : null;
  if (objective?.kind !== "reach-place") return null;
  const holdAt = mind.options?.find((option) => option.kind === "hold-at-place");
  return { x: objective.x, z: objective.z, within: holdAt?.within ?? HOLD_AT_OPTION.defaults.within };
}

/** What the history holds of each step. */
interface ReachMoment {
  readonly time: number;
  readonly doing: string;
  readonly down: boolean;
  readonly centre: readonly [number, number];
  readonly speed: number;
  readonly reached: number | null;
}

export function reachScenario(scene: Scene): LabScenario {
  const centreMark = groundDisc(scene, "lab.reach.centre", 0.045, MARKS.centre.colour, 0.95, 0.008);
  centreMark.renderingGroupId = 1;
  const shown = readings({
    doing: { name: "Doing" }, state: { name: "State" }, off: { name: "From the place", unit: "m" },
    speed: { name: "Speed", unit: "m/s" }, reached: { name: "There at", unit: "s" },
  });
  // The mind the body plays, as the shell last chose it (`mind`): where its objective's place is read from.
  let played: MindConfig | null = null;
  return {
    keys: new Set(),
    panels: { readout: [shown, legend([MARKS.place, MARKS.centre])] },
    timelineLabel: `The last ${HISTORY_SECONDS} seconds, one physics step a notch; dragging pauses.`,
    mind(chosen) {
      played = chosen;
      return chosen;
    },
    start({ actor, puppet, changed, clock }) {
      const { world } = actor;
      const body = actor.body;
      const place = played ? placeOf(played) : null;
      const mind = actor.drive();
      if (isRefused(mind)) return mind;
      const placeMark = place ? groundDisc(scene, "lab.reach.place", place.within, MARKS.place.colour, 0.5, 0.006) : null;
      if (placeMark && place) {
        placeMark.position.x = place.x;
        placeMark.position.z = place.z;
        placeMark.renderingGroupId = 1;
      }
      let reached: number | null = null;
      const history = recordHistory(body.built, puppet, world, HISTORY_SECONDS, (): ReachMoment => {
        const balance = body.commanded.view.balance;
        const centre = balance.centre;
        if (place && reached === null && hypot(place.x - centre.x, place.z - centre.z) <= place.within) reached = world.time;
        return { time: world.time, doing: mind.report.engagement?.phase ?? "—", down: body.down, centre: [centre.x, centre.z],
          speed: hypot(balance.velocity.x, balance.velocity.z), reached };
      });
      const player = createPlayer({ world, recording: history }, changed, clock);
      const run: ScenarioRun = {
        player,
        recording: () => ({ frames: history.frames, live: history.live() }),
        drive() {},
        readout(frame: number | null): number | null {
          const moment = history.at(frame ?? history.live());
          if (!moment) return null;
          const off = place ? hypot(place.x - moment.centre[0], place.z - moment.centre[1]) : null;
          shown.write({
            doing: moment.doing,
            state: moment.down ? "Down" : "Upright",
            off: off === null ? "no place" : off.toFixed(2),
            speed: moment.speed.toFixed(2),
            reached: moment.reached === null ? "not yet" : moment.reached.toFixed(2),
          }, moment.down ? ["state"] : []);
          centreMark.position.x = moment.centre[0];
          centreMark.position.z = moment.centre[1];
          return moment.time;
        },
        closure: () => 0,
        dispose(): void {
          history.dispose();
          placeMark?.material?.dispose();
          placeMark?.dispose();
          actor.dispose();
        },
      };
      return run;
    },
  };
}
