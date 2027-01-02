import { PlaybackSpeed } from "../ui/playback-speed.ts";
import type { Engine } from "@babylonjs/core/Engines/engine.js";
// `scene.createPickingRay` is this module's patch: without it the build compiles and the ray is missing.
import "@babylonjs/core/Culling/ray.js";
import { HUMAN_HASTE, hasteText } from "../../../core/bodies/human/attributes.ts";
import type { SkeletonArt } from "../../../core/bodies/human/skeleton-art.ts";
import { CHARACTERS, characterNamed } from "../../../core/bodies/models.ts";
import type { BodySpec } from "../../../core/bodies/spec/body.ts";
import type { Vec3 } from "../../../core/quantity.ts";
import { isRefused } from "../../../core/refusal.ts";
import { wornBy } from "../../../game/appearance/models.ts";
import { duelBody, duelFighters, duelSpec, entryRules, SIDES, type DuelRecipe } from "../../../game/arena/duel.ts";
import { endingText, endRuleOf, GAME_ENDS } from "../../../game/arena/end-rule.ts";
import type { Verdict } from "../../../game/arena/fight.ts";
import type { FighterReading } from "../../../game/arena/fighter-readout.ts";
import type { BlowReading, CutReading } from "../../../combat/rulebook.ts";
import { LEVELS, type ArenaLevel } from "../../../game/arena/levels.ts";
import {
  ARENA_START, namesBout, readCuts, readGap, readLevel, readMatchup, readReads, readYou, youSearch, type Matchup,
} from "../../../game/arena/matchup.ts";
import { bySeat } from "../../../game/arena/seat.ts";
import type { ArenaSeat as Side } from "../../../game/arena/seat.ts";
import { MENU_HREF } from "../../../game/route.ts";
import { defaultMind } from "../../catalog.ts";
import { listedName } from "../../frontier.ts";
import type { DuelCard, DuelNews, Ray } from "../../worker/duel-stage.ts";
import { inspectionReader, type Inspected } from "../../worker/inspection.ts";
import type { StageNews } from "../../worker/stage.ts";
import { GameAudio } from "../audio/game-audio.ts";
import { unhookConsole } from "../console-hook.ts";
import { need as find } from "../dom.ts";
import { damageFlashes } from "../render/damage-flashes.ts";
import { dresserFor, type Dresser } from "../render/dress.ts";
import { gameEngine, graphics } from "../render/graphics.ts";
import { movementRoutes } from "../render/movement-routes.ts";
import { floorUnder, pickingCoordinates } from "../render/picking.ts";
import { drawnReady, warmScene } from "../render/ready.ts";
import { loadSkeletonArt } from "../render/skeleton-skin.ts";
import { controllerLabel, readFighters, recipeOf } from "../setup.ts";
import { fighterSearch, pickCharacter, writeGarment } from "../../../game/fighter-link.ts";
import { cameraControls } from "../ui/camera-controls.ts";
import { choice, following, when, type Control } from "../ui/controls.ts";
import { frameMeter } from "../ui/frame-meter.ts";
import { mindInspector } from "../ui/mind-inspector.ts";
import { playerControls } from "../ui/player-controls.ts";
import { control, ControlBar } from "../ui/control-mode.ts";
import type { ScreenContext } from "../ui/screen.ts";
import { viewControls } from "../ui/view-controls.ts";
import { readPlayback, type ArenaWorld, type Between, type WorldLink } from "../worker/client.ts";
import { BoutCast } from "./bout-cast.ts";
import { BoutHud } from "./bout-hud.ts";
import { arenaCameraRig } from "./camera.ts";
import type { Covered } from "../render/camera-math.ts";
import { barRoom, LIFE_BAR } from "../render/life-bars.ts";
import { caseSearch, readReel, reelHash, unshown, type LinkedReel } from "./case-link.ts";
import { arenaContenders, type Contenders } from "./contenders.ts";
import { LevelView } from "./level-view.ts";
import { arenaMeasurement } from "./measure.ts";
import { reelTrials, type Trial } from "./reel.ts";
import { buildArena } from "./scene.ts";
import { PlayerSetup } from "../ui/player-setup.ts";
import { loadPackages } from "../../package/named.ts";
import { contenderPortrait } from "../render/character-preview.ts";
import { ARENA_SIDES } from "./sides.ts";
import { trialOverlay, type TrialOverlay } from "./trial-overlay.ts";
import { arenaViewSearch, cameraFocuses, normalizeArenaView, readArenaView, type ArenaFocus, type ArenaView } from "./view.ts";

/**
 * **The arena page**: the arena's scene with its solids in a world (`buildArena`), and a bout
 * of two bodies in it (`Duel`). Setup picks the two models and the side the person fights, if
 * any; a bout runs to its verdict, and can be run again from a start a little nearer or farther
 * (`REPLAY_SPREAD`), or again with the right side redrawn.
 *
 * The bout's world steps in a worker (`duelStage`, `src/app/worker/`): the page draws a puppet of each
 * body between the last two steps it holds, and shows what each step's news tells (`DuelNews`), so
 * it keeps its frame rate when the world cannot keep real time and the bout plays in slow motion.
 *
 * A person who takes a side leads it (`ledSide`) in the control mode they pick (`control-mode.ts`): the
 * keys walk it, as the camera sees the ground. Clicking selects an opponent or floor destination, and
 * holding the left button updates that order; where the person aims it, the pointer is its aim and a
 * press strikes. The page turns the keys and pointer into world directions
 * and a ray (`orders-input.ts`, `PlayerLead`) before the worker reads them, so nothing of
 * the camera reaches a mind.
 *
 * Each side shows its choices (`MenuEntry`, `choicePanel`); the person picks one of their side's,
 * ordered as an attack with its skill, limb and region, or lets the mind fight its own way. With
 * pause on choice, the bout holds at the step where their side has a new one (`choiceWatch`), so a
 * bout plays turn by turn, its orders on its tape.
 *
 * The bout is heard for as long as it plays, its verdict's aftermath with it, so the blow that
 * decides it is heard and the fall after it: each body's touches and its air
 * (`src/game/audio/body-sounds.ts`), and what a blow takes off (`debrisCues`).
 *
 * Setup owns `#curtain`, pause owns `#pause-menu`, the verdict is `#bout-end`.
 *
 * The page is `ArenaPage`. Its parts are each side's setup (`PlayerSetup`), the level it shows
 * (`LevelView`), the bodies it draws (`BoutCast`) and its HUD (`BoutHud`).
 */

