import { describeMind } from "../../../minds/catalog/catalog.ts";
import { isRefused } from "../../../core/refusal.ts";
import { isSeed } from "../../../core/math/random.ts";
import type { BodySpec } from "../../../core/bodies/spec/body.ts";
import { solidGeometry } from "../render/solid-geometry.ts";
import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import type { Scene } from "@babylonjs/core/scene.js";
import type { AssetContainer } from "@babylonjs/core/assetContainer.js";
import type { LabScenario, LabShell } from "./lab-scenario.ts";
import { GROUND_RISES, type GroundRise, type LabAddress } from "../../../game/lab/scenarios.ts";
import { labAddress } from "../setup.ts";
import { groundShove, ROUND_FALLS, startGround, STAND_CHECK } from "../../../game/lab/ground-mode.ts";
import { GROUND_POSTURES, groundPlacement, groundPostures } from "../../../game/lab/ground-starts.ts";
import { TECHNIQUES } from "../../registration/techniques.ts";
import { isWayUp, type TechniqueName, type TechniquePart } from "../../../skills/recovery/shared/technique.ts";
import { deepFreeze } from "../../../core/state.ts";
import { partLookup } from "../../catalog.ts";
import { GAME } from "../../catalog.ts";
import type { MindConfig } from "../../../minds/catalog/config.ts";
import type { ConfigFor } from "../../../parts/lookup.ts";
import { recordHistory } from "./history.ts";
import { createPlayer } from "../../../game/lab/player.ts";
import { shoveSound } from "./sound-log.ts";
import { loadoutSpecChecked } from "../../../game/lab/loadout.ts";
import { drawBody } from "../render/body-shapes.ts";
import { followBody, puppetBody } from "../render/puppet.ts";
import { action, choice, following, menu, note, quantity, readings, slider, toggle, when } from "../ui/controls.ts";
import { GROUND_LEVELS } from "../../../game/lab/ground-environment.ts";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder.js";
import type { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import { sceneModel } from "../render/asset-cache.ts";
import { loadArtAssets } from "../render/art-assets.ts";
import { assembleCryptKit } from "../environment/crypt-kit.ts";
import "@babylonjs/loaders/glTF/2.0/glTFLoader.js";

/** Seconds of the run the page keeps to scrub back through. */
const HISTORY_SECONDS = 35;

/** The Lab's stock stand-up route, in the order offered to the mind. */
const STAND_UP: readonly ConfigFor<"technique">[] = deepFreeze([
  { kind: "staged-roll" }, { kind: "staged-down" }, { kind: "sit-back" }, { kind: "front-sit-back" },
]);

/** What each way of getting up is called in the menu. */
const RISES: Readonly<Record<GroundRise, string>> = { mind: "As its mind says", "stand-up": "Stand up, as the game" };

/** The selected controller publishes its recovery selection and owns rewriting that selection. */
const recoveryOf = (mind: MindConfig, spec: BodySpec) => describeMind(GAME, spec, mind)?.recovery;
const rises = (mind: MindConfig, spec: BodySpec): boolean => recoveryOf(mind, spec) !== undefined;

/** The ways up `rise` names, or `drive`'s alone: the game's Stand up's, or `own`. */
function techniquesBy(
  own: readonly ConfigFor<"technique">[],
  rise: GroundRise,
  drive: LabAddress["ground"]["drive"],
): readonly ConfigFor<"technique">[] {
  if (drive !== "mind") return [{ kind: drive }];
  switch (rise) {
    case "stand-up": return STAND_UP;
    case "mind": return own;
    default: {
      const never: never = rise;
      throw new Error(`unknown rise ${String(never)}`);
    }
  }
}

/** What the scenario's notes read of the frame shown: the run's ground history (`groundMeter`). */
interface ShownHistory {
  readonly trail: readonly { readonly at: number; readonly position: string; readonly controller: string }[];
  readonly attempts: readonly { readonly controller: string; readonly end: string; readonly seconds: number }[];
  readonly phases: Readonly<Record<string, number>>;
}

/**
 * **The Stand-up scenario**: a body shoved, dropped or placed on the ground, or put through a round
 * of the stand-up target's falls (sixteen ways round, one after another, each once it stands
 * again), getting up by the game's Stand up or another way, or a technique alone. Every stand is
 * verified as the target verifies it (`STAND_CHECK`: quiet, upright and on both feet, then holding
 * and a short walk); the readout is the time from its recovery's takeover to that, the round's
 * totals, and the ground history (`ground-meter.ts`). The rising bed runs the same mode
 * (`research/skills/recovery/rising-bed.mjs`).
 */
export function groundScenario(scene: Scene, shell: LabShell): LabScenario {
  let kit: Promise<AssetContainer> | null = null;
  let address = labAddress("?scenario=ground");
  let fault = "";
  let current: { shove(): void } | null = null;
  let shown: ShownHistory | null = null;
  const trail = note(() => shown?.trail.slice(-12).map(t => `${t.at.toFixed(2)} s: ${t.position} — ${t.controller}`).join("\n") ?? "");
  const attempts = note(() => shown?.attempts.map(a => `${a.controller}: ${a.end}, ${a.seconds.toFixed(2)} s`).join("\n") ?? "");
  const phases = note(() => {
    if (!shown) return "";
    return Object.entries(shown.phases).map(([controller, seconds]) => `${controller}: ${seconds.toFixed(2)} s`).join("; ");
  });
  const preview = (): BodySpec | null => {
    const spec = loadoutSpecChecked(address);
    return isRefused(spec) ? null : spec;
  };
  const canRise = (): boolean => {
    const spec = preview();
    return spec !== null && rises(address.mind, spec);
  };
  const postures = (): readonly (typeof GROUND_POSTURES)[number][] => {
    const spec = preview();
    return spec ? groundPostures(spec) : [];
  };
  const fittingTechniques = () => {
    const spec = preview();
    return spec ? Object.entries(TECHNIQUES as Readonly<Record<string, TechniquePart>>)
      .filter(([, technique]) => isWayUp(technique) && technique.fits(spec, technique.defaults, partLookup) === null) : [];
  };
  const change = (ground: Partial<LabAddress["ground"]>) => shell.load({ ...address, ground: { ...address.ground, ...ground } });
  const meter = readings({
    position: { name: "Position" },
    doing: { name: "Controller" },
    level: { name: "Fall environment" },
    seconds: { name: "Time down", unit: "s" },
    check: { name: "Stand check" },
    verified: { name: "Up and quiet", unit: "s from takeover" },
    round: { name: "Round" },
    handback: { name: "Time to hand-back", unit: "s" },
    hands: { name: "Hand loads", unit: "body weight" },
    feet: { name: "Foot loads", unit: "body weight" },
    steadiness: { name: "Steadiness", unit: "%" },
    assist: { name: "Peak help", unit: "N / N m" },
    impulse: { name: "Total help", unit: "N s / N m s" },
    totals: { name: "Falls / stood / median / worst" },
    status: { name: "Run" },
  });
  return {
    keys: new Set(),
    // A mind that names its ways up gets up by those the address chooses (`withWaysUp`); any other, as it says.
    mind: (chosen, next, spec) => {
      const recovery = recoveryOf(chosen, spec);
      return recovery ? recovery.replace(techniquesBy(recovery.techniques, next.ground.rise, next.ground.drive)) : chosen;
    },
    placement(spec, next) {
      address = next;
      shown = null;
      fault = "";
      const start = groundPlacement(spec, next);
      if (isRefused(start)) fault = start.refused;
      return start;
    },
    panels: {
      scenario: [
        choice("Fall environment",
          Object.entries(GROUND_LEVELS).map(([value, definition]) => ({
            value: value as keyof typeof GROUND_LEVELS,
            name: definition.label,
          })),
          () => address.ground.level, level => change({ level })),
        choice("Start",
          (["shoved", "dropped", "placed", "round"] as const).map(value => ({
            value,
            name: value === "round" ? `round of ${ROUND_FALLS}` : value,
          })),
          () => address.ground.start, start => change({ start })),
        quantity("Seed", 1, isSeed, () => address.seed,
          seed => shell.load({ ...address, seed })),
        when(() => address.ground.start === "placed", following(() => address.model, () => menu("Posture",
          postures().map(value => ({ value, name: value })), () => address.ground.posture, posture => change({ posture })))),
        when(() => address.ground.start === "shoved", slider("Shove direction", {
          least: 0,
          most: 360,
          step: 5,
          value: () => groundShove(address).degrees,
          set: degrees => change({ degrees }),
          shown: value => value.toFixed(1),
        })),
        when(() => address.ground.start === "shoved", slider("Shove impulse, N s", {
          least: 40,
          most: 90,
          step: 1,
          value: () => groundShove(address).impulse,
          set: impulse => change({ impulse }),
          shown: value => value.toFixed(1),
        })),
        when(() => address.ground.start === "shoved", action("Draw shove from seed", () => change({ degrees: null, impulse: null }))),
        // A mind that names no ways up gets up only as it says.
        following(() => `${address.model} ${canRise()}`, (key) => menu("Gets up by", key.endsWith("true") ? [
          ...GROUND_RISES.map((rise) => ({ value: `rise:${rise}`, name: RISES[rise] })),
          ...fittingTechniques().map(([value, spec]) => ({ value: `alone:${value}`, name: `${spec.label} alone` }))]
          : [{ value: "rise:mind", name: RISES.mind }],
        () => !canRise() ? "rise:mind" : address.ground.drive === "mind" ? `rise:${address.ground.rise}` : `alone:${address.ground.drive}`,
        value => value.startsWith("rise:")
          ? change({ drive: "mind", rise: value.slice(5) as GroundRise })
          : change({ drive: value.slice(6) as TechniqueName }))),
        choice("Foe", ([0, 1, 2, 4] as const).map(value => ({ value, name: value === 0 ? "None" : `${value} m` })),
          () => address.ground.foe, foe => change({ foe })),
        toggle("Gusts", () => address.ground.gusts, () => change({ gusts: !address.ground.gusts })),
        note(() => fault),
      ],
      controls: [action("Next seed", () => shell.load({ ...address, seed: (address.seed + 1) >>> 0 })),
        when(() => address.ground.start !== "round", action("Shove again", () => current?.shove()))],
      readout: [meter, trail, attempts, phases],
    },
    timelineLabel: `The last ${HISTORY_SECONDS} seconds, one physics step per notch.`,
    start({ actor, puppet, address: next, changed, clock, heard, hears }) {
      address = next;
      const sound = shoveSound(actor.body.built);
      const session = startGround(actor, next, { pushed: (part, impulse, at) => heard(sound(part, impulse, at)), hears });
      if (isRefused(session)) return session;
      const physical = solidGeometry(scene, session.environment.solids);
      const unregisterPhysical = shell.profile.register("tactical", physical);
      const registrations: (() => void)[] = [];
      const obstacles: Mesh[] = [];
      const obstacleMaterial = new StandardMaterial("ground.obstacle", scene);
      obstacleMaterial.diffuseColor.set(.5, .47, .42);
      let closed = false;
      if (session.environment.placements.length) {
        kit ??= loadArtAssets().then(art => sceneModel(art.model("crypt-kit/kit.glb"), scene)).then(container => {
          for (const mesh of container.meshes) mesh.setEnabled(false);
          container.addAllToScene();
          return container;
        });
        void kit.then(container => {
          if (closed) return;
          for (const mesh of assembleCryptKit(container, session.environment.placements, { merge: false })) {
            mesh.material = obstacleMaterial;
            obstacles.push(mesh);
            registrations.push(shell.profile.register("world", { setEnabled(on) { mesh.setEnabled(on); } }));
          }
        }).catch(error => { if (!closed) { fault = `Obstacle art unavailable: ${String(error)}`; } });
      } else for (const solid of session.environment.solids) {
        if (solid.kind !== "box") throw new Error("ground wall visual requires a box");
        const mesh = MeshBuilder.CreateBox(solid.name, { width: solid.size[0], height: solid.size[1], depth: solid.size[2] }, scene);
        mesh.position.set(solid.centre[0], solid.centre[1], solid.centre[2]);
        mesh.rotation.y = solid.turn ?? 0;
        mesh.material = obstacleMaterial;
        obstacles.push(mesh);
        registrations.push(shell.profile.register("world", { setEnabled(on) { mesh.setEnabled(on); } }));
      }
      const foe = session.dummy ? session.dummy.fighter.built : null;
      const foePuppet = foe ? puppetBody(foe.spec, scene) : null;
      const foeFollows = foe && foePuppet ? followBody(foePuppet, foe, actor.world) : null;
      const dummy = foePuppet ? drawBody(foePuppet, scene, new Color3(.75, .45, .25)) : null;
      const history = recordHistory(actor.body.built, puppet, actor.world, HISTORY_SECONDS, () => session.frame());
      const foeHistory = foe && foePuppet ? recordHistory(foe, foePuppet, actor.world, HISTORY_SECONDS, () => null) : null;
      const recording = { live: history.live, show(frame: number) {
        history.show(frame);
        foeHistory?.show(frame);
      } };
      const player = createPlayer({ world: actor.world, recording }, changed, clock);
      const run = {
        player, recording: () => ({ frames: history.frames, live: history.live() }), drive() {}, closure: () => 0,
        shove() {
          player.goLive();
          session.shove();
        },
        readout(frame: number | null) {
          const now = history.at(frame ?? history.live());
          shown = now;
          if (!now) return null;
          const loads = now.loads;
          const summary = now.summary;
          const seconds = (v: number | null) => v === null ? "—" : v.toFixed(2);
          const load = (name: string) => loads[name]?.toFixed(2) ?? "—";
          const round = now.round
            ? `${now.round.falls} of ${now.round.of}: stood ${now.round.stood}, within ${STAND_CHECK.within} s ${now.round.within}, `
              + `median ${seconds(now.round.median)} s (a failure at ${STAND_CHECK.cap} s)`
            : "—";
          meter.write({
            level: GROUND_LEVELS[now.level].label,
            position: now.position,
            doing: now.controller,
            seconds: now.seconds.toFixed(2),
            check: now.check.stage,
            verified: seconds(now.check.verified),
            round,
            handback: seconds(now.handback),
            hands: `${load("hand.left")} / ${load("hand.right")}`,
            feet: `${load("foot.left")} / ${load("foot.right")}`,
            steadiness: String(now.steadiness),
            assist: `${now.assist.forcePeak.toFixed(2)} / ${now.assist.momentPeak.toFixed(2)}`,
            impulse: `${now.assist.forceImpulse.toFixed(2)} / ${now.assist.momentImpulse.toFixed(2)}`,
            totals: `${summary.falls} / ${summary.stood} / ${seconds(summary.median)} s / ${seconds(summary.worst)} s`,
            status: now.status,
          });
          if (now.status !== "running" && frame === null) player.setPaused(true);
          trail.refresh();
          attempts.refresh();
          phases.refresh();
          return now.time;
        },
        dispose() {
          closed = true;
          unregisterPhysical();
          physical.dispose();
          for (const unregister of registrations) unregister();
          for (const mesh of obstacles) mesh.dispose(false, false);
          obstacleMaterial.dispose();
          if (current === run) current = null;
          history.dispose();
          foeHistory?.dispose();
          dummy?.dispose();
          foeFollows?.dispose();
          foePuppet?.dispose();
          session.dispose();
        },
      };
      current = run;
      return run;
    },
  };
}
