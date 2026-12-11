import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import { Vector3 } from "../../../core/math/vector.ts";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder.js";
import type { Scene } from "@babylonjs/core/scene.js";
import { commandsBody } from "../../../control/body.ts";
import { recordHistory } from "./history.ts";
import type { LabScenario, ScenarioRun } from "./lab-scenario.ts";
import { createPlayer } from "../../../game/lab/player.ts";
import { shoveSound } from "./sound-log.ts";
import { startBalance, type BalanceFrame } from "../../../game/lab/balance-mode.ts";
import { groundDisc } from "./ground-disc.ts";
import { actions, choice, keyHints, legend, readings, slider, type Entry } from "../ui/controls.ts";
import { cos, hypot, sin } from "../../../core/math/real.ts";
import { isRefused } from "../../../core/refusal.ts";

/**
 * **The Balance scenario**: the human on its own feet under the core balance, guard up, walked from
 * the keyboard -- W A S D or the arrows walk, Q and E turn while walking -- and shoved from its
 * controls. The keys are the body's script (`balanceScript`), so they turn it as the locomotion skill turns
 * any body: only while it walks. The readout is the
 * balance's own: its phase, its steps, the centre of mass. On the ground: the centre of mass over
 * it, the capture point, the place the balance holds the centre toward, and the heading. The last
 * ten seconds are recorded (`history.ts`). A shove sounds as a hand on the body (`shoveSound`).
 */

/**
 * How long the recovery has had the body, whether it has let it go, and the help the body is
 * given now with its ceiling, force and moment.
 */
interface RecoveryReading {
  readonly seconds: number;
  readonly released: boolean;
  readonly force: number;
  readonly moment: number;
  readonly forceLimit: number;
  readonly momentLimit: number;
}

/** What the history holds of each step: the readout, and where the marks were. */
interface BalanceMoment {
  readonly frame: BalanceFrame;
  readonly controller: string;
  readonly recovery: RecoveryReading;
  readonly centre: readonly [number, number];
  readonly capture: readonly [number, number];
  readonly place: readonly [number, number];
}
/** Seconds of the balance the page keeps to scrub back through. */
const HISTORY_SECONDS = 10;

const WALK_KEYS: Readonly<Record<string, readonly [forward: number, right: number]>> = {
  KeyW: [1, 0], KeyA: [0, -1], KeyS: [-1, 0], KeyD: [0, 1],
  ArrowUp: [1, 0], ArrowLeft: [0, -1], ArrowDown: [-1, 0], ArrowRight: [0, 1],
};
const TURN_KEYS: Readonly<Record<string, -1 | 1>> = { KeyQ: -1, KeyE: 1 };
/** The letters among `codes`, as their keys are marked. */
const letters = (codes: object): string[] => Object.keys(codes).filter((code) => code.startsWith("Key")).map((code) => code.slice(3));

const PHASE: Readonly<Record<BalanceFrame["phase"], string>> = {
  stand: "Standing", shift: "Shifting its weight", swing: "Swinging a foot",
};

/** The shove's impulses on offer, N s. */
const IMPULSES = [10, 20, 30, 40, 60];
/** Where a shove pushes the chest, degrees to the right of where it faces. */
const SHOVES: readonly Entry<number>[] = [
  { value: 0, name: "Front", title: "Toward where it faces" }, { value: 180, name: "Back", title: "Toward its back" },
  { value: 270, name: "Left", title: "Toward its left" }, { value: 90, name: "Right", title: "Toward its right" },
];
const MARKS = {
  centre: { colour: new Color3(0.95, 0.75, 0.4), name: "centre of mass" },
  capture: { colour: new Color3(0.9, 0.3, 0.25), name: "capture point" },
  place: { colour: new Color3(0.35, 0.65, 0.9), name: "the place it holds the centre toward" },
};