/** What the setup says of a reel's trial (`Trial`): where it was read, and what the pickers do not show of it. */
function trialNote({ commit, world }: Trial): string {
  const extra = unshown(world.recipe);
  return `Trial from ${commit}${extra.length ? `; also sets ${extra.join(", ")}` : ""}`;
}

/** The pause between one trial's end and the next one's start, with auto-play on, ms. */
const TRIAL_BEAT_MS = 1000;

/**
 * How far either way Replay moves the fighters' starting gap, m, drawn to the millimetre. Too
 * little to see, and enough: a millimetre is already another bout.
 */
const REPLAY_SPREAD = .05;

/** What the camera's focuses are called. */
const FOCUS_NAMES = { both: "Both", left: "Left", right: "Right" } satisfies Record<ArenaFocus, string>;

/** A ray as the worker reads it (`Ray`). */
const vec = ({ x, y, z }: { readonly x: number; readonly y: number; readonly z: number }): Vec3 => [x, y, z];

/** What a blow with a carried item may be read from (`BlowReading`), as its picker names each. */
const READS: Readonly<Record<BlowReading, string>> = { pushed: "As pushed", traced: "Traced" };
/** What a cut may do to a limb's use (`CutReading`), as its picker names each. */
const CUTS: Readonly<Record<CutReading, string>> = { worth: "By damage", depth: "By depth" };

/** The side a Control picker's value names, or null where it names none: the person watches. */
const sideOf = (value: string): Side | null => value === "left" || value === "right" ? value : null;

/** A failure as the page says it. */
const failureText = (error: unknown): string => error instanceof Error ? error.message : String(error);

/** The bout under way. */
interface Bout {
  /** Its world's worker. */
  readonly link: WorldLink<DuelCard>;
  /** The recipe and the specs it was built from. */
  readonly recipe: DuelRecipe;
  readonly specs: Readonly<Record<Side, BodySpec>>;
  /** The side a person leads. */
  person: Side | null;
  /** What its last step told. */
  news: DuelNews | null;
  /** Each side's damaged parts and its mind's inspection, as last told. */
  readonly damage: Record<Side, FighterReading["parts"]>;
  readonly inspected: Record<Side, Inspected | null>;
}

/** The reel the page plays. */
interface PlayedReel {
  readonly link: LinkedReel;
  readonly trials: readonly Trial[];
  /** The trial shown, by its index. */
  at: number;
  /** Whether each trial plays on from the last. */
  auto: boolean;
}

class ArenaPage {
  private readonly context: ScreenContext;
  private readonly world: ArenaWorld;
  /** A reel opened from the Ratings plays its trials in this screen, one after another. */
  private readonly reel: PlayedReel | null;
  private readonly bootNote: HTMLElement;
  private readonly canvas: HTMLCanvasElement;
  private readonly engine: Engine;
  /** The scene, and what is drawn over it: the person's route and the blows' flashes. */
  private readonly arena;
  private readonly routes;
  private readonly flashes;
  private readonly rig;
  private readonly audio: GameAudio;
  private readonly cast: BoutCast;
  private readonly levelView: LevelView;
  /** What a blow with a carried item is read from (`READS`). */
  private readonly readsPicker: HTMLSelectElement;
  /** What a cut does to a limb's use (`CUTS`). */
  private readonly cutsPicker: HTMLSelectElement;
  private readonly meter;
  private readonly measurement;
  private readonly hud: BoutHud;
  /** The ways to lead, under the bar. */
  private readonly controlBar: ControlBar;
  /** The person's keys and pointer on the canvas. */
  private readonly player;

  /** Each side's setup: its pickers and its panel. */
  private readonly sides: Record<Side, PlayerSetup>;
  /** Who the person leads: the Control picker and its field, in the settings. */
  private readonly youPicker: HTMLSelectElement;
  private readonly controlField: HTMLElement;
  private readonly beginButton: HTMLButtonElement;
  /** Whether the bout holds for the person to pick a choice, offered while they lead a side. */
  private readonly choiceBox: HTMLInputElement;
  private readonly speed = new PlaybackSpeed();
  /** What helps the fighters (`helpText`), in the settings. */
  private readonly helpLine: HTMLElement;
  /** The view's fields of the settings. */
  private readonly viewFields: Control[] = [];

  /** The characters of the bout shown, or of the setup. */
  private matchup: Matchup;
  /** The side the person leads in the next bout. */
  private you: Side | null;
  private view: ArenaView;
  private level: ArenaLevel;
  /** The gap on entering the level, m: the address's, or the level's own. Replay draws starts around it. */
  private openingGap: number;
  /** Which of the page's two screens shows. */
  private screen: "setup" | "fight" = "setup";

  /** Each character's dresser, loaded once: its skin, or its shapes if that does not load, which the next bout asks for again. */
  private readonly dressers = new Map<string, Promise<Dresser>>();
  private skeletonArt: Promise<SkeletonArt> | null = null;

  private bout: Bout | null = null;
  /** What each side's controller is called while its bout runs (`listedName`, `controllerLabel`). */
  private controllers: Record<Side, string> = { left: "", right: "" };
  private paused = false;
  private verdictShown = false;
  /** The reel's trial under way, if the bout plays one: it then takes no orders from a person. */
  private trial: Trial | null = null;
  /** A trial's overlays (`trialOverlay`), while the bout plays one. */
  private overlay: TrialOverlay | null = null;
  /** Whether the trial under way has played as long as it was scored, and when the next begins on its own. */
  private trialShown = false;
  private nextTimer: number | undefined;
  /** Whether the bout holds where the person's side has a new choice, and whether it is held so now, for the person to pick. */
  private pauseOnChoice = false;
  private choosing = false;
  /** Whether the bout's world runs in its worker now, and whether its scene is warm enough that it may. */
  private running = false;
  private warm = false;
  /** The person's lead and each side's looks as last sent to the worker, to send only what changed. */
  private leadSent = "";
  private looksSent: Record<Side, string> = { left: "", right: "" };
  /** The world's time last shown, s. */
  private shownTime = 0;
  /** Whether the next frame drawn is the first after a pause in drawing: it takes no time. */
  private firstFrame = true;

