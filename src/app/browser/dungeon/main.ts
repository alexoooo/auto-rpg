import { PlaybackSpeed } from "../ui/playback-speed.ts";
import { isSeedText, randomSeed, type DungeonSetup } from "./setup.ts";
import { SCENARIOS, type DungeonScenario, type LevelChoices } from "./scenarios.ts";
import { unhookConsole } from "../console-hook.ts";
import { playerControls, type PlayerControls } from "../ui/player-controls.ts";
import { isRefused, type Refused } from "../../../core/refusal.ts";
import type { SkeletonArt } from "../../../core/bodies/human/skeleton-art.ts";
import { ContactShade } from "../render/contact-shade.ts";
import { canvasScaling, sceneProfile, visualGroup, type SceneProfile } from "../render/scene-profile.ts";
import { solidGeometry, type SolidGeometry } from "../render/solid-geometry.ts";
import { viewControls } from "../ui/view-controls.ts";
import { cameraControls } from "../ui/camera-controls.ts";
import type { Control } from "../ui/controls.ts";
import { CAMERA_MODES, readViewSettings, viewSearch, type ViewSettings } from "../../../game/appearance/view.ts";
import { boundary, cutAway, CUT_AWAY, fogMask, WALL_HEIGHT } from "../../../game/dungeon/fog.ts";
import { isFloor } from "../../../game/dungeon/map.ts";
import type { SolidSense } from "../../../core/bodies/object-senses.ts";
import { warmScene } from "../render/ready.ts";
import { loadArtAssets } from "../render/art-assets.ts";
import { browserTextures } from "../render/surface.ts";
import { Engine } from "@babylonjs/core/Engines/engine.js";
import { Scene } from "@babylonjs/core/scene.js";
import { FreeCamera } from "@babylonjs/core/Cameras/freeCamera.js";
import { Vector3, Matrix } from "@babylonjs/core/Maths/math.vector.js";
import { movementRoutes, type MovementRoutes } from "../render/movement-routes.ts";
import { Plane } from "@babylonjs/core/Maths/math.plane.js";
import "@babylonjs/core/Culling/ray.js";
import { characterNamed } from "../../../core/bodies/models.ts";
import { CONTEXT } from "../context.ts";
import { rosterOn, type CryptRoster } from "./run-players.ts";
import { fighterModel } from "../../../game/fighter.ts";
import { GameHud, HudColumn, settingsRow } from "../ui/game-hud.ts";
import { mindInspector } from "../ui/mind-inspector.ts";
import { loadSkeletonArt } from "../render/skeleton-skin.ts";
import type { DrawnFighter } from "../render/drawn-fighter.ts";
import { dresserFor, type Dresser } from "../render/dress.ts";
import { GameAudio } from "../audio/game-audio.ts";
import { EnemyHover } from "./hover.ts";
import { FoeRings } from "./foe-rings.ts";
import {
  prepareDungeonCharacters,
} from "../../../game/dungeon/run.ts";
import { RunView, TEAM_COLOURS, type ViewActor } from "./run-view.ts";
import { openWorld, readPlayback } from "../worker/client.ts";
import type { CryptCard } from "../../worker/crypt-stage.ts";
import { cellKey } from "../../../game/dungeon/map.ts";
import { CAMERA_AZIMUTH, CAMERA_PITCH, cameraToward } from "../../../game/dungeon/bearing.ts";
import { orbitCamera, cameraSubject, type CameraSubject, type OrbitCamera } from "../render/orbit-camera.ts";
import { VIEW_CAMERA } from "../render/camera-math.ts";
import { pickingCoordinates } from "../render/picking.ts";
import { DRESSING, dressingPlacements, torchPlacements, type TorchPlacement } from "../../../game/dungeon/dressing.ts";
import { lightDungeon, CRYPT_LIGHT, GENERATED_LIGHT, type DungeonLighting } from "./lighting.ts";
import { lookProbe, type LookProbe } from "./look-probe.ts";
import { frameMeter, type FrameMeter } from "../ui/frame-meter.ts";
import { dungeonStone, stoneQuery } from "./stone.ts";

import type { CryptRoomPlan } from "../../../game/dungeon/crypt-plan.ts";
import { REFERENCE_TORCHES } from "../../../game/dungeon/reference.ts";
import { cryptLook, dressReference, REFERENCE_LOOK, type ReferenceDressing, type ReferenceQuality } from "./reference-look.ts";
import { need as find } from "../dom.ts";
import { carriedName, type Item } from "../../../core/bodies/items/carried.ts";
import { haulOf } from "../../../game/dungeon/haul.ts";
import { nextLevel, type NextLevel } from "./next-level.ts";
import type { ScreenContext } from "../ui/screen.ts";
import type { Command } from "../../../minds/command/commands.ts";
import type { CommanderConfig } from "../../../minds/command/commander.ts";
import { kindOf } from "../../../parts/kinds.ts";
import { COMMANDERS } from "../../registration/commanders.ts";

/** How long the fight's music lasts after the last standing enemy leaves the party's sight, ms. */
const FIGHT_LINGERS_MS = 6000;

/** What came of a run that has ended, or nothing while it plays. */
function verdictText(run: RunView): string {
  switch (run.status) {
    case "playing": return "";
    case "won": return run.map.battle && !run.foesLeft ? "Crypt cleared" : "Escaped";
    case "dead": return "Defeat";
    default: {
      const never: never = run.status;
      throw new Error(`unknown run status ${JSON.stringify(never)}`);
    }
  }
}