export function balanceScenario(scene: Scene): LabScenario {
  // The marks: the place the balance holds the centre toward, the centre of mass over the ground,
  // the capture point, and a stroke along the heading.
  const placeMark = groundDisc(scene, "lab.place", 0.07, MARKS.place.colour, 0.55, 0.006);
  const centreMark = groundDisc(scene, "lab.centre", 0.045, MARKS.centre.colour, 0.95, 0.008);
  const captureMark = groundDisc(scene, "lab.capture", 0.035, MARKS.capture.colour, 0.95, 0.01);
  const headingMark = MeshBuilder.CreateBox("lab.heading", { width: 0.012, height: 0.002, depth: 0.35 }, scene);
  headingMark.material = centreMark.material;
  // Drawn after the body, over it: the marks sit under the feet, where the skin would hide them.
  for (const mark of [placeMark, centreMark, captureMark, headingMark]) mark.renderingGroupId = 1;

  const shown = readings({
    controller: { name: "Controller" },
    recovery: { name: "Recovery control time", unit: "s" },
    assist: { name: "Delivered help / ceiling", unit: "N; N m" },
    release: { name: "Recovery control" },
    phase: { name: "Doing" }, state: { name: "State" }, strides: { name: "Walking steps" }, recoveries: { name: "Catching steps" },
    speed: { name: "Speed", unit: "m/s" }, height: { name: "Height / goal", unit: "m" }, off: { name: "Off its place", unit: "cm" },
    heading: { name: "Heading" },
  });
  let walkSpeed = 0.3;
  let impulse = 30;
  // The run the controls act on: the latest one started.
  let current: (ScenarioRun & { shove(impulse: number, degrees: number): void }) | null = null;

  return {
    keys: new Set([...Object.keys(WALK_KEYS), ...Object.keys(TURN_KEYS)]),
    panels: {
      controls: [
        keyHints([{ keys: letters(WALK_KEYS), does: "or arrows walk" }, { keys: letters(TURN_KEYS), does: "turn once walking" }]),
        slider("Walk, m/s", {
          least: 0.2,
          most: 8,
          step: 0.1,
          value: () => walkSpeed,
          set: (value) => { walkSpeed = value; },
          shown: (value) => value.toFixed(1),
        }),
        choice("Impulse, N s", IMPULSES.map((value) => ({ value, name: String(value) })), () => impulse, (value) => { impulse = value; }),
        actions("Shove", SHOVES, (degrees) => current?.shove(impulse, degrees)),
      ],
      readout: [shown, legend([MARKS.centre, MARKS.capture, MARKS.place])],
    },
    timelineLabel: `The last ${HISTORY_SECONDS} seconds, one physics step a notch; dragging pauses. Arrow keys step once it has focus.`,
    start({ actor, puppet, changed, clock, heard }) {
      const { world } = actor;
      const { built } = actor.body;
      const shoved = shoveSound(built);
      const balance = startBalance(actor, (segment, impulse, at) => heard(shoved(segment, impulse, at)));
      const capture = new Vector3();
      if (isRefused(balance)) return balance;
      const recovery = { start: null as number | null, seconds: 0, active: false };
      const history = recordHistory(built, puppet, world, HISTORY_SECONDS, (): BalanceMoment => {
        const s = balance.body.commanded.view.balance;
        balance.capturePointToRef(capture);
        const active = !commandsBody(actor.body);
        if (active && !recovery.active) recovery.start = world.time - world.dt;
        if (active && recovery.start !== null) recovery.seconds = world.time - recovery.start;
        recovery.active = active;
        const help = actor.body.assist;
        return {
          frame: balance.frame(),
          controller: String(actor.body.holder),
          recovery: {
            seconds: recovery.seconds,
            released: !active,
            force: help.given.force.length(),
            moment: help.given.moment.length(),
            forceLimit: help.most.force,
            momentLimit: help.most.moment,
          },
          centre: [s.centre.x, s.centre.z],
          capture: [capture.x, capture.z],
          place: [s.place.x, s.place.z],
        };
      });
      const player = createPlayer({ world, recording: history }, changed, clock);
      const run = {
        player,
        recording: () => ({ frames: history.frames, live: history.live() }),
        drive(held: ReadonlySet<string>): void {
          let forward = 0;
          let right = 0;
          let turn = 0;
          for (const code of held) {
            const walk = WALK_KEYS[code];
            if (walk) {
              forward += walk[0];
              right += walk[1];
            }
            turn += TURN_KEYS[code] ?? 0;
          }
          forward = Math.sign(forward);
          right = Math.sign(right);
          // A diagonal walks at the chosen speed, not faster.
          const scale = forward || right ? walkSpeed / hypot(forward, right) : 0;
          balance.orders.forward = forward * scale;
          balance.orders.right = right * scale;
          balance.orders.turn = Math.sign(turn) as -1 | 0 | 1;
        },
        readout(frame: number | null): number | null {
          const moment = history.at(frame ?? history.live());
          if (!moment) return null;
          const f = moment.frame;
          shown.write({
            recovery: moment.recovery.seconds.toFixed(2),
            assist: `${moment.recovery.force.toFixed(1)} / ${moment.recovery.forceLimit.toFixed(1)}; `
              + `${moment.recovery.moment.toFixed(1)} / ${moment.recovery.momentLimit.toFixed(1)}`,
            release: moment.recovery.released ? "Released to host" : "Active",
            controller: moment.controller, phase: PHASE[f.phase], state: f.fallen ? "Down" : "Upright", strides: String(f.strides),
            recoveries: String(f.recoveries), speed: f.speed.toFixed(2), height: `${f.height.toFixed(3)} / ${f.goal.toFixed(3)}`,
            off: (100 * f.off).toFixed(1), heading: `${Math.round(f.heading * 180 / Math.PI)}°`,
          }, f.fallen ? ["state"] : []);
          placeMark.position.x = moment.place[0];
          placeMark.position.z = moment.place[1];
          centreMark.position.x = moment.centre[0];
          centreMark.position.z = moment.centre[1];
          captureMark.position.x = moment.capture[0];
          captureMark.position.z = moment.capture[1];
          headingMark.rotation.y = f.heading;
          headingMark.position.set(moment.centre[0] + 0.175 * sin(f.heading), 0.008, moment.centre[1] + 0.175 * cos(f.heading));
          return f.time;
        },
        // On the balance, the hands stay open.
        closure: () => 0,
        shove(impulse: number, degrees: number): void {
          player.goLive();
          balance.shove(impulse, degrees);
        },
        dispose(): void {
          if (current === run) current = null;
          history.dispose();
          balance.dispose();
        },
      };
      current = run;
      return run;
    },
  };
}