  constructor(context: ScreenContext, entry: Contenders | null, world: ArenaWorld, reel: PlayedReel | null) {
    this.context = context;
    this.world = world;
    this.reel = reel;
    this.bootNote = this.need("boot-note");
    const address = context.address;
    // The trial shown puts its choices in the address, so the pickers show them when the reel is left.
    if (reel) context.replace(caseSearch(reel.trials[reel.at]!.world.recipe) + this.reelAt());
    this.canvas = this.need<HTMLCanvasElement>("stage");
    this.engine = gameEngine(this.canvas);
    context.own(() => {
      this.engine.stopRenderLoop();
      this.engine.dispose();
    });
    this.level = readLevel(address.search);
    this.openingGap = readGap(address.search, this.level) ?? LEVELS[this.level].gap.default;
    this.arena = buildArena(this.engine, context.signal);
    const { scene, camera, shadows } = this.arena;
    context.own(() => scene.dispose());
    this.routes = movementRoutes(scene);
    context.own(this.routes.dispose);
    this.flashes = damageFlashes(scene, new Map(SIDES.map(side => [side, ARENA_SIDES[side].colour])));
    context.own(this.flashes.dispose);
    context.signal.throwIfAborted();

    // Setup: each side has a card over its end of the ring, with its portrait, and a panel of its
    // choices. One panel shows at a time, under the ring: the one whose card was chosen.
    this.you = readYou(address.search);
    const contenders = entry ?? arenaContenders(context, readMatchup(address.search));
    this.matchup = { left: contenders.left.player.select.value, right: contenders.right.player.select.value };
    this.view = readArenaView(address.search, this.you);
    this.rig = arenaCameraRig(camera, this.view);
    this.youPicker = this.need<HTMLSelectElement>("you");
    this.controlField = this.youPicker.closest<HTMLElement>("label")!;
    this.youPicker.value = this.you ?? "";
    this.choiceBox = this.need<HTMLInputElement>("pause-on-choice");
    this.helpLine = this.need("arena-help-line");
    this.sides = this.sideSetups(contenders);
    context.own(() => context.remember(this.setupAddress()));

    this.audio = new GameAudio({ mount: this.need("arena-sound") });
    this.need("arena-sound").append(context.music.control);
    context.own(() => this.audio.dispose());
    this.cast = new BoutCast(scene, shadows);
    context.own(() => this.cast.dispose());
    this.levelView = new LevelView(this.arena, this.need<HTMLSelectElement>("arena-level"), this.level, {
      signal: context.signal,
      failed: this.previewFailed,
    });
    context.own(() => this.levelView.dispose());
    this.levelView.picker.addEventListener("change", () => this.levelPicked());
    this.readsPicker = this.need<HTMLSelectElement>("arena-reads");
    for (const [value, label] of Object.entries(READS)) this.readsPicker.append(new Option(label, value));
    this.readsPicker.value = readReads(address.search);
    this.readsPicker.addEventListener("change", () => this.context.replace(new URL(this.setupAddress())));
    this.cutsPicker = this.need<HTMLSelectElement>("arena-cuts");
    for (const [value, label] of Object.entries(CUTS)) this.cutsPicker.append(new Option(label, value));
    this.cutsPicker.value = readCuts(address.search);
    this.cutsPicker.addEventListener("change", () => this.context.replace(new URL(this.setupAddress())));

    this.wireView();
    document.addEventListener("visibilitychange", () => this.sync(), { signal: context.signal });
    context.own(() => this.end());

    this.meter = frameMeter(this.engine, this.speed, context.signal);
    this.controlBar = new ControlBar(context.signal);
    this.hud = new BoutHud(this.need("hud"), {
      settings: [...this.need("arena-settings").children] as HTMLElement[],
      meter: this.meter.element,
      control: this.controlBar.element,
      pauseMenu: this.need("pause-menu"),
      boutEnd: this.need("bout-end"),
    }, reel?.auto ?? false, {
      signal: context.signal,
      // A choice orders an attack on the person's side and resumes the bout.
      pick: (strike, among) => {
        if (!this.bout?.person) return;
        this.bout.link.input({ kind: "attack", strike, among });
        this.setPaused(false);
      },
      toggled: this.requestFrame,
    });
    this.beginButton = this.need<HTMLButtonElement>("begin");
    this.wireBout();
    this.player = playerControls<Ray>(this.canvas, {
      signal: context.signal,
      enabled: this.orders,
      pick: ({ clientX, clientY }) => {
        const pick = pickingCoordinates(this.engine, { clientX, clientY }, this.canvas.getBoundingClientRect());
        const ray = scene.createPickingRay(pick.x, pick.y, null, camera);
        return { origin: vec(ray.origin), direction: vec(ray.direction), length: camera.maxZ };
      },
      order: (ray) => this.bout?.link.input({ kind: "point", ray }),
      floor: (point) => floorUnder(scene, camera, point),
    });
    this.hud.frame.element.append(this.player.stick.element);
    this.wireInput();

    this.measurement = new URLSearchParams(address.search).get("measure") === "1" ? arenaMeasurement(document.body) : null;
    this.engine.onResizeObservable.add(this.requestFrame);
    this.engine.onContextRestoredObservable.add(this.requestFrame);
    context.own(graphics.watch(this.requestFrame));
    context.own(() => this.measurement?.dispose());
    this.hookConsole();
  }

  /**
   * Opens the page. A reel plays from its trial at once: it has no setup of its own. A link that
   * names its matchup opens the bout directly, unless a mind it names could not be read. Otherwise
   * the setup shows, with each side's portrait and then the level's room.
   */
  async open(): Promise<void> {
    const { context, reel } = this;
    const search = context.address.search;
    const linked = readFighters(search);
    const unread = SIDES.flatMap((side) => linked[side].unread ?? []);
    this.bootNote.textContent = [...unread, ...reel ? [trialNote(reel.trials[reel.at]!)] : []].join(" ");
    this.beginButton.disabled = false;
    if (reel) this.playTrial(reel.at);
    else if (context.autostart && namesBout(new URLSearchParams(search)) && unread.length === 0) await this.begin(this.matchup);
    else {
      void Promise.all(SIDES.map((side) => this.sides[side].drawPreview())).then(() => {
        if (!context.signal.aborted && this.screen === "setup") void this.levelView.prepare(this.level);
      });
    }
    context.own(() => unhookConsole("__arena", this.engine));
  }

  // The page's elements and its notes.

  private need<T extends HTMLElement = HTMLElement>(id: string): T {
    return find<T>(id, this.context.root);
  }

  /** Shows the page's part `id`, or takes it away. */
  private show(id: string, shown: boolean): void {
    this.need(id).classList.toggle("gone", !shown);
  }

  private readonly previewFailed = (error: unknown): void => {
    if (!this.context.signal.aborted) this.bootNote.textContent = `Preview unavailable: ${failureText(error)}`;
  };