/** Mount a dungeon whose DOM and resources belong to this screen's lifetime. */
export function bootDungeon(context: ScreenContext, setup: DungeonSetup): () => void {
  const location = context.address;
  const need = <T extends HTMLElement>(id: string): T => find<T>(id, context.root);
  const canvas = need<HTMLCanvasElement>("dungeon");
  const start = need<HTMLButtonElement>("start");
  const speed = new PlaybackSpeed();
  const partyList = need<HTMLOListElement>("party-list");
  const { seedInput, writeLevel, quality, partyCommander, enemyCommander, writeCommanders } = setup;
  // Every camera but Side: it stands level and close beside the hero, where a room's wall is in its way.
  const cameras = CAMERA_MODES.filter(mode => mode !== "side");
  let view = readViewSettings(location.search, { view: "world", camera: "isometric", projection: "orthographic" }, cameras);
  let profile: SceneProfile | null = null;
  let geometry: SolidGeometry | null = null;
  let geometryVersion = "";
  let geometryMaskVersion = "";
  let geometryMask = new Uint8Array(0);
  const bodies: DrawnFighter[] = [];
  const applyView = () => {
    profile?.setView(view.view);
    for (const body of bodies) body.show(view.view);
  };
  let pitch = CAMERA_PITCH;
  let azimuth = CAMERA_AZIMUTH;
  let toward = cameraToward(azimuth);
  const viewFields: Control[] = [];
  const cameraTarget = new Vector3();
  // `?floor=flat` and `?wall=flat` draw the untextured colours, the control for what the stone's maps cost, and
  // `?masonry=0` the flat wall skin, the control for what the blocks cost; `?dressing=0` leaves the clutter out.
  const stone = stoneQuery(location.search);
  /** What the party's panel gives the rest of the page. */
  interface Party {
    /** Builds one row a member of the run's party. */
    partyRows(): void;
    /** Brings each row up to date with its member. */
    partyStatus(): void;
    /** Selects the member `id` alone, or added to those already selected. */
    selectMember(id: string, selection: "alone" | "added"): void;
  }

  /** The crypt page: what lasts as long as the page does, what the start panel chose, and the run on show with
   * everything built for it, which the next run replaces. */
  interface DungeonPage {
    readonly skeletonArt: Promise<SkeletonArt>;
    readonly engine: Engine;
    readonly audio: GameAudio;
    readonly hover: EnemyHover;
    readonly probe: LookProbe;
    readonly meter: FrameMeter;
    /** Ends every listener the page added. */
    readonly abort: AbortController;
    readonly signal: AbortSignal;
    /** The party's panel: null until `boot` has wired it, which is before any run is built. */
    party: Party | null;

    /** What the start panel chose for the run. */
    roster: CryptRoster | null;
    selectedScenario: DungeonScenario;
    selectedChoices: LevelChoices;
    /** What the hero has: what he came with, and what he has won in every level since. */
    stock: Item[];
    /** What the run on show won, once it has ended. */
    haul: readonly Item[] | null;
    /** The end panel's way on: null until `wireControls` has made it. */
    next: NextLevel | null;
    selectedQuality: ReferenceQuality;
    /** Each side's Commander (`DungeonRunOptions.party`, `enemies`). */
    commanders: { party: CommanderConfig; enemies: CommanderConfig };

    /** The run on show and what was built for it; each is null between runs. */
    seed: number;
    cryptPlan: CryptRoomPlan | null;
    scene: Scene | null;
    /** The run, its world in a worker (`RunView`). */
    run: RunView | null;
    camera: FreeCamera | null;
    rig: OrbitCamera | null;
    /** The body poses available to the common Chase camera. */
    subjects: Map<ViewActor, CameraSubject>;
    lighting: DungeonLighting | null;
    referenceLook: ReferenceDressing | null;
    /** The bodies' visual instances and their simulation-step presentation hooks. */
    drawn: { dispose(): void }[];
    /** The torches whose flames are heard. */
    soundTorches: TorchPlacement[];
    /** The party's current navigation paths. */
    routes: MovementRoutes | null;
    /** The circles under the enemy fought and the one a click would attack. */
    rings: FoeRings | null;

    paused: boolean;
    /** True while a run is being built: no frame is drawn, and no second build starts. */
    launching: boolean;
    freshFrame: boolean;
    /** When the HUD was last refreshed, by `performance.now()`. */
    lastUi: number;
    /** When the party last saw a standing enemy, ms of the page's clock. */
    foeSeen: number;
    controls: PlayerControls<Command> | null;
    /** Where the pointer is over the canvas, for the hover's pick; null when it is not over it. */
    hoverPointer: { clientX: number; clientY: number } | null;
    /** The enemy a click would attack, outlined; null when there is none. */
    hovered: ViewActor | null;
    /** The HUD, its two columns, a party member's and an enemy's, and the body each shows, if any. */
    readonly hud: GameHud;
    readonly columns: Readonly<Record<ViewActor["side"], HudColumn>>;
    readonly shown: Record<ViewActor["side"], ViewActor | null>;
    /** The seed, in the settings. */
    readonly seedLine: HTMLElement;
  }

  /** The page before its first run: the engines, the sound, the look's probe and the frame meter. */
  function createPage(skeletonArt: Promise<SkeletonArt>): DungeonPage {
    const engine = new Engine(canvas, true, { stencil: true, antialias: true });
    engine.setHardwareScalingLevel(canvasScaling());
    const hover = new EnemyHover();
    const sound = document.createElement("div");
    const audio = new GameAudio({ dungeon: true, mount: sound });
    sound.append(context.music.control);
    const meter = frameMeter(engine, speed, context.signal);
    const chooseView = (patch: Partial<ViewSettings>) => {
      view = { ...view, ...patch };
      page.rig?.choose(view);
      applyView();
      meter.reset();
      context.replace(viewSearch(context.address.search, view) + context.address.hash);
      for (const control of viewFields) control.refresh();
    };
    viewFields.push(...viewControls(() => view, chooseView, cameras));
    const seedLine = document.createElement("span");
    const column = (side: ViewActor["side"], seat: "left" | "right", label: string) =>
      new HudColumn(seat, { label, colour: TEAM_COLOURS[side] }, {
        signal: context.signal,
        foe: (id) => page.run?.actors.find((actor) => actor.id === id)?.name.replaceAll("-", " ") ?? id,
        // The party takes its orders by the pointer and the keys: its lists of choices are read only.
        pick: () => {},
        // The next frame brings the HUD up to date.
        toggled: () => { page.lastUi = 0; },
      });
    const columns = { party: column("party", "left", "Party"), enemy: column("enemy", "right", "Enemy") };
    columns.party.element.append(partyList, need("party-orders"));
    const hud = new GameHud(need("dungeon-hud"), {
      left: [columns.party.element],
      right: [columns.enemy.element],
      meter: meter.element,
      settings: [...viewFields.map(control => control.element), settingsRow("Audio", sound), settingsRow("Seed", seedLine)],
      strips: [need("pause-panel")],
      signal: context.signal,
    });
    hud.shown = true;
    const abort = new AbortController();
    const page: DungeonPage = {
      skeletonArt,
      engine,
      audio,
      hover,
      probe: lookProbe(engine, () => page.scene && page.lighting ? { scene: page.scene, lighting: page.lighting } : null),
      meter,
      abort,
      signal: abort.signal,
      party: null,
      roster: null,
      selectedScenario: "generated",
      selectedChoices: { layout: "cut", dead: 0, passable: true },
      stock: [],
      haul: null,
      next: null,
      selectedQuality: "high",
      commanders: { party: { kind: "follow-leader" }, enemies: { kind: "mob" } },
      seed: 0,
      cryptPlan: null,
      scene: null,
      run: null,
      camera: null,
      rig: null,
      subjects: new Map(),
      lighting: null,
      referenceLook: null,
      drawn: [],
      soundTorches: [],
      routes: null,
      rings: null,
      paused: false,
      launching: false,
      freshFrame: true,
      lastUi: 0,
      foeSeen: -Infinity,
      controls: null,
      hoverPointer: null,
      hovered: null,
      hud,
      columns,
      shown: { party: null, enemy: null },
      seedLine,
    };
    return page;
  }

  /** Pauses or resumes the run. A run that has ended stays paused, and its panel says how it ended. */
  function setPaused(page: DungeonPage, value: boolean): void {
    const { run } = page;
    if (!run || !page.scene) return;
    if (run.status !== "playing") value = true;
    page.paused = value;
    if (value) run.play(false);
    // A run that has ended is still heard: the blow that ended it, and the crypt after.
    page.audio.setActive(!value || run.status !== "playing");
    page.controls?.reset();
    run.lead = { keys: null, walk: false };
    need("pause-panel").hidden = !value;
    const ended = run.status !== "playing";
    need("run-end").hidden = !ended;
    need("run-verdict").textContent = verdictText(run);
    need("run-time").textContent = `${run.clock.toFixed(1)} s`;
    if (ended && !page.haul) {
      page.haul = haulOf(run.map, run.status, spawn => run.enemies[spawn]!.news.alive, at => run.explored.has(cellKey(run.map, at)));
      page.stock.push(...page.haul);
      page.next!.offer(page.stock, page.roster!.party[0]!.fighter.loadout);
    }
    // A level where nothing lies says nothing of what was won, and has no next.
    const yields = run.map.yields !== undefined;
    need("run-haul").textContent = yields && page.haul ? `Won: ${page.haul.map(carriedName).join(", ") || "nothing"}` : "";
    need("next-level").hidden = !(yields && run.status === "won");
    need("resume").hidden = ended;
    page.hud.pauseButton.hidden = ended;
    page.hud.showPaused(value);
    need<HTMLButtonElement>("hold-order").disabled = value;
    need<HTMLButtonElement>("cancel-order").disabled = value;
  }

  /** The common camera follows the party's leader; fog, lighting and movement read its actual pose. */
  function framing(page: DungeonPage): void {
    const { run, camera, rig, lighting, engine } = page;
    if (!run || !camera || !rig || !lighting) return;
    const hero = run.leader.feet();
    cameraTarget.set(hero.x, VIEW_CAMERA.lookHeight, hero.z);
    rig.frame(cameraTarget, page.subjects.get(run.leader) ?? null, engine.getDeltaTime() / 1000, engine.getAspectRatio(camera));
    pitch = rig.pitch;
    azimuth = rig.azimuth + Math.PI;
    const nextToward = cameraToward(azimuth);
    if (run.pitch !== pitch || toward.x !== nextToward.x || toward.z !== nextToward.z) {
      toward = nextToward;
      run.pitch = pitch;
      run.toward = toward;
      run.present();
    }
    page.referenceLook?.setAzimuth(azimuth);
    const fighters = run.seenThrough;
    lighting.update(fighters, rig.extent, pitch, toward);
    run.level.seeThrough(fighters);
  }

  function toggleHelp(page: DungeonPage): void {
    const panel = need("help");
    panel.hidden = !panel.hidden;
    need("help-button").setAttribute("aria-expanded", String(!panel.hidden));
    if (!panel.hidden) setPaused(page, true);
  }

  /** Frees what the page drew for the bodies. */
  function undraw(page: DungeonPage): void {
    for (const view of page.drawn) view.dispose();
    page.drawn = [];
  }

  /** Frees the run on show and all that was built for it: what is drawn over the scene first, then the run, then
   * the scene. */
  function teardownRun(page: DungeonPage): void {
    page.hover.dispose();
    page.hoverPointer = null;
    page.hovered = null;
    for (const side of ["party", "enemy"] as const) {
      page.shown[side] = null;
      page.columns[side].reset();
    }
    page.referenceLook?.dispose();
    page.referenceLook = null;
    profile?.dispose();
    profile = null;
    page.lighting?.dispose();
    page.lighting = null;
    page.routes?.dispose();
    page.routes = null;
    page.rings?.dispose();
    page.rings = null;
    undraw(page);
    page.run?.dispose();
    page.run = null;
    geometry?.dispose();
    geometry = null;
    bodies.length = 0;
    page.scene?.dispose();
    page.scene = null;
    page.camera = null;
    page.rig = null;
    page.subjects.clear();
  }

  /** The scenario's opening frame and rendering scale. Camera modes belong to the shared View settings. */
  function cameraFor(page: DungeonPage): { zoom: number; scaling: number } {
    const { crypt, zoom } = SCENARIOS[page.selectedScenario];
    return {
      zoom,
      scaling: crypt && page.selectedQuality === "reduced" ? 1.4 : canvasScaling(),
    };
  }

  /** Replaces the run on show with one of `nextSeed`, in the scenario and with the party the start panel chose. */
  async function buildRun(page: DungeonPage, nextSeed: number, paint: () => Promise<void>): Promise<void | Refused> {
    const { engine, audio } = page;
    const { crypt, make } = SCENARIOS[page.selectedScenario];
    const art = await loadArtAssets();
    page.signal.throwIfAborted();
    const seed = nextSeed >>> 0;
    const level = make(seed, page.selectedChoices);
    if (isRefused(level)) return level;
    const { map: layout, plan: cryptPlan } = level;
    const { fighters, looks } = rosterOn(layout, page.roster!);
    const prepared = prepareDungeonCharacters(CONTEXT, layout, fighters);
    if (isRefused(prepared)) return prepared;
    audio.reset();
    page.soundTorches = [];
    page.foeSeen = -Infinity;
    teardownRun(page);
    page.seed = seed;
    page.cryptPlan = cryptPlan;
    page.haul = null;
    const cameraSettings = cameraFor(page);
    engine.setHardwareScalingLevel(cameraSettings.scaling);

    const scene = page.scene = new Scene(engine);
    page.routes = movementRoutes(scene);
    page.rings = new FoeRings(scene);
    /** A page torn down while a part of the run loaded has no scene, or another: the build stops there. */
    const stillShown = () => {
      context.signal.throwIfAborted();
      if (page.scene !== scene) throw new Error("The dungeon was torn down while it was being built.");
    };
    scene.preventDefaultOnPointerDown = scene.preventDefaultOnPointerUp = false;
    const camera = page.camera = new FreeCamera("dungeon camera", new Vector3(0, 20, 0), scene);
    camera.minZ = 0.1;
    camera.maxZ = 160;
    page.rig = orbitCamera(camera, view, { extent: cameraSettings.zoom });
    pitch = page.rig.pitch;
    azimuth = CAMERA_AZIMUTH;
    toward = cameraToward(azimuth);
    // Load each distinct skin once, even when two party members of one model dress differently.
    const dressers = new Map<string, Dresser>();
    const lookOf = (id: string) => `${fighterModel(prepared.participants.find((one) => one.id === id)!.fighter)}:${looks.get(id)!}`;
    const wanted = new Map(prepared.participants.map(({ id, fighter }) =>
      [lookOf(id), { model: fighterModel(fighter), appearance: looks.get(id)! }]));
    await Promise.all([...wanted].map(async ([key, { model, appearance }]) => {
      dressers.set(key, await dresserFor(model, scene, { appearance, skeletonArt: () => page.skeletonArt }));
    }));
    stillShown();
    const shade = new ContactShade(scene);
    page.drawn.push(shade);
    const built = (actor: ViewActor) => {
      const drawn = actor.drawn!;
      page.subjects.set(actor, cameraSubject(drawn.puppet, drawn.centre));
      bodies.push(drawn);
      drawn.show(view.view);
    };
    await paint();
    stillShown();
    // The run's world steps in a worker (`cryptStage`), which hears it (`hearRun`) and says what it heard.
    const lead = { keys: null, walk: false };
    const link = await openWorld<CryptCard>({
      kind: "crypt",
      start: {
        seed,
        layout,
        fighters,
        party: page.commanders.party,
        enemies: page.commanders.enemies,
        lead,
      },
    }, page.signal, readPlayback(location.search, speed));
    // The worker is the run's from here: torn down with it, or at once where the run is not made.
    let made: RunView;
    try {
      stillShown();
      made = new RunView(scene, link, {
        map: layout,
        visuals: { ...dungeonStone(scene, stone.floor, stone.wall, browserTextures(art)), masonry: crypt ? false : stone.masonry },
        prepared,
        shade,
        dresser: ({ id }) => dressers.get(lookOf(id))!,
        lead,
        toward,
        built,
      });
    } catch (error) {
      link.dispose();
      throw error;
    }
    const run = page.run = made;
    link.listen({ early: () => audio.early, news: ({ crypt }, due) => { if (crypt) audio.hear(crypt, due); } });
    run.pitch = pitch;
    // The look is page code no Node test loads, so the rule that it adds no collider is held here, where it runs.
    const solids = run.level.solids.length;
    const torches = cryptPlan?.torches ?? (crypt ? [...REFERENCE_TORCHES] : torchPlacements(run.map, seed));
    page.soundTorches = torches;
    const lighting = page.lighting = lightDungeon(scene, camera,
      { map: run.map, torches, azimuth, profile: crypt ? CRYPT_LIGHT : GENERATED_LIGHT });
    run.level.sconces(torches);
    run.level.yields();
    if (!crypt && stone.dressing) run.level.dress(dressingPlacements(run.map, seed, DRESSING, toward));
    if (crypt) {
      await paint();
      stillShown();
      page.referenceLook = await dressReference(scene, {
        level: run.level,
        quality: page.selectedQuality,
        azimuth,
        look: cryptPlan ? cryptLook(cryptPlan) : REFERENCE_LOOK,
        bodies: () => run.actors,
      });
      stillShown();
      // The lantern shows who fights; the fires alone light the stone.
      lighting.lantern.excludedMeshes = run.level.surfaces;
      if (page.selectedQuality === "reduced") lighting.setLook({ ssao: false });
    }
    if (run.level.solids.length !== solids) {
      throw new Error(`The dungeon's look added ${run.level.solids.length - solids} colliders; cosmetics carry none.`);
    }
    page.seedLine.textContent = String(seed);
    page.party!.partyRows();
    framing(page);
    run.present();
    lighting.refreshFog(run.explored);
    showScreen("playing");
    engine.resize();
    framing(page);
    const physical: SolidSense[] = [];
    // What hides a fighter stands in two pieces, so that the cut can take the upper and leave its footprint.
    const standing = (x: number, z: number, [width, height, depth]: readonly [number, number, number]) => {
      const foot = CUT_AWAY.foot[0];
      physical.push({ name: "standing.base", kind: "box", centre: [x, foot / 2, z], size: [width, foot, depth] },
        { name: "standing", kind: "box", centre: [x, (height + foot) / 2, z], size: [width, height - foot, depth] });
    };
    for (let z = 0; z < run.map.size; z++) for (let x = 0; x < run.map.size; x++) {
      if (isFloor(run.map, x, z)) physical.push({ name: "floor", kind: "box", centre: [x, -.5, z], size: [1, 1, 1] });
      if (boundary(run.map, x, z)) standing(x, z, [1, WALL_HEIGHT, 1]);
    }
    // The floor and walls are drawn a cell at a time above, each shown as its cell is revealed and cut away: the level's
    // own are one slab and walls in runs of up to four cells (`dungeonSolids`), which can be neither revealed a cell at a
    // time nor cut above a foot. The doors are the level's own, and the obstacles, of which the ones that block sight are cut too.
    const tall = new Map((run.map.obstacles ?? []).filter(o => o.blocksSight).map(o => [o.id, o]));
    for (const { x, z, width, height, depth } of tall.values()) standing(x, z, [width, height, depth]);
    physical.push(...run.level.solids.filter(s => (s.part === "obstacle" && !tall.has(s.name)) || s.part === "door"));
    geometryVersion = "";
    geometryMaskVersion = "";
    geometryMask = new Uint8Array(run.map.size * run.map.size);
    profile = sceneProfile(scene);
    profile.register("world", visualGroup(scene.meshes.filter(mesh =>
      !run.actors.some(a => a.meshes.includes(mesh)) && !run.level.markers.some(marker => marker === mesh))));
    geometry = solidGeometry(scene, physical);
    profile.register("tactical", geometry);
    profile.register("world", { setEnabled(on) { lighting.setPresentationEnabled(on); } });
    if (page.referenceLook) profile.register("world", page.referenceLook);
    applyView();
    await paint();
    stillShown();
    const putBack = run.rehearse();
    await warmScene(scene, page.signal);
    stillShown();
    putBack();
    // Last, as a mesh loses its shaders when it is given another material.
    run.reveal();
    await warmScene(scene, page.signal);
    stillShown();
    run.present();
    page.freshFrame = true;
    setPaused(page, false);
    /** From a console: `step(n)` takes `n` steps in the worker, then draws the newest, as a hidden tab needs. */
    const step = async (steps = 1) => {
      if (page.run !== run) return;
      await link.step(steps);
      run.pose({ from: link.newest, to: link.newest, share: 1 });
      framing(page);
      refreshHud(page, page.party!);
      scene.render();
    };
    Object.assign(window, { __dungeon: {
      get run() { return page.run; }, get world() { return page.run === run ? link : null; }, step,
      get scene() { return page.scene; }, get camera() { return page.camera; },
      get lighting() { return page.lighting; }, look: page.probe, engine,
    } });
  }

  /** Setup and gameplay are separate screens, including the sound controls and keyboard focus. */
  function showScreen(screen: "setup" | "playing"): void {
    need("start-panel").hidden = screen !== "setup";
    need("dungeon-play").hidden = screen !== "playing";
  }

  /** Builds a run of `nextSeed`, one build at a time. A build that fails leaves the start panel, with the reason. */
  async function launch(page: DungeonPage, nextSeed: number): Promise<void> {
    if (page.launching) return;
    page.launching = true;
    start.disabled = true;
    start.textContent = "Loading…";
    need("setup-error").hidden = true;
    need("start-panel").inert = true;
    const previousScene = page.scene;
    let failed = false;
    const showFailure = (message: string) => {
      failed = true;
      page.audio.setActive(false);
      if (page.scene !== previousScene) teardownRun(page);
      page.run?.play(false);
      page.paused = true;
      showScreen("setup");
      need("pause-panel").hidden = true;
      need("help").hidden = true;
      need("setup-error").hidden = false;
      need("setup-error").textContent = `Could not load level: ${message}`;
    };
    try {
      const result = await context.loading(paint => buildRun(page, nextSeed, paint));
      if (result && isRefused(result)) {
        showFailure(result.refused);
        return;
      }
      if (!page.signal.aborted) canvas.focus();
    } catch (error) {
      if (page.signal.aborted) return;
      showFailure(String(error));
      console.error(error);
    } finally {
      page.launching = false;
      start.disabled = false;
      start.textContent = failed ? "Retry" : "Start";
      need("start-panel").inert = false;
    }
  }

  /** The start panel, the pause panel and the help. */
  function wireControls(page: DungeonPage): () => void {
    const { signal } = page;
    start.disabled = false;
    start.textContent = "Start";
    const startRun = () => {
      if (!isSeedText(seedInput.value)) {
        need<HTMLDetailsElement>("setup-options").open = true;
        seedInput.setCustomValidity("Enter a seed from 0 to 4294967295.");
        seedInput.reportValidity();
        return;
      }
      seedInput.setCustomValidity("");
      const { players } = setup;
      const roster = players.read();
      if (isRefused(roster)) {
        need("setup-error").hidden = false;
        need("setup-error").textContent = roster.refused;
        return;
      }
      page.roster = roster;
      const { left, right } = roster.party[0]!.fighter.loadout;
      page.stock = [left, right].filter(carried => carried !== "empty");
      page.selectedScenario = setup.scenario;
      page.selectedChoices = setup.choices;
      page.selectedQuality = quality.value === "reduced" ? "reduced" : "high";
      page.commanders = {
        party: kindOf(COMMANDERS, partyCommander.value)!.defaults,
        enemies: kindOf(COMMANDERS, enemyCommander.value)!.defaults,
      };
      // The address keeps the scenario and the party's minds, so that a reload opens the same.
      const url = new URL(location.href);
      players.write(url.searchParams);
      writeCommanders(url);
      url.searchParams.set("seed", seedInput.value);
      writeLevel(url);
      context.replace(url);
      void launch(page, Number(seedInput.value));
    };
    seedInput.addEventListener("input", () => seedInput.setCustomValidity(""), { signal });
    const { pauseButton } = page.hud;
    pauseButton.addEventListener("click", () => {
      pauseButton.blur();
      setPaused(page, !page.paused);
    }, { signal });
    need("resume").addEventListener("click", () => setPaused(page, false), { signal });
    need("retry").addEventListener("click", () => void launch(page, page.seed), { signal });
    need("new-run").addEventListener("click", () => void launch(page, randomSeed()), { signal });
    page.next = nextLevel(need("next-level"), { signal, start(held) {
      setup.players.arm(held);
      const roster = setup.players.read();
      if (isRefused(roster)) throw new Error(roster.refused);
      page.roster = roster;
      void launch(page, randomSeed());
    } });
    need("help-button").addEventListener("click", () => toggleHelp(page), { signal });
    for (const [id, kind] of [["hold-order", "hold"], ["cancel-order", "stop"]] as const) {
      need(id).addEventListener("click", () => {
        page.run?.command({ kind });
        canvas.focus();
      }, { signal });
    }
    need("close-help").addEventListener("click", () => toggleHelp(page), { signal });
    return startRun;
  }

  /** The party's panel: one row a member, built once a run and refreshed with the HUD. A row is a button: a click
   * selects that member alone and Shift adds it, as a click on its body does. */
  function wireParty(page: DungeonPage): Party {
    const partyRows = () => {
      if (!page.run) return;
      // A hero alone needs no list: the column shows them.
      partyList.hidden = page.run.party.length === 1;
      partyList.replaceChildren(...page.run.party.map((member, i) => {
        const row = document.createElement("li");
        const button = document.createElement("button");
        button.type = "button";
        button.dataset.member = member.id;
        const name = member.name.replaceAll("-", " ");
        button.innerHTML = `<kbd>${i + 1}</kbd><span>${name} <small></small></span><progress max="1" value="1"></progress>`;
        row.append(button);
        return row;
      }));
    };
    const partyStatus = () => {
      const { run } = page;
      if (!run) return;
      const selected = run.selected;
      for (const button of partyList.querySelectorAll<HTMLButtonElement>("button[data-member]")) {
        const member = run.party.find((candidate) => candidate.id === button.dataset.member);
        if (!member) continue;
        button.setAttribute("aria-pressed", String(selected.has(member.id)));
        button.classList.toggle("fallen", !member.alive);
        button.querySelector("progress")!.value = member.vitality;
        const task = member.alive ? run.status === "playing" ? member.news.task : "" : "fallen";
        button.querySelector("small")!.textContent = task ? `· ${task}` : "";
      }
    };
    const selectMember = (id: string, selection: "alone" | "added") => {
      const { run } = page;
      if (!run) return;
      run.select(selection === "added" ? [...run.selected, id] : [id]);
      partyStatus();
    };
    partyList.addEventListener("click", (event) => {
      const button = (event.target as HTMLElement).closest<HTMLButtonElement>("button[data-member]");
      if (!button?.dataset.member) return;
      selectMember(button.dataset.member, event.shiftKey ? "added" : "alone");
      // A focused button takes Space, which pauses here, as a second press.
      button.blur();
      canvas.focus();
    }, { signal: page.signal });
    return { partyRows, partyStatus, selectMember };
  }

  /** The keys that command the members selected: F calls them back, H holds, X stops, and Q and E turn them an eighth
   * of a turn left and right. */
  const COMMAND_KEYS: Readonly<Record<string, Command>> = Object.freeze({
    KeyF: { kind: "regroup" }, KeyH: { kind: "hold" }, KeyX: { kind: "stop" },
    KeyQ: { kind: "face", turn: -Math.PI / 4 }, KeyE: { kind: "face", turn: Math.PI / 4 },
  });

  function wireKeys(page: DungeonPage, party: Party): void {
    const { signal } = page;
    window.addEventListener("keydown", (event) => {
      if (!need("start-panel").hidden || page.launching) return;
      if (event.target instanceof HTMLElement && event.target.matches("input, select, textarea")) return;
      if (event.code === "Escape" || event.code === "Space") {
        event.preventDefault();
        if (event.repeat) return;
        if (!need("help").hidden) toggleHelp(page);
        else setPaused(page, !page.paused);
        return;
      }
      if (event.key === "?") {
        if (!event.repeat) toggleHelp(page);
        return;
      }
      const { run } = page;
      if (page.paused || !run) return;
      const digit = /^Digit([0-9])$/.exec(event.code);
      if (digit && !event.repeat) {
        const index = Number(digit[1]);
        if (index === 0) {
          run.select(null);
          party.partyStatus();
        } else if (run.party[index - 1]) party.selectMember(run.party[index - 1].id, event.shiftKey ? "added" : "alone");
        return;
      }
      const command = COMMAND_KEYS[event.code];
      if (command && !event.repeat) {
        run.command(command);
        party.partyStatus();
        return;
      }
    }, { signal });
    window.addEventListener("blur", () => setPaused(page, true), { signal });
    document.addEventListener("visibilitychange", () => { if (document.hidden) setPaused(page, true); }, { signal });
  }

  /** Where a pointer at `clientX`, `clientY` is: on the canvas for a pick and on the ground. */
  function pointerOn(page: DungeonPage, scene: Scene, camera: FreeCamera, event: { clientX: number; clientY: number }) {
    const { engine } = page;
    const { x, y } = pickingCoordinates(engine, event, canvas.getBoundingClientRect());
    const ray = scene.createPickingRay(x, y, Matrix.Identity(), camera);
    const t = ray.intersectsPlane(new Plane(0, 1, 0, 0));
    const p = t !== null && t >= 0 ? ray.origin.add(ray.direction.scale(t)) : null;
    return { x, y, ground: p ? { x: p.x, z: p.z } : null };
  }

  /** The enemy a click at `event` would attack, and where it is on the ground. */
  function foeUnder(page: DungeonPage, run: RunView, scene: Scene, camera: FreeCamera, event: { clientX: number; clientY: number }) {
    const { x, y, ground } = pointerOn(page, scene, camera, event);
    const hit = scene.pick(x, y, mesh => mesh.isVisible && run.targetAt(mesh) !== null, false, camera);
    return { x, y, ground, foe: run.foeAt(event, hit?.pickedMesh ?? null, ground) };
  }

  /** Shared player and camera gestures, with the Dungeon's selection and world picking. */
  function wirePointer(page: DungeonPage, party: Party): void {
    const { signal, hover, engine } = page;
    /** Whether the person's pointer gives the party an order now. */
    const orders = () => !!page.run && !page.paused && !page.launching && page.run.status === "playing";
    cameraControls(canvas, { signal, enabled: () => page.rig !== null && !page.launching, orders,
      camera: { orbit: (dx, dy) => page.rig?.orbit(dx, dy), zoom: factor => page.rig?.zoom(factor) } });
    page.controls = playerControls<Command>(canvas, {
      signal,
      enabled: orders,
      select: (point, extend) => {
        const { run, scene, camera } = page;
        // One alone is always selected: a click on his body is for the foe he hides.
        if (!run || !scene || !camera || run.party.length === 1) return false;
        const p = pointerOn(page, scene, camera, point);
        const hit = scene.pick(p.x, p.y, mesh => run.memberAt(mesh) !== null, false, camera);
        const member = hit?.pickedMesh ? run.memberAt(hit.pickedMesh) : null;
        if (!member) return false;
        party.selectMember(member.id, extend ? "added" : "alone");
        return true;
      },
      pick: (point, first) => {
        const { run, scene, camera } = page;
        if (!run || !scene || !camera) return null;
        // A press on a foe is that foe's until it lifts, wherever he moves; one on the floor walks, whoever it passes over.
        if (first?.kind === "attack") return first;
        const p = foeUnder(page, run, scene, camera, point);
        if (p.foe && !first) return { kind: "attack", foe: p.foe.id };
        const leaf = scene.pick(p.x, p.y, mesh => mesh.isVisible && run.level.gate.some(part => part === mesh), false, camera);
        const out = run.wayOut(leaf?.pickedMesh ?? null, p.ground);
        if (out) return { kind: "go", destination: out };
        return p.ground && run.explored.has(cellKey(run.map, p.ground)) ? { kind: "go", destination: p.ground } : null;
      },
      order: command => {
        page.run?.command(command);
        party.partyStatus();
      },
    });
    canvas.addEventListener("pointermove", event => {
      page.hoverPointer = { clientX: event.clientX, clientY: event.clientY };
    }, { signal });
    const unhover = () => {
      page.hoverPointer = null;
      page.hovered = null;
      hover.clear();
    };
    canvas.addEventListener("pointerleave", unhover, { signal });
    window.addEventListener("blur", unhover, { signal });
    window.addEventListener("resize", () => engine.resize(), { signal });
  }

  /** Draws each living party member's current navigation path. */
  function drawRoutes(page: DungeonPage): void {
    page.routes?.update(page.run?.party.filter(member => member.alive).map(member => ({
      forced: member.news.forced, attacking: member.news.target !== null, from: member.news.feet, points: member.news.route ?? [],
    })) ?? []);
  }

  /** Brings the HUD up to date with the run: what is seen, the hero, the party, the target, the notice and the
   * routes. */
  function refreshHud(page: DungeonPage, party: Party): void {
    const { run } = page;
    if (!run) return;
    run.present();
    page.lighting?.refreshFog(run.explored);
    page.hud.showClock(`${run.clock.toFixed(1)} s`);
    page.hud.say(run.fault !== null ? `The run stopped: ${run.fault}`
      : run.status === "playing" ? [goalText(run), run.notice].filter(Boolean).join(" · ") : "");
    party.partyStatus();
    drawRoutes(page);
    showBodies(page, run);
  }

  /** What a battle asks of the party, and how many of the foes it knows of are down; nothing in an expedition. */
  function goalText(run: RunView): string {
    if (!run.map.battle) return "";
    const foes = run.enemies.filter(({ news }) => news.known).length;
    const early = run.map.battle.leave === "any time" ? "Defeat all foes, or go to the gate" : "Defeat all foes";
    return `${run.foesLeft ? early : "Door open"} · ${foes - run.foesLeft}/${foes}`;
  }

  /**
   * Shows a party member in the left column, the leader while selected, else the first selected; and
   * in the right one the enemy under the pointer, else the one the party's leader fights, else the
   * enemy last shown there: it stays while it stands in sight, so the pointer can go to its column.
   */
  function showBodies(page: DungeonPage, run: RunView): void {
    const { leader, selected } = run;
    const member = selected.has(leader.id) ? leader : run.party.find(({ id, alive }) => alive && selected.has(id)) ?? leader;
    showBody(page, run, "party", member);
    const last = page.shown.enemy;
    showBody(page, run, "enemy", page.hovered ?? run.fought ?? (last?.alive && run.shown(last) ? last : null));
    run.look((["party", "enemy"] as const).flatMap((side) => {
      const actor = page.shown[side];
      return actor ? [{ id: actor.id, ...page.columns[side].look() }] : [];
    }));
  }

  /** Shows `actor` in `side`'s column, as the run last said of it, or hides the column where there is none. */
  function showBody(page: DungeonPage, run: RunView, side: ViewActor["side"], actor: ViewActor | null): void {
    const column = page.columns[side];
    column.element.hidden = actor === null;
    if (page.shown[side] !== actor) {
      page.shown[side] = actor;
      column.reset();
      if (actor) {
        column.bind(actor.spec, mindInspector(actor.mind, actor.spec, () => run.looked.get(actor.id)?.inspected ?? null));
        column.label.textContent = characterNamed(actor.character).label;
      }
    }
    if (!actor) return;
    const open = column.expand();
    const said = run.looked.get(actor.id);
    if (said) column.condition.render(said.hud, run.clock);
    if (!open) return;
    column.bar.value = actor.vitality;
    const led = side === "party" ? partyCommander.selectedOptions[0]!.textContent : "";
    column.status.textContent = actor.alive ? [led, actor.news.task].filter(Boolean).join(" · ") : "Defeated";
    column.choices.refresh(() => said?.menu ?? null, { picks: false, opens: false });
    column.refreshMind();
  }

  /**
   * Outlines the enemy a click would attack, when the pointer is over the canvas and nothing of the HUD covers it; one held down
   * keeps the enemy it was pressed on, or none.
   */
  function hoverEnemy(page: DungeonPage, scene: Scene, run: RunView): void {
    const { hover, hoverPointer, camera } = page;
    if (!hoverPointer || !camera || document.elementFromPoint(hoverPointer.clientX, hoverPointer.clientY) !== canvas) {
      page.hovered = null;
      hover.clear();
      return;
    }
    const held = page.controls?.first ?? null;
    page.hovered = !held ? foeUnder(page, run, scene, camera, hoverPointer).foe
      : held.kind === "attack" ? run.enemies.find(({ id, alive }) => alive && id === held.foe) ?? null : null;
    hover.show(page.hovered);
  }

  /** One drawn frame: unless the page is paused, the person's lead sent to the run and the torches advanced by the real
   * time since the last; the bodies drawn between the last two steps the worker sent; then the camera, the sound, the
   * HUD at most ten times a second, the hover and the picture. */
  function frame(page: DungeonPage, party: Party): void {
    const { scene, run, engine, meter, audio } = page;
    if (!scene || !run || page.launching || context.busy) {
      run?.play(false);
      meter.reset();
      return;
    }
    if (page.freshFrame) meter.reset();
    meter.frame(() => {
      const seconds = page.freshFrame ? 0 : engine.getDeltaTime() / 1000;
      page.freshFrame = false;
      const playing = () => run.status === "playing";
      // The world runs while the page draws it, unpaused: never under the loading screen or in a hidden tab.
      run.play(!page.paused && playing());
      meter.world(run.received(), !page.paused && playing() ? run.speed : 0);
      if (!page.paused && playing()) {
        const { lighting, referenceLook } = page;
        if (lighting && view.view === "world") {
          lighting.burn(seconds);
          referenceLook?.burn(lighting.strength);
        }
      }
      run.pose(run.between(performance.now()));
      // The steps may have ended the run.
      if (!page.paused && !playing()) setPaused(page, true);
      framing(page);
      if (!page.paused && playing()) {
        run.lead = page.controls!.sample(toward);
        run.send();
      }
      const seen = page.soundTorches.filter((torch) =>
        run.visible.has(cellKey(run.map, { x: torch.cell.x + torch.facing.x, z: torch.cell.z + torch.facing.z })));
      audio.setView(run.leader.feet(), toward, seen.map((torch) => torch.flame));
      audio.update();
      if (performance.now() - page.lastUi > 100) {
        page.lastUi = performance.now();
        refreshHud(page, party);
        if (playing() && run.foeInSight) page.foeSeen = page.lastUi;
        context.music.play(page.lastUi - page.foeSeen < FIGHT_LINGERS_MS ? "fight" : "calm");
      }
      hoverEnemy(page, scene, run);
      page.rings?.show(run.fought, page.hovered);
      const known = `${run.explored.size}:${run.map.doors.map(door => door.open).join(",")}`;
      if (view.view === "tactical" && known !== geometryMaskVersion) {
        geometryMaskVersion = known;
        // Reuse the level's reveal rule for walls, closed doors and opaque furnishings, without a texture upload.
        fogMask(run.map, run.explored, run.explored, geometryMask);
      }
      const fighters = run.seenThrough;
      const visibleGeometry = `${fighters.map(({ x, z }) => `${x},${z}`).join(";")},${pitch},${azimuth}:${known}`;
      if (view.view === "tactical" && visibleGeometry !== geometryVersion) {
        geometryVersion = visibleGeometry;
        geometry?.show(solid => {
          if (solid.name.startsWith("door.") && run.map.doors.some(d => solid.name === `door.${d.id}` && d.open)) return false;
          // Replace the shader's dithered opening with a geometric cut, keeping the footprint.
          if (solid.name === "standing") {
            const centre = { x: solid.centre[0], y: solid.centre[1], z: solid.centre[2] };
            if (cutAway(fighters, centre, pitch, toward) > 0) return false;
          }
          const p = { x: Math.round(solid.centre[0]), z: Math.round(solid.centre[2]) };
          return geometryMask[cellKey(run.map, p)]! > 0;
        });
      }
      scene.render();
    });
  }

  /** Ends the page: its sound, its listeners, its loop, the run on show and the engine. */
  function disposePage(page: DungeonPage): void {
    unhookConsole("__dungeon", page.engine);
    page.audio.dispose();
    page.abort.abort();
    page.engine.stopRenderLoop();
    teardownRun(page);
    page.engine.dispose();
  }

  const page = createPage(loadSkeletonArt());
  context.own(() => disposePage(page));
  const startRun = wireControls(page);
  const party = page.party = wireParty(page);
  wireKeys(page, party);
  wirePointer(page, party);
  page.engine.runRenderLoop(() => frame(page, party));
  return startRun;
}
