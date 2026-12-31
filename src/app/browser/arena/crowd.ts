import "@babylonjs/core/Culling/ray.js";
import { unhookConsole } from "../console-hook.ts";
import { Engine } from "@babylonjs/core/Engines/engine.js";
import { Quaternion, Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import type { ScreenContext } from "../ui/screen.ts";
import { need as find } from "../dom.ts";
import { MENU_HREF } from "../../../game/route.ts";
import { wornBy } from "../../../game/appearance/models.ts";
import { readDrawing } from "../render/draw-budget.ts";
import { dresserFor } from "../render/dress.ts";
import { DrawnFighter } from "../render/drawn-fighter.ts";
import { ContactShade } from "../render/contact-shade.ts";
import { LIFE_BAR, LifeBars } from "../render/life-bars.ts";
import { warmScene } from "../render/ready.ts";
import { cameraControls } from "../ui/camera-controls.ts";
import type { Control } from "../ui/controls.ts";
import { frameMeter } from "../ui/frame-meter.ts";
import { GameHud, settingsRow } from "../ui/game-hud.ts";
import { PlaybackSpeed } from "../ui/playback-speed.ts";
import { cameraChoices } from "../ui/view-controls.ts";
import { openWorld, readPlayback, type Between } from "../worker/client.ts";
import type { TeamCard } from "../../worker/stage.ts";
import { buildArena } from "./scene.ts";
import { arenaCameraRig, type ArenaSubjects } from "./camera.ts";
import { readArenaView } from "./view.ts";
import { ARENA_SIDES } from "./sides.ts";
import { endingText } from "../../../game/arena/end-rule.ts";
import { isRefused } from "../../../core/refusal.ts";
import { fighterBody, fighterModel } from "../../../game/fighter.ts";
import { crowdFight } from "../game.ts";
import { ARENA_SEATS as SIDES, bySeat, type ArenaSeat as Side } from "../../../game/arena/seat.ts";
import { damageFlashes } from "../render/damage-flashes.ts";
import { isSeed } from "../../../core/math/random.ts";

/** How long the bodies go on moving once the verdict is given, s. */
const AFTERMATH_SECONDS = 3;
/** How high over the floor the camera looks, m, set by eye: low, so that the nearest bodies and their bars clear the frame's foot. */
const LOOK_HEIGHT = .6;

/**
 * **The crowd fight's screen** (`?play=crowd`, `&seed=` its bout's seed): the crowd fight
 * (`crowdFight`) played in the arena from its first step, under the game's HUD (`GameHud`): each
 * side's bars in its column, a bar for each body, and the verdict on the strip. The world steps
 * in a worker (`openWorld`, `src/app/worker/`): the page draws a puppet of each body between two
 * steps it holds, played as its address says (`readPlayback`), so it keeps its frame rate when the
 * world cannot keep real time and the fight plays in slow motion. The camera frames the two sides'
 * middles and orbits as the arena's does.
 */
export async function bootCrowd(context: ScreenContext): Promise<void> {
  const need = <T extends HTMLElement>(id: string): T => find<T>(id, context.root);
  const seed = Number(new URLSearchParams(context.address.search).get("seed") ?? 0);
  const recipe = crowdFight(isSeed(seed) ? seed : 0);
  const canvas = need<HTMLCanvasElement>("stage");
  const strip = need("crowd-strip");
  const resume = need<HTMLButtonElement>("crowd-resume");
  need<HTMLButtonElement>("crowd-menu").addEventListener("click", () => context.navigate(MENU_HREF));
  const engine = new Engine(canvas, true, { stencil: true, antialias: true });
  context.own(() => {
    engine.stopRenderLoop();
    engine.dispose();
  });
  // The worker builds the world while the page builds the scene.
  const speed = new PlaybackSpeed();
  const playback = readPlayback(location.search, speed);
  const opening = openWorld<TeamCard>({ kind: "team", start: { recipe, aftermath: AFTERMATH_SECONDS } }, context.signal, playback);
  context.own(() => void opening.then((link) => link.dispose(), () => { /* A world that failed to open has no worker left. */ }));
  const arena = buildArena(engine, context.signal, readDrawing(context.address.search, "adaptive"));
  const { scene, camera, shadows } = arena;
  context.own(() => scene.dispose());
  await arena.setLevel("open");
  // A line's fighters may differ: each body has its own spec, and each model its dresser.
  const specs = bySeat((side) => recipe[side].map((fighter) => {
    const made = fighterBody(fighter);
    if (isRefused(made)) throw new Error(made.refused);
    return made.spec;
  }));
  const models = [...new Set(SIDES.flatMap((side) => recipe[side].map(fighterModel)))];
  const dressers = new Map(await Promise.all(models.map(async (model) => [model, await dresserFor(model, scene)] as const)));
  const link = await opening;
  context.signal.throwIfAborted();
  const flashes = damageFlashes(scene, new Map(link.roster.map(({ id, card }) => [id, ARENA_SIDES[card.side].colour])));
  context.own(flashes.dispose);

  const unitBars = new LifeBars(scene, LIFE_BAR.crowd);
  const shade = new ContactShade(scene);
  context.own(() => {
    unitBars.dispose();
    shade.dispose();
  });
  const bodies = link.roster.map(({ segments, card: { side, index } }, k) => {
    const drawn = new DrawnFighter({ scene, shade, bars: unitBars }, { spec: specs[side][index]!, segments, offset: link.offsets[k]!,
      newest: link.newest, dress: dressers.get(fighterModel(recipe[side][index]!))!, wears: wornBy(recipe[side][index]!.character, k),
      colour: ARENA_SIDES[side].colour });
    for (const mesh of drawn.meshes) shadows.addShadowCaster(mesh);
    context.own(() => drawn.dispose());
    return { side, drawn };
  });

  // The camera frames each side's middle as the arena's frames each fighter.
  const middle = (side: Side) => {
    const at = new Vector3();
    const still = Quaternion.Identity();
    return { get position() {
      at.setAll(0);
      let n = 0;
      for (const { side: on, drawn } of bodies) if (on === side && !drawn.out) {
        at.addInPlace(drawn.centre);
        n++;
      }
      return n ? at.scaleInPlace(1 / n) : at;
    }, rotation: still, rest: still };
  };
  const subjects: ArenaSubjects = { left: middle("left"), right: middle("right") };
  // A crowd is watched with the Free camera: Side holds two fighters in its frame, not two crowds.
  let view = readArenaView("?camera=free", null);
  const rig = arenaCameraRig(camera, view, LOOK_HEIGHT);
  const viewFields: Control[] = [];
  viewFields.push(...cameraChoices(() => view, (patch) => {
    view = { ...view, ...patch };
    rig.choose(view);
    for (const control of viewFields) control.refresh();
  }, ["free", "isometric"]));
  cameraControls(canvas, { signal: context.signal, enabled: () => true, camera: rig });

  // A bar for each body, in its line's order, its side's colour, in its side's column.
  const teamColumn = (side: Side): HTMLElement => {
    const column = document.createElement("div");
    column.className = "crowd-team";
    column.dataset.side = side;
    return column;
  };
  const teams = { left: teamColumn("left"), right: teamColumn("right") };
  const bars = link.roster.map(({ card: { side, index } }) => {
    const row = document.createElement("div");
    const fill = document.createElement("span");
    row.className = "crowd-bar";
    row.title = `${ARENA_SIDES[side].label} ${index + 1}`;
    fill.style.background = ARENA_SIDES[side].colour;
    row.append(fill);
    teams[side].append(row);
    return fill;
  });
  const meter = frameMeter(engine, speed, context.signal);
  const hud = new GameHud(need("crowd-hud"), {
    left: [teams.left],
    right: [teams.right],
    meter: meter.element,
    settings: [
      ...viewFields.map((control) => control.element),
      settingsRow("Audio", context.music.control),
      settingsRow("Seed", need("crowd-seed")),
    ],
    strips: [strip],
    signal: context.signal,
  });
  need("crowd-seed").textContent = String(isSeed(seed) ? seed : 0);

  // The pause, and the end: the strip carries both.
  let paused = false;
  let decided: number | null = null;
  const setPaused = (value: boolean) => {
    paused = value && decided === null;
    hud.showPaused(paused);
    strip.hidden = !paused && decided === null;
  };
  hud.pauseButton.addEventListener("click", () => {
    hud.pauseButton.blur();
    setPaused(!paused);
  });
  resume.addEventListener("click", () => setPaused(false));
  window.addEventListener("keydown", (event) => {
    if (event.code !== "Escape" && event.code !== "Space") return;
    if (event.target instanceof HTMLElement && event.target.matches("input, select, textarea")) return;
    event.preventDefault();
    if (!event.repeat) setPaused(!paused);
  }, { signal: context.signal });

  link.listen({
    news: ({ verdict, hits }) => {
      flashes.add(hits ?? []);
      if (!verdict || decided !== null) return;
      const { winner, ending, time } = verdict;
      decided = time;
      context.music.play("calm");
      if (winner) strip.style.setProperty("--side-colour", ARENA_SIDES[winner].colour);
      need("crowd-verdict").textContent = winner ? `${ARENA_SIDES[winner].label} wins` : "Draw";
      need("crowd-ending").textContent = `${ending === "time" ? "at the bell" : endingText(ending)} · ${time.toFixed(1)} s`;
      need("crowd-end").hidden = false;
      resume.hidden = true;
      hud.pauseButton.hidden = true;
      setPaused(false);
    },
    fault: (message) => hud.say(`The world stopped: ${message}`),
  });

  /** Pose every body between `at`'s frames, with its bar. */
  const pose = (at: Between) => {
    bodies.forEach(({ drawn }, k) => {
      drawn.pose(at);
      bars[k]!.style.width = `${(100 * drawn.life).toFixed(1)}%`;
    });
    const time = at.from[0]! + (at.to[0]! - at.from[0]!) * at.share;
    flashes.update(time);
    hud.showClock(`${(decided ?? time).toFixed(1)} s`);
  };

  // The world runs while the screen is idle, shown and not paused; a hidden tab draws nothing, so it holds.
  let running = false;
  let warm = false;
  const sync = () => {
    const run = warm && !paused && !context.busy && document.visibilityState === "visible";
    if (run !== running) {
      running = run;
      link.run(run);
    }
  };
  document.addEventListener("visibilitychange", sync, { signal: context.signal });

  let last = -1;
  engine.runRenderLoop(() => {
    sync();
    if (context.busy) {
      last = -1;
      meter.reset();
      return;
    }
    const { interval } = meter.frame(() => {
      const now = performance.now();
      const seconds = last < 0 ? 0 : (now - last) / 1000;
      last = now;
      meter.world(link.received(), link.newest[2]!);
      pose(link.between(now));
      rig.frame("fight", subjects, seconds, engine.getAspectRatio(camera));
      if (!paused) arena.burn(seconds);
      arena.updateRoomOcclusion(bodies.filter(({ drawn }) => !drawn.out).map(({ drawn }) => drawn.centre));
      scene.render();
    });
    if (running && decided === null) arena.drawing.frame(interval / 1000);
  });
  /** From a console, `__crowd.step(n)` takes `n` steps in the worker, then draws the newest, as a hidden tab needs. */
  const step = async (steps = 1) => {
    await link.step(steps);
    const newest = link.newest;
    pose({ from: newest, to: newest, share: 1 });
    scene.render();
  };
  Object.assign(window, { __crowd: { world: link, scene, engine, puppets: bodies.map(({ drawn }) => drawn.puppet), step } });
  context.own(() => unhookConsole("__crowd", engine));
  pose(link.between(performance.now()));
  await warmScene(scene, context.signal);
  hud.shown = true;
  warm = true;
  sync();
}