  /** A skin that does not load is drawn as its plain shapes (`dresserFor`). The page says so, because it looks like the Tactical view. */
  private readonly artMissed = (): void => {
    if (this.context.signal.aborted) return;
    this.bootNote.textContent = "Character art did not load";
  };

  /** The reel's part of the address: its link at the trial shown. Empty where no reel plays. */
  private reelAt(): string {
    const reel = this.reel;
    return reel ? reelHash({ ...reel.link, at: reel.at, auto: reel.auto }) : "";
  }

  // The setup.

  /** Builds each side's setup on its contender's card and panel, with what the address chose for it. */
  private sideSetups(contenders: Contenders): Record<Side, PlayerSetup> {
    const { context, reel } = this;
    // Another character may have been picked while the page loaded.
    const query = new URLSearchParams(context.address.search);
    for (const side of SIDES) if (contenders[side].changed) pickCharacter(query, side, contenders[side].player.select.value, ARENA_START);
    const linked = readFighters(fighterSearch(query));
    const entry = entryRules(reel?.trials[reel.at]!.world.recipe);
    const setup = (side: Side): PlayerSetup => {
      const card = contenders[side];
      const draw = contenderPortrait(card.portrait, context.signal, this.artMissed);
      return new PlayerSetup(card.player, linked[side], {
        entry,
        signal: context.signal,
        base: {},
        leads: () => this.youPicker.value === side,
        warm: (keys) => this.world.warm(side, keys),
        preview: (name, character, garment) => {
          card.paint();
          return draw(name, character, garment).catch(this.previewFailed);
        },
      });
    };
    return { left: setup("left"), right: setup("right") };
  }

  private matchupLabel(side: Side): string {
    return characterNamed(this.matchup[side]).label;
  }

  /** The characters the pickers show. */
  private fromPickers(): Matchup {
    return { left: this.sides.left.character, right: this.sides.right.character };
  }

  /** The matchup with the right side drawn again by chance, of the characters that can play its choices. */
  private redrawn(): Matchup {
    const able = CHARACTERS.filter((character) => this.sides.right.canPlay(character));
    return { ...this.matchup, right: able[Math.floor(Math.random() * able.length)] ?? this.matchup.right };
  }

  /** The address of the setup as its pickers stand: what a visit to the page later opens with. */
  private setupAddress(): string {
    const address = this.context.address;
    const query = new URLSearchParams(address.search);
    query.set("level", this.levelView.picker.value);
    query.set("reads", this.readsPicker.value);
    query.set("cuts", this.cutsPicker.value);
    for (const side of SIDES) this.sides[side].write(query, side);
    return new URL(arenaViewSearch(youSearch(fighterSearch(query), sideOf(this.youPicker.value)), this.view), address).href;
  }

  /** Another level is picked: the address takes it, with its own gap where the address's does not fit it, and its room is built. */
  private levelPicked(): void {
    const draft = new URL(this.setupAddress());
    this.level = readLevel(draft.search);
    const gap = readGap(draft.search, this.level);
    if (gap === undefined) draft.searchParams.delete("gap");
    this.openingGap = gap ?? LEVELS[this.level].gap.default;
    this.context.replace(draft);
    void this.levelView.prepare(this.level);
  }

  private dresser(character: string): Promise<Dresser> {
    let found = this.dressers.get(character);
    if (!found) {
      found = dresserFor(character, this.arena.scene, {
        skeletonArt: () => this.skeletonArt ??= loadSkeletonArt().catch((error: unknown) => {
          this.skeletonArt = null;
          throw error;
        }),
        shapes: () => {
          this.dressers.delete(character);
          this.artMissed();
        },
      });
      this.dressers.set(character, found);
    }
    return found;
  }

  /** Shows the setup: the bout is over. Leaving a reel opens the setup of the trial last shown, with its choices in the pickers. */
  private setup(): void {
    if (this.trial) {
      this.context.navigate(arenaViewSearch(caseSearch(this.trial.world.recipe), this.view), { setup: true });
      return;
    }
    this.end();
    this.setPaused(false);
    this.show("bout-end", false);
    this.show("curtain", true);
    this.screen = "setup";
    this.context.music.play("calm");
    for (const side of SIDES) this.sides[side].show(this.matchup[side]);
  }

  // The view.

  /** Shows the scene and the bodies in the view chosen. */
  private applyView(): void {
    this.levelView.profile.setView(this.view.view);
    this.meter.reset();
    this.cast.show(this.view.view);
  }

  private chooseView(patch: Partial<ArenaView>): void {
    const address = this.context.address;
    this.view = normalizeArenaView({ ...this.view, ...patch }, this.you);
    this.rig.choose(this.view);
    this.applyView();
    this.requestFrame();
    this.context.replace(arenaViewSearch(address.search, this.view) + address.hash);
    for (const control of this.viewFields) control.refresh();
  }

  /** The view's fields, in the settings. */
  private wireView(): void {
    const choose = (patch: Partial<ArenaView>) => this.chooseView(patch);
    // The focus is asked only of a camera that offers more than one.
    const focus = following(() => this.view.camera, (mode) => {
      const focuses = cameraFocuses(mode).map((value) => ({ value, name: FOCUS_NAMES[value] }));
      const picker = choice("Focus", focuses, () => this.view.focus, (picked) => choose({ focus: picked }));
      return when(() => cameraFocuses(mode).length > 1, picker);
    });
    this.viewFields.push(...viewControls(() => this.view, choose), focus);
    this.need("arena-view-fields").append(...this.viewFields.map((control) => control.element));
  }

  // The bout: its running, its end and its beginning.

  /** Runs the bout's world while it is shown: warm, not paused, not loading, and its tab visible. */
  private sync(): void {
    const run = this.bout !== null && this.warm && !this.paused && !this.context.busy && document.visibilityState === "visible";
    if (run === this.running) return;
    this.running = run;
    this.bout?.link.run(run);
  }

  /** Ends the bout under way, if any, and frees what was drawn of it. */
  private end(): void {
    this.routes.update([]);
    this.flashes.clear();
    this.context.root.classList.remove("is-draining");
    this.choosing = false;
    this.hud.reset();
    this.cast.clear();
    this.bout?.link.dispose();
    this.bout = null;
    this.verdictShown = false;
    this.running = false;
    this.warm = false;
    this.leadSent = "";
    this.looksSent = { left: "", right: "" };
    this.overlay?.dispose();
    this.overlay = null;
    this.trial = null;
    this.trialShown = false;
    clearTimeout(this.nextTimer);
  }

  /** Pauses or resumes the bout: paused for the menu, or for the person to pick a choice (`why: "choice"`), which shows no menu. */
  private setPaused(value: boolean, why: "menu" | "choice" = "menu"): void {
    const decided = !!this.bout?.news?.verdict;
    this.paused = value && this.bout !== null && !decided;
    this.choosing = this.paused && why === "choice";
    this.show("pause-menu", this.paused && !this.choosing);
    this.hud.showChoosing(this.choosing);
    this.hud.frame.pauseButton.hidden = !this.bout || decided;
    this.hud.frame.showPaused(this.paused);
    this.audio.setActive(!this.paused && this.bout !== null);
    this.sync();
    this.requestFrame();
  }

  /** Begins a bout of `next`: the reel's trial `given`, or the one the pickers make, from a start drawn again where `restart`. */
  private async begin(next: Matchup, given: Trial | null = null, restart = false): Promise<void> {
    if (this.beginButton.disabled) return;
    if (!given && !this.playable(next)) return;
    this.beginButton.disabled = true;
    try {
      await this.context.loading((paint) => this.prepare(next, given, restart, paint));
      if (!this.context.signal.aborted) this.canvas.focus();
    } catch (error) {
      if (this.context.signal.aborted) return;
      this.setup();
      this.bootNote.textContent = failureText(error);
    } finally {
      this.beginButton.disabled = false;
    }
  }

  /**
   * Whether the pickers make a bout of `next` that can be played: each side's attributes are read
   * from its panel, and its character and its mind are checked. Where not, the page says why. A
   * mind with a fault is not played, nor another in its place.
   */
  private playable(next: Matchup): boolean {
    const faults = SIDES.flatMap((side) => this.sides[side].problems(next[side]).map((fault) => `${ARENA_SIDES[side].label}: ${fault}`));
    this.bootNote.textContent = faults.join("; ");
    return faults.length === 0;
  }

  /** The address of a new bout of the pickers' choices, which plays this very bout again. */
  private boutAddress(restart: boolean): string {
    const { matchup, sides } = this;
    const query = new URLSearchParams(this.context.address.search);
    for (const side of SIDES) sides[side].write(query, side, matchup[side]);
    // The start drawn, within what the level allows, goes in the address, so the link plays this very bout again.
    if (restart) {
      const { min, max } = LEVELS[this.level].gap;
      const nearest = Math.max(min, this.openingGap - REPLAY_SPREAD);
      const farthest = Math.min(max, this.openingGap + REPLAY_SPREAD);
      query.set("gap", String(Number((nearest + Math.random() * (farthest - nearest)).toFixed(3))));
    }
    return arenaViewSearch(youSearch(fighterSearch(query), this.you), this.view);
  }

  /** Builds the bout of `next` in its worker and draws it, under the loading screen, whose `stage` names what is being prepared. */
  private async prepare(next: Matchup, given: Trial | null, restart: boolean, paint: () => Promise<void>): Promise<void> {
    const { context, sides } = this;
    const address = context.address;
    this.matchup = next;
    if (given) {
      const query = new URLSearchParams(caseSearch(given.world.recipe));
      for (const side of SIDES) writeGarment(query, side, next[side], sides[side].picked);
      context.replace(arenaViewSearch(fighterSearch(query), this.view) + this.reelAt());
    } else context.replace(this.boutAddress(restart));
    // The bout: the trial's recipe, or the one the address and the pickers make.
    const recipe = given?.world.recipe ?? recipeOf(address.search, this.level);
    const shown = bySeat((side) => duelBody(recipe, side).character);
    const [dressers] = await Promise.all([
      Promise.all(SIDES.map(async (side) => [side, await this.dresser(shown[side])] as const)),
      this.levelView.prepare(recipe.level ?? "open"),
    ]);
    context.signal.throwIfAborted();
    this.end();
    this.trial = given;
    this.audio.reset();
    const linked = readFighters(address.search);
    this.controllers = bySeat((side) => listedName(linked[side].mind) ?? controllerLabel(linked[side]));
    // A trial plays its own orders; a person leads their side of a new bout.
    const person = given ? null : this.you;
    const timing = given?.world.timing === undefined ? {} : { timing: given.world.timing };
    const link = await this.world.open<DuelCard>({ kind: "duel", start: {
      recipe,
      tape: given?.world.tape ?? [],
      played: given?.played ?? null,
      ...given ? { engine: given.world.engine, ...timing } : {},
      person,
      hold: this.pauseOnChoice,
      traced: given !== null,
    } }, readPlayback(address.search, this.speed));
    const specs = { left: duelSpec(recipe, "left"), right: duelSpec(recipe, "right") };
    const damage = { left: [], right: [] };
    const bout: Bout = { link, recipe, specs, person, news: null, damage, inspected: { left: null, right: null } };
    this.bout = bout;
    this.listen(bout);
    this.cast.draw(link, specs, new Map(dressers), bySeat((side) => wornBy(shown[side], 0, sides[side].garment(shown[side]))));
    if (given) this.overlay = trialOverlay(this.arena.scene);
    this.rig.reset();
    this.applyView();
    this.showBout(bout, given);
    this.frame();
    this.readout();
    await paint();
    await warmScene(this.arena.scene, context.signal);
    this.firstFrame = true;
    this.warm = true;
  }

  /** Hears `bout`'s news while it is the bout under way: what each step told, shown and played. */
  private listen(bout: Bout): void {
    const read = { left: inspectionReader(), right: inspectionReader() };
    const news = ({ duel, hits, held }: StageNews): void => {
      if (this.bout !== bout || !duel) return;
      bout.news = duel;
      for (const side of SIDES) {
        const { hud, inspected } = duel.sides[side];
        if (hud.parts) bout.damage[side] = hud.parts;
        if (inspected) bout.inspected[side] = read[side](inspected);
      }
      this.flashes.add(hits ?? []);
      if (duel.trace) this.overlay?.add(duel.trace);
      if (held) this.setPaused(true, "choice");
      if (this.paused || duel.done) this.requestFrame();
    };
    const fault = (message: string): void => {
      if (this.bout === bout) this.bootNote.textContent = `The bout stopped: ${message}`;
    };
    bout.link.listen({ news, fault });
    const hear = ({ duel }: StageNews, due: number): void => {
      if (this.bout === bout && duel) this.audio.hear(duel, due);
    };
    bout.link.listen({ early: () => this.audio.early, news: hear });
  }

  /** Shows the fight's screen for `bout`: its HUD, with each side's mind, and the reel's line where it plays the trial `given`. */
  private showBout(bout: Bout, given: Trial | null): void {
    const reel = this.reel;
    this.controlField.hidden = given !== null;
    this.showControl();
    const fighters = duelFighters(bout.recipe, defaultMind);
    for (const side of SIDES) {
      const inspector = mindInspector(fighters[side].mind, bout.specs[side], () => this.bout === bout ? bout.inspected[side] : null);
      this.hud.columns[side].bind(bout.specs[side], inspector);
    }
    if (given && reel) {
      const read = given.outcome === null ? "" : `; read as ${given.outcome}`;
      this.hud.showTrial(`Trial ${reel.at + 1} of ${reel.trials.length}: ${given.condition}${read}`, reel.at + 1 < reel.trials.length);
    } else this.hud.showTrial(null, false);
    for (const id of ["random-replay", "bout-end-random"]) this.need(id).hidden = given !== null;
    this.hud.frame.shown = true;
    this.show("curtain", false);
    this.show("bout-end", false);
    this.setPaused(false);
    this.screen = "fight";
    this.context.music.play("fight");
  }

  private showControl(): void {
    const person = this.bout?.person ?? null;
    this.choiceBox.closest("label")!.hidden = person === null;
    this.controlBar.element.hidden = this.player.stick.element.hidden = person === null;
    this.hud.showControl(person, (side) => this.matchupLabel(side));
  }

  /** Plays the reel's trial `k`. */
  private playTrial(k: number): void {
    const reel = this.reel!;
    reel.at = k;
    const one = reel.trials[k]!;
    void this.begin(bySeat((side) => duelBody(one.world.recipe, side).character), one);
  }

  /**
   * The bout under way again: the trial as it was recorded, or a new bout of the pickers' choices
   * from a start drawn again. The minds draw nothing by chance, so the same start is the same bout
   * to the bit; another start is another bout, as an evaluation's bouts differ by their gaps.
   */
  private replay(): void {
    if (this.trial) this.playTrial(this.reel!.at);
    else void this.begin(this.matchup, null, true);
  }

  /** The buttons of the setup, the pause menu, the verdict and the HUD. */
  private wireBout(): void {
    const { choiceBox, context, hud, reel } = this;
    const address = context.address;
    choiceBox.addEventListener("change", () => {
      choiceBox.blur();
      this.pauseOnChoice = choiceBox.checked;
      this.bout?.link.input({ kind: "hold", hold: this.pauseOnChoice });
    });
    hud.goOn.addEventListener("click", () => {
      hud.goOn.blur();
      this.setPaused(false);
    });
    this.beginButton.addEventListener("click", () => {
      this.beginButton.blur();
      this.you = sideOf(this.youPicker.value);
      void this.begin(this.fromPickers());
    });
    const { pauseButton } = hud.frame;
    for (const button of [pauseButton, this.need("resume")]) {
      button.addEventListener("click", () => {
        button.blur();
        this.setPaused(button === pauseButton && !this.paused);
      });
    }
    for (const id of ["restart", "bout-end-replay"]) this.need(id).addEventListener("click", () => this.replay());
    for (const id of ["random-replay", "bout-end-random"]) this.need(id).addEventListener("click", () => void this.begin(this.redrawn()));
    for (const id of ["leave", "bout-end-leave"]) this.need(id).addEventListener("click", () => this.setup());
    this.need<HTMLButtonElement>("to-menu").addEventListener("click", () => context.navigate(MENU_HREF));
    if (!reel) return;
    const back = reel.link.back;
    if (back) {
      const link = this.need<HTMLAnchorElement>("case-back");
      const button = this.need<HTMLButtonElement>("bout-end-back");
      link.href = back;
      link.hidden = false;
      button.hidden = false;
      button.addEventListener("click", () => context.navigate(back));
    }
    hud.nextButton.addEventListener("click", () => {
      hud.nextButton.blur();
      this.playTrial(reel.at + 1);
    });
    hud.autoBox.addEventListener("change", () => {
      hud.autoBox.blur();
      reel.auto = hud.autoBox.checked;
      context.replace(address.search + this.reelAt());
      clearTimeout(this.nextTimer);
      if (reel.auto && this.trialShown && reel.at + 1 < reel.trials.length) this.playNextSoon(reel);
    });
  }

  /** Plays `reel`'s next trial after a beat. */
  private playNextSoon(reel: PlayedReel): void {
    this.nextTimer = window.setTimeout(() => this.playTrial(reel.at + 1), TRIAL_BEAT_MS);
  }

  // The person's input.

  /** Whether the person's pointer gives their side an order now. */
  private readonly orders = (): boolean => {
    return !!this.bout?.person && !this.paused && this.screen === "fight" && !this.bout.news?.verdict;
  };

  /** Lets go of every key and button, and forgets the lead last sent. */
  private releaseInput(): void {
    this.player.reset();
    this.leadSent = "";
  }

  /** The Control picker, the keys, the window's focus and the camera's pointer. */
  private wireInput(): void {
    const signal = this.context.signal;
    this.youPicker.addEventListener("change", () => this.leadPicked());
    window.addEventListener("keydown", (event) => this.keyed(event), { signal });
    // Losing focus pauses the bout, and lets go of every key and button: their releases are not heard.
    window.addEventListener("blur", () => {
      this.releaseInput();
      if (this.bout && !this.bout.news?.verdict) this.setPaused(true);
    }, { signal });
    cameraControls(this.canvas, { signal, enabled: () => this.screen === "fight", orders: this.orders, camera: {
      orbit: (dx, dy) => {
        this.rig.orbit(dx, dy);
        this.requestFrame();
      },
      zoom: (factor) => {
        this.rig.zoom(factor);
        this.requestFrame();
      },
    } });
  }

  /** The person takes another side of the bout under way, or none. */
  private leadPicked(): void {
    const { bout, context } = this;
    this.youPicker.blur();
    if (!bout || this.trial) return;
    const next = sideOf(this.youPicker.value);
    if (next === bout.person) return;
    this.releaseInput();
    this.you = next;
    bout.person = next;
    this.routes.update([]);
    bout.link.input({ kind: "control", side: next });
    this.showControl();
    for (const side of SIDES) {
      this.hud.columns[side].choices.reset();
      this.sides[side].nameControl();
    }
    context.replace(youSearch(context.address.search, this.you) + context.address.hash);
    this.setPaused(this.paused);
    this.readout();
  }

  private keyed(event: KeyboardEvent): void {
    if (event.target instanceof HTMLElement && event.target.matches("input, select, textarea")) return;
    const helping = !this.need("help").classList.contains("gone");
    if (event.key === "?" || event.key === "Escape" && helping) {
      this.show("help", !helping);
      return;
    }
    if (!this.bout) return;
    if (event.key === " " || event.key === "Escape") {
      event.preventDefault();
      if (!this.bout.news?.verdict) this.setPaused(!this.paused);
    } else if (event.key === "r" || event.key === "R") this.replay();
  }

  /** Sends the person's keys to their side, as the camera sees the ground, where they changed. */
  private steer(): void {
    if (!this.bout?.person) return;
    const lead = this.player.sample({ x: -Math.sin(this.rig.azimuth), z: -Math.cos(this.rig.azimuth) });
    const sent = JSON.stringify(lead);
    if (sent === this.leadSent) return;
    this.leadSent = sent;
    this.bout.link.input({ kind: "lead", lead });
  }

  // A frame: the camera, the bodies, and what the bout's news says.

  /** Frames the screen shown. A still view reaches the chosen framing in its one draw. */
  private frame(still = false): void {
    const { camera } = this.arena;
    const fighting = this.screen === "fight" && this.bout !== null;
    if (still) this.rig.reset();
    this.rig.cover(this.coveredByEnd());
    const seconds = still ? Infinity : this.engine.getDeltaTime() / 1000;
    this.rig.frame(this.screen, this.cast.subjects, seconds, this.engine.getAspectRatio(camera));
    this.audio.setView(camera.position, { x: Math.sin(this.rig.azimuth), z: Math.cos(this.rig.azimuth) });
    this.arena.clearSight(fighting ? this.cast.bodies.map((body) => body.centre) : []);
  }

  /**
   * What the bout's end covers of the stage, from the edge it lies nearer, with room under the
   * fighters for their life bars; null while it is not shown.
   */
  private coveredByEnd(): Covered | null {
    if (!this.verdictShown && !this.trialShown) return null;
    const stage = this.canvas.getBoundingClientRect();
    const end = this.need("bout-end").getBoundingClientRect();
    const above = end.bottom - stage.top;
    const below = stage.bottom - end.top;
    const room = barRoom(stage, LIFE_BAR.duel);
    const covered = above < below ? { top: above, bottom: room } : { top: 0, bottom: below + room };
    return { top: covered.top / stage.height, bottom: covered.bottom / stage.height };
  }

  /** Poses every body between `at`'s frames. */
  private pose(at: Between): void {
    this.cast.pose(at);
    this.shownTime = at.from[0]! + (at.to[0]! - at.from[0]!) * at.share;
    this.flashes.update(this.shownTime);
  }

  /** Shows what the bout's last news says: the person's route, each side's column, the clock, and the bout's end once. */
  private readout(): void {
    const { bout, trial } = this;
    const news = bout?.news;
    if (!bout || !news) return;
    const own = bout.person ? news.sides[bout.person] : null;
    const route = own && !news.verdict ? [{ from: own.feet, points: own.route ?? [], forced: false, attacking: own.target !== null,
      goal: own.led?.going ? own.led.told ? "person" as const : "own" as const : null }] : [];
    this.controlBar.show(own?.led?.told || !control.terms.auto ? this.player.source : "auto");
    this.routes.update(route);
    this.showDraining(bout, news);
    const time = news.start + (news.verdict?.time ?? news.clock);
    for (const side of SIDES) this.showSide(side, bout, news, time);
    this.hud.frame.showClock(`${(news.verdict?.time ?? news.clock).toFixed(1)} s${trial ? " · replay" : ""}`);
    const help = this.helpText(bout, news);
    this.helpLine.textContent = help;
    this.helpLine.parentElement!.hidden = help === "";
    if (trial && news.done && !this.trialShown) this.showTrialEnd(trial, news);
    if (!trial && news.verdict && !this.verdictShown) this.showVerdict(news.verdict);
  }

  /** Marks the page while an end rule drains the fighters. The pulse follows the bout's clock, so pause and slow motion hold it too. */
  private showDraining(bout: Bout, news: DuelNews): void {
    const root = this.context.root;
    const draining = !news.verdict && (bout.recipe.ends ?? GAME_ENDS).some((config) => {
      const rule = endRuleOf(config);
      return (rule.drained?.(news.clock, { ...rule.defaults, ...config }) ?? 0) > 0;
    });
    root.classList.toggle("is-draining", draining);
    if (draining) root.style.setProperty("--drain-opacity", String(.75 + .25 * Math.cos(news.clock * Math.PI)));
  }

  /**
   * Shows a side's column at the bout's `time`, and tells the worker what the page looks at of the
   * side. The column is open where a click on its figure opened it, and while its person picks a choice from it.
   */
  private showSide(of: Side, bout: Bout, news: DuelNews, time: number): void {
    const column = this.hud.columns[of];
    const side = news.sides[of];
    const leads = bout.person === of && !news.verdict;
    const picking = leads && this.choosing;
    const open = column.expand(picking);
    const look = column.look(picking);
    const looked = JSON.stringify(look);
    if (looked !== this.looksSent[of]) {
      this.looksSent[of] = looked;
      bout.link.input({ kind: "look", side: of, ...look });
    }
    column.condition.render({ ...side.hud, parts: bout.damage[of] }, time);
    if (!open) return;
    column.bar.value = this.cast.fighters.get(of)?.body.life ?? 1;
    // What its line says: the verdict, its time down, or what it is doing, which the style sheet hides where its chips show it.
    const saying = news.verdict ? "verdict" : side.down ? "down" : side.hud.now.length ? "doing" : "plain";
    if (column.status.dataset.kind !== saying) column.status.dataset.kind = saying;
    column.status.textContent = this.statusText(of, bout, news);
    column.refreshMind();
    column.target.hidden = !leads || side.target === null;
    column.target.textContent = side.target === null ? "" : `Target: ${ARENA_SIDES[side.target as Side]?.label ?? side.target}`;
    column.choices.refresh(() => side.menu ?? null, { picks: leads, opens: picking });
  }

  /** A side's line: the verdict, its time down, or its controller and what it is doing. */
  private statusText(of: Side, bout: Bout, news: DuelNews): string {
    const side = news.sides[of];
    if (news.verdict) return news.verdict.winner === null ? "Draw" : news.verdict.winner === of ? "Winner" : "Defeated";
    if (!side.down) return `${this.controllers[of]} - ${side.phase}`;
    const recovery = bout.recipe.recoverySeconds;
    if (side.downFor === null || !recovery) return `${side.holder} - getting up`;
    return `${side.holder} - ${Math.max(0, recovery - side.downFor).toFixed(1)} s recovery left`;
  }

  /**
   * What helps the fighters, a line of the settings: while either side is helped, each side's
   * steadiness, per cent of its weight (the link's, or its character's); while either is hasted,
   * each side's haste, per cent over a person's, signed. Empty where neither is.
   */
  private helpText(bout: Bout, news: DuelNews): string {
    const helped = SIDES.some((side) => news.sides[side].assisted);
    const steadiness = SIDES.map((side) => bout.recipe.steadiness?.[side] ?? bout.specs[side].attributes.steadiness.value);
    const haste = SIDES.map((side) => bout.specs[side].attributes.haste.value);
    const hasted = haste.some((h) => h !== HUMAN_HASTE.value);
    return [
      ...helped ? [`steadiness ${steadiness.join(" / ")} %`] : [],
      ...hasted ? [`haste ${haste.map(hasteText).join(" / ")} %`] : [],
    ].join(" · ");
  }

  /** Shows a trial's end where it was scored: its verdict, if any, and its outcome as it was read. */
  private showTrialEnd(trial: Trial, news: DuelNews): void {
    const reel = this.reel!;
    const { verdict } = news;
    const last = reel.at + 1 >= reel.trials.length;
    this.trialShown = true;
    this.need("bout-end").style.setProperty("--side-colour", verdict?.winner ? ARENA_SIDES[verdict.winner].colour : "var(--hot)");
    const outcome = trial.outcome === null ? "" : `: ${trial.outcome}`;
    this.need("bout-verdict").textContent = `Trial ${reel.at + 1} of ${reel.trials.length}${outcome}`;
    const decided = verdict ? `${verdict.winner ? `${this.matchupLabel(verdict.winner)} ` : ""}${endingText(verdict.ending)} · ` : "";
    this.need("bout-ending").textContent = `${trial.condition} · ${decided}${news.clock.toFixed(1)} s`;
    this.show("bout-end", true);
    this.hud.frame.pauseButton.hidden = true;
    if (reel.auto && !last) this.playNextSoon(reel);
  }

  /** Shows the bout's verdict. */
  private showVerdict({ winner, ending, time }: Verdict): void {
    this.hud.frame.pauseButton.hidden = true;
    this.verdictShown = true;
    this.need("bout-end").style.setProperty("--side-colour", winner ? ARENA_SIDES[winner].colour : "var(--hot)");
    this.need("bout-verdict").textContent = winner ? `${ARENA_SIDES[winner].label} wins${winner === this.you ? " (you)" : ""}` : "Draw";
    this.need("bout-ending").textContent = `${winner ? `${this.matchupLabel(winner)} ` : ""}${endingText(ending)} · ${time.toFixed(1)} s`;
    this.show("bout-end", true);
    this.context.music.play("calm");
  }

  private readonly requestFrame = (): void => {
    this.engine.runRenderLoop(this.render);
  };

  /** Draws a frame, and stops drawing once a held world's view is complete. */
  private readonly render = (): void => {
    const { bout, engine, meter } = this;
    const { scene } = this.arena;
    this.sync();
    if (this.context.busy) {
      this.firstFrame = true;
      meter.reset();
      return;
    }
    // A held world is still once the moment drawn has reached its last frame.
    const still = (this.paused || bout?.news?.done === true) && (bout?.link.caughtUp() ?? true);
    if (this.firstFrame) meter.reset();
    const shownBefore = this.shownTime;
    const timing = meter.frame(() => {
      const seconds = this.firstFrame ? 0 : engine.getDeltaTime() / 1000;
      this.firstFrame = false;
      if (bout) this.drawBout(bout, still);
      if (!still && this.levelView.profile.view === "world") this.arena.burn(seconds);
      // The bout's end shows before the camera frames what it leaves uncovered.
      this.readout();
      this.frame(still);
      if (!this.context.busy) this.steer();
      this.audio.update();
      this.overlay?.update();
      scene.render(true, still);
    });
    const active = this.running && !!bout && !bout.news?.verdict && !bout.news?.done;
    const simulated = this.shownTime - shownBefore;
    this.measurement?.record({ ...timing, simulated, time: this.shownTime, hz: bout?.link.hz ?? 0, active });
    // A view change can need fresh shaders. Keep drawing until the frozen view is complete.
    if (still && drawnReady(scene)) {
      engine.stopRenderLoop(this.render);
      meter.idle();
      this.firstFrame = true;
    }
  };

  /** Poses `bout`'s bodies at the moment drawn, which is its newest frame where the world is `still`. */
  private drawBout(bout: Bout, still: boolean): void {
    const { link } = bout;
    const received = link.received();
    const now = performance.now();
    this.meter.world(received, this.running ? link.newest[2]! : 0);
    const newest = link.newest;
    this.pose(still ? { from: newest, to: newest, share: 1 } : link.between(now));
  }

  /** Takes `steps` steps in the worker, then draws the newest, as a hidden tab needs. */
  private async step(steps = 1): Promise<void> {
    const bout = this.bout;
    if (!bout) return;
    await bout.link.step(steps);
    const newest = bout.link.newest;
    this.pose({ from: newest, to: newest, share: 1 });
    this.readout();
    this.frame();
    this.arena.scene.render();
  }

  /**
   * From a console, `__arena`: the bout's world (`WorldLink`, its tape by `world.tape()`), its
   * verdict, its bodies' puppets, and `step(n)`.
   */
  private hookConsole(): void {
    const bout = () => this.bout;
    const cast = this.cast;
    Object.assign(window, { __arena: {
      get world() {
        return bout()?.link ?? null;
      },
      get verdict() {
        return bout()?.news?.verdict ?? null;
      },
      get puppets() {
        return cast.bodies.map((body) => body.puppet);
      },
      step: (steps?: number) => this.step(steps),
      scene: this.arena.scene,
      engine: this.engine,
    } });
  }
}

/** Opens the Arena in `context`: on `entry`'s contenders where the setup was already painted, its worlds built by `arenaWorld`. */
export async function bootArena(context: ScreenContext, entry: Contenders | null, arenaWorld: ArenaWorld): Promise<void> {
  const bootNote = find("boot-note", context.root);
  const link = readReel(context.address.hash);
  if (isRefused(link)) {
    bootNote.textContent = link.refused;
    return;
  }
  const trials = link ? await reelTrials(link) : null;
  if (isRefused(trials)) {
    bootNote.textContent = trials.refused;
    return;
  }
  await loadPackages(trials);
  context.signal.throwIfAborted();
  const reel = link && trials ? { link, trials, at: link.at, auto: link.auto } : null;
  await new ArenaPage(context, entry, arenaWorld, reel).open();
}
