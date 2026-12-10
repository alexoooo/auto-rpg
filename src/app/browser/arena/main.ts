import { arenaContenders } from "./contenders.ts";
import type { SkeletonArt } from "../../../core/bodies/human/skeleton-art.ts";
import { unhookConsole } from "../console-hook.ts";
import { sceneProfile } from "../render/scene-profile.ts";
import { solidGeometry } from "../render/solid-geometry.ts";
import { drawnReady, warmScene } from "../render/ready.ts";
import { arenaMeasurement } from "./measure.ts";
import { frameMeter } from "../ui/frame-meter.ts";
import { movementRoutes } from "../render/movement-routes.ts";
import { pickingCoordinates } from "../render/picking.ts";
import { Engine } from "@babylonjs/core/Engines/engine.js";
// `scene.createPickingRay` is this module's patch: without it the build compiles and the ray is missing.
import "@babylonjs/core/Culling/ray.js";
import { Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import { appearanceFor, appearancesFor, type Appearance } from "../../../game/appearance/appearance.ts";
import { contenderPortrait } from "../render/character-preview.ts";
import { arenaSolids } from "../../../game/arena/solids.ts";
import type { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import { buildArena } from "./scene.ts";
import { LEVELS, type ArenaLevel } from "../../../game/arena/levels.ts";
import { MENU_HREF } from "../../../game/route.ts";
import type { ScreenContext } from "../ui/screen.ts";
import { need as find } from "../dom.ts";
import { GameAudio } from "../audio/game-audio.ts";
import { isRefused } from "../../../core/refusal.ts";
import { CHARACTERS, characterNamed, modelHolding, modelHolds, modelLabel, resolveCharacterChecked, type BodyModel } from "../../../core/bodies/models.ts";
import type { SkillChoices } from "../../../core/bodies/spec/body.ts";
import { attributeEditor } from "../ui/attribute-editor.ts";
import { skillEditor } from "../ui/skill-editor.ts";
import { writeSkills } from "../../../game/skill-link.ts";
import { writeAttributes } from "../../../game/attribute-link.ts";
import { HELD, heldName, withLoadout, type Loadout } from "../../../core/bodies/items/held.ts";
import { HUMAN_HASTE, hasteText } from "../../../core/bodies/human/attributes.ts";
import type { SkinView } from "../render/skin-view.ts";
import { loadSkeletonArt } from "../render/skeleton-skin.ts";
import { drawBody, drawHeld, type BodyShapes } from "../render/body-shapes.ts";
import { dresserFor, type Dresser } from "../render/dress.ts";
import { handsOf } from "../render/strike-hands.ts";
import { puppetBody, type Puppet } from "../render/puppet.ts";
import { bodyBetween, posePuppet, readPlayback, type arenaWorldWorker, type Between, type WorldLink } from "../worker/client.ts";
import { inspectionReader, type Inspected } from "../../worker/inspection.ts";
import type { FighterReading } from "../../../game/arena/fighter-readout.ts";
import type { DuelCard, DuelNews, Ray } from "../../worker/duel-stage.ts";
import { duelMinds, duelSpec, entryRules, SIDES, type DuelRecipe } from "../../../game/arena/duel.ts";
import { trialOverlay } from "./trial-overlay.ts";
import { endingText, endRuleOf, GAME_ENDS } from "../../../game/arena/end-rule.ts";
import { caseSearch, readReel, reelHash, unshown } from "./case-link.ts";
import { reelTrials, type Trial } from "./reel.ts";
import { MATCHUP_PARAM, arenaAttributes, arenaSkills, appearanceSearch, readAppearances, matchupSearch, readGap, readLevel, readLoadouts, readMatchup, readYou, youSearch, matchupModels, type Matchup } from "../../../game/arena/matchup.ts";
import { CONTROLS, controllerLabel, controlCharacter, controlName, controlsFor, defaultControl, readControls, recipeOf, linkedMind, mindsSearch, unreadMinds } from "../setup.ts";
import { allParts, partOf, skillsFor, treeData, treeObeys, MINDS, defaultMind, GAME_MINDS } from "../../catalog.ts";
import { frontierFor } from "../../frontier.ts";
import { mindEditor } from "../ui/mind-editor.ts";
import { notesOf, type NoteLevel } from "../ui/mind-notes.ts";
import { mindInspector } from "../ui/mind-inspector.ts";
import type { MindConfig } from "../../../minds/catalog/config.ts";
import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import { arenaCameraRig, type ArenaSubjects } from "./camera.ts";
import { arenaViewSearch, cameraFocuses, normalizeArenaView, readArenaView, type ArenaFocus, type ArenaView } from "./view.ts";
import { choice, following, when, type Control } from "../ui/controls.ts";
import { viewControls } from "../ui/view-controls.ts";
import { floatingPanel } from "../ui/floating-panel.ts";
import { cameraControls } from "../ui/camera-controls.ts";
import { cameraSubject } from "../render/orbit-camera.ts";
import { playerControls } from "../ui/player-controls.ts";
import type { BodySpec } from "../../../core/bodies/spec/body.ts";
import type { Vec3 } from "../../../core/quantity.ts";
import { ARENA_SIDES } from "./sides.ts";
import { sideHighlights } from "./side-highlights.ts";
import { fighterHud } from "./fighter-hud.ts";
import { choicePanel } from "../ui/choices.ts";
import type { ArenaSeat as Side } from "../../../game/arena/seat.ts";
import { damageFlashes } from "../render/damage-flashes.ts";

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
 * A person who takes a side leads it as a team of one (`teamOfOne`) under the party's Commander,
 * which picks no foe untold and gives the side its orders (`Duel.order`): the keys walk it, as the
 * camera sees the ground. Clicking selects an opponent or floor destination;
 * holding the left button updates that order. The page turns the keys and pointer into world directions
 * and a ray (`orders-input.ts`, `PlayerLead`) before the worker's Commander reads them, so nothing of
 * the camera reaches a mind.
 *
 * Each side shows its choices (`MenuEntry`, `choicePanel`); the person picks one of their side's,
 * ordered as an attack with its skill, limb and region, or lets the mind fight its own way. With
 * pause on choice, the bout holds at the step where their side has a new one (`choiceWatch`), so a
 * bout plays turn by turn, its orders on its tape.
 *
 * The bout is heard until its verdict: each body's touches and its air
 * (`src/game/audio/body-sounds.ts`), and what a blow takes off (`debrisCues`). The verdict silences
 * it with the cues not played yet, so what decides the bout is not heard.
 *
 * Setup owns `#curtain`, pause owns `#pause-menu`, the verdict is `#bout-end`.
 */

/** What a hand may hold, by name, as the pickers show it. */
const loadoutName = (loadout: Loadout): string => `Left: ${heldName(loadout.left)}, right: ${heldName(loadout.right)}`;
/** A note's level as a person reads it, for a character and loadout. */
const levelName = (level: NoteLevel, model: BodyModel, loadout: Loadout): string => {
  switch (level) {
    case "body-loadout": return `${modelLabel(model)}, ${loadoutName(loadout).toLowerCase()}`;
    case "body": return modelLabel(model);
    case "loadout": return loadoutName(loadout);
    case "mind": return "Any";
    default: { const never: never = level; throw new Error(`unknown note level ${never}`); }
  }
};

/** What the setup says of a reel's trial (`Trial`): where it was read, and what the pickers do not show of it. */
const trialNote = ({ commit, world }: Trial): string => {
  const extra = unshown(world.recipe);
  return `A trial read at commit ${commit}: the reel plays its recipe and orders as this build's code builds them, `
    + `which may not be the code it was read at. Fight plays a new bout of the choices shown.${extra.length ? ` The case also sets ${extra.join(", ")}, which the pickers do not show.` : ""}`;
};
/** The pause between one trial's end and the next one's start, with auto-play on, ms. */
const TRIAL_BEAT_MS = 1000;
/**
 * How far either way Replay moves the fighters' starting gap, m, drawn to the millimetre. Too
 * little to see, and enough: a millimetre is already another bout.
 */
const REPLAY_SPREAD = .05;

/** The segment of `spec` no joint carries: the one the chase camera turns with. */

/** A ray as the worker reads it (`Ray`). */
const vec = ({ x, y, z }: { readonly x: number; readonly y: number; readonly z: number }): Vec3 => [x, y, z];

/** The bout under way: its world's worker, the recipe and specs it was built from, the side a person leads, and what its last step told. */
interface Bout {
  readonly link: WorldLink<DuelCard>;
  readonly recipe: DuelRecipe;
  readonly specs: Readonly<Record<Side, BodySpec>>;
  person: Side | null;
  news: DuelNews | null;
  readonly damage: Record<Side, FighterReading["parts"]>;
}

export async function bootArena(context: ScreenContext, entry: ReturnType<typeof arenaContenders> | null, arenaWorld: ReturnType<typeof arenaWorldWorker>): Promise<void> {
  const location = context.address, lifetime = context;
  const need = <T extends HTMLElement>(id: string): T => find<T>(id, context.root);
  const bootNote = need("boot-note");
  const previewFailed = (error: unknown) => {
    if (!context.signal.aborted) bootNote.textContent = `Preview unavailable: ${error instanceof Error ? error.message : String(error)}`;
  };
  // A skin that does not load is drawn as its plain shapes (`dresserFor`). The page says so, because it looks like the Tactical view.
  const artMissed = () => {
    if (!context.signal.aborted) bootNote.textContent = "A character's artwork did not load, so it is drawn as its plain shapes. Reload the page to try again.";
  };
  const show = (id: string, shown: boolean) => need(id).classList.toggle("gone", !shown);
  // A reel opened from the Ratings plays its trials in this screen, one after another; the trial
  // shown puts its choices in the address, so the pickers show them when the reel is left.
  const reel = readReel(location.hash);
  if (isRefused(reel)) { need("boot-note").textContent = reel.refused; return; }
  const trials = reel ? await reelTrials(reel) : null;
  if (isRefused(trials)) { need("boot-note").textContent = trials.refused; return; }
  context.signal.throwIfAborted();
  let at = reel?.at ?? 0, auto = reel?.auto ?? false;
  const reelAt = () => reel ? reelHash({ ...reel, at, auto }) : "";
  if (trials) context.replace(caseSearch(trials[at]!.world.recipe) + reelAt());
  const canvas = need<HTMLCanvasElement>("stage");
  const engine = new Engine(canvas, true, { stencil: true, antialias: true });
  context.own(() => { engine.stopRenderLoop(); engine.dispose(); });
  let level = readLevel(location.search);
  /** The gap on entering the level, m: the address's, or the level's own. Replay draws starts around it. */
  let openingGap = readGap(location.search, level) ?? LEVELS[level].gap.default;
  const arena = buildArena(engine, context.signal, location.searchParams.get("drawing") === "adaptive" ? "adaptive" : "full");
  const { scene, camera, shadows } = arena;
  context.own(() => scene.dispose());
  const routes = movementRoutes(scene);
  context.own(routes.dispose);
  const flashes = damageFlashes(scene);
  context.own(flashes.dispose);
  context.signal.throwIfAborted();

  // Setup: each side has a card over its end of the ring, with its portrait, and a panel of its
  // choices. One panel shows at a time, under the ring: the one whose card was chosen.
  let matchup: Matchup = readMatchup(location.search), you: Side | null = readYou(location.search);
  const contenders = entry ?? arenaContenders(context, matchup);
  matchup = { left: contenders.left.select.value, right: contenders.right.select.value };
  let appearances = readAppearances(location.search, matchup);
  let view = readArenaView(location.search, you);
  const rig = arenaCameraRig(camera, view);
  /** The reel's trial under way, if the bout plays one: it then takes no orders from a person. */
  let trial: Trial | null = null;
  const youPicker = need<HTMLSelectElement>("you");
  const controlField = youPicker.closest<HTMLElement>("label")!;
  youPicker.value = you ?? "";
  const controlPickers = {} as Record<Side, HTMLSelectElement>, loadoutPickers = {} as Record<Side, Record<Side, HTMLSelectElement>>;
  // Each side's mind as its panel shows it (`mindEditor`).
  const mindOf = {} as Record<Side, () => MindConfig>, mindFaultsOf = {} as Record<Side, () => readonly string[]>;
  const controls = readControls(location.search), loadoutChoices = readLoadouts(location.search);
  const pickers = {} as Record<Side, HTMLSelectElement>;
  const refreshChoices = {} as Record<Side, () => void>, renameControl = {} as Record<Side, () => void>;
  const drawPreview: Partial<Record<Side, () => Promise<void>>> = {};
  const attributeEditors = {} as Record<Side, ReturnType<typeof attributeEditor>>;
  const attributes = { ...arenaAttributes(location.search) };
  // Each side's skills as its panel holds them: undefined, its character's own (`Character.skills`).
  const skills: Partial<Record<Side, SkillChoices>> = { ...arenaSkills(location.search) };
  const skillEditors = {} as Record<Side, ReturnType<typeof skillEditor>>;
  /** `side`'s character config: the character `character`, its attributes over its mind's character's, and its skills where its panel chose them. */
  const characterOf = (side: Side, character: string, control: string) => ({ model: characterNamed(character).model, character,
    attributes: controlCharacter(control, attributes[side]), ...(skills[side] ? { skills: skills[side] } : {}) });
  const matchupLabel = (side: Side): string => characterNamed(matchup[side]).label;
  for (const side of SIDES) {
    const { select, choices, picks, paint, changed, portrait } = contenders[side];
    if (changed) { appearances = { ...appearances, [side]: "default" }; delete skills[side]; }
    const bodyOf = (): BodyModel => characterNamed(select.value).model;
    const showPortrait = contenderPortrait(portrait, lifetime.signal, artMissed);
    const appearanceField = document.createElement("label"), appearanceName = document.createElement("span"), appearancePicker = document.createElement("select");
    appearanceField.className = "field"; appearanceName.className = "field-name"; appearanceName.textContent = "Appearance";
    appearancePicker.setAttribute("aria-label", `${side === "left" ? "Left" : "Right"} appearance`);
    const refreshAppearance = () => {
      const model = bodyOf(), choices = appearancesFor(model);
      appearancePicker.replaceChildren(...choices.map(row => Object.assign(document.createElement("option"), { value: row.id, textContent: row.name })));
      appearancePicker.value = appearanceFor(model, appearances[side]);
      appearanceField.hidden = choices.length < 2;
    };
    refreshAppearance();
    appearanceField.append(appearanceName, appearancePicker);
    picks.append(appearanceField);
    const attributePanel = attributeEditors[side] = attributeEditor({ model: matchupModels(matchup)[side], attributes: attributes[side] }, {
      change: (draft, resolved) => {
        attributes[side] = draft;
        if (resolved) {
          refreshChoices[side]?.();
          void drawPreview[side]?.();
        }
      },
    });
    const controller = document.createElement("label"), control = document.createElement("select");
    controller.className = "field"; controller.textContent = "Controller";
    control.setAttribute("aria-label", `${side} controller`);
    for (const [value, textContent] of Object.entries(CONTROLS)) control.append(Object.assign(document.createElement("option"), { value, textContent }));
    control.value = controls[side];
    controller.append(control); controlPickers[side] = control;
    const hands = {} as Record<Side, HTMLSelectElement>, equipment = document.createElement("div");
    equipment.className = "contender-equipment";
    picks.append(equipment, controller);
    for (const hand of SIDES) {
      const field = document.createElement("label"), picker = document.createElement("select");
      field.className = "field"; field.textContent = `${hand === "left" ? "Left" : "Right"} hand`;
      picker.setAttribute("aria-label", `${side} fighter's ${hand} hand`);
      for (const value of HELD) picker.append(Object.assign(document.createElement("option"), { value, textContent: heldName(value) }));
      picker.value = loadoutChoices[side][hand];
      field.append(picker); equipment.append(field); hands[hand] = picker;
    }
    loadoutPickers[side] = hands;
    const loadout = (): Loadout => ({ left: hands.left.value as typeof HELD[number], right: hands.right.value as typeof HELD[number] });
    // The mind's tree (`mindEditor`), its preset's until changed; the linked mind as the link carries it, with any fault.
    const settings = document.createElement("details"), summary = document.createElement("summary");
    settings.className = "settings"; summary.textContent = "Mind";
    // A side the person leads under a mind that takes no orders (`treeObeys`) is said to, under the picker: its mind plays it as its own.
    const warning = document.createElement("p"); warning.className = "mind-notes";
    // The chosen mind's notes for this side's character and loadout (`notesOf`), the most particular first, inside the mind's settings.
    const notes = document.createElement("p"); notes.className = "mind-notes";
    // The chosen preset is named as the mind now stands (`controlName`): custom once it is changed; a frontier fighter by its own name till then.
    const nameControl = renameControl[side] = () => {
      const model = bodyOf(), holds = loadout();
      arenaWorld.warm(side, editor.faults.length ? [] : treeData(editor.config));
      for (const option of control.options) {
        const named = option.selected ? controlName(option.value, editor.config) : CONTROLS[option.value]!;
        option.textContent = named === CONTROLS[option.value] ? option.dataset.label ?? named : named;
      }
      warning.textContent = youPicker.value === side && !treeObeys(editor.config) ? "Takes no orders: it fights on its own while you lead its side" : "";
      warning.hidden = warning.textContent === "";
      const all = notesOf(control.value, model, holds).map(({ level, note }) => `${levelName(level, model, holds)}: ${note}`);
      notes.replaceChildren(...all.map((textContent) => Object.assign(document.createElement("span"), { textContent })));
      notes.hidden = all.length === 0;
    };
    const editorSpec = () => {
      const model = bodyOf();
      const resolved = resolveCharacterChecked(characterOf(side, select.value, control.value));
      return isRefused(resolved) ? modelHolding(model, loadout()) : withLoadout(resolved.spec, loadout());
    };
    // What the body could choose, including variations it has not selected.
    const skillPanel = skillEditors[side] = skillEditor(matchup[side], skills[side], () => skillsFor(editorSpec()), {
      change: (next) => { if (next === undefined) delete skills[side]; else skills[side] = next; refreshChoices[side]?.(); },
    });
    // The minds are checked by the entry rule of the bout the page opens with: a trial's own, or a fight's.
    const editor = mindEditor(linkedMind(location.search, side).config, { spec: editorSpec(), entry: entryRules(trials?.[at]!.world.recipe), onFault: "the bout is not played until it is fixed", onChange: () => nameControl() });
    settings.append(summary, notes, editor.element); choices.append(attributePanel.element, skillPanel.element, warning, settings);
    // The chosen mind's character is the attributes' base (`controlCharacter`): the panel shows it, and a person's draft goes over it.
    let shownBase = "{}";
    const based = () => {
      const base = MINDS[control.value]!.character ?? {}, key = JSON.stringify(base);
      if (key === shownBase) return;
      shownBase = key; attributePanel.setBase(base);
      const drafted = attributePanel.read() !== null;
      if (drafted) void drawPreview[side]?.();
    };
    const showSettings = (config: MindConfig) => {
      based();
      skillPanel.refresh();
      editor.set(config, editorSpec());
      settings.hidden = partOf(config).fields.length === 0 && partOf(config).slots.length === 0;
      nameControl();
    };
    showSettings(editor.config);
    mindOf[side] = () => editor.config;
    mindFaultsOf[side] = () => editor.faults;
    // A frontier fighter picked brings its skills and attributes with its mind.
    control.addEventListener("change", () => {
      control.blur();
      const fighter = frontierFor(bodyOf(), loadout()).find((one) => one.fighter === control.selectedOptions[0]?.dataset.fighter);
      if (fighter) {
        skills[side] = Object.freeze([...fighter.configuration.skills]); skillPanel.set(select.value, skills[side]);
        attributes[side] = { ...fighter.configuration.attributes }; attributePanel.set({ model: bodyOf(), attributes: attributes[side] });
        offerFrontier();
      }
      showSettings(MINDS[control.value]!.config);
    });
    // Where the hub has a frontier for the body as it holds (`frontierFor`), the menu is that frontier, each
    // fighter with its rating and compute, and what the side plays now where it is not on it.
    const offerFrontier = () => {
      const front = frontierFor(bodyOf(), loadout());
      if (front.length === 0) return;
      const preset = control.value, key = (list: readonly string[]) => JSON.stringify([...list].sort());
      const offered = new Set(skillsFor(editorSpec()).flatMap((offer) => offer.variations.map((variation) => `${offer.skill}/${variation}`)));
      const held = key((skills[side] ?? characterNamed(select.value).skills).filter((skill) => offered.has(skill)));
      const option = (value: string, label: string, fighter?: string) => {
        const element = Object.assign(document.createElement("option"), { value, textContent: label });
        element.dataset.label = label;
        if (fighter) element.dataset.fighter = fighter;
        return element;
      };
      const options = front.map((one) => option(one.configuration.mind, `${one.label} · ${one.rating} · ${one.compute.toFixed(1)}× no-op`, one.fighter));
      const at = front.findIndex(({ configuration: c }) => c.mind === preset && key(c.skills) === held
        && key(Object.entries(c.attributes).map(String)) === key(Object.entries(attributes[side]).map(String)));
      if (at < 0) options.push(option(preset, CONTROLS[preset]!));
      control.replaceChildren(...options);
      control.selectedIndex = at < 0 ? options.length - 1 : at;
      controller.hidden = false;
    };
    // What it holds before how it thinks: the mind's tree is last.
    // The minds offered are those the body, holding what it holds, can carry out (`controlsFor`).
    // `fromLink`: the first listing, where the side's mind is the link's.
    let fromLink = true;
    const refresh = refreshChoices[side] = () => {
      refreshAppearance();
      paint();
      const model = bodyOf(), hands = modelHolds(model);
      equipment.hidden = !hands;
      for (const hand of SIDES) {
        const picker = loadoutPickers[side][hand];
        for (const option of picker.options) option.disabled = !hands && option.value !== "empty";
        if (!hands) picker.value = "empty";
      }
      const holds = loadout(), previous = control.value;
      let choices: readonly string[];
      try { choices = controlsFor(model, holds, attributes[side]); } catch { choices = controlsFor(model, holds); }
      // The menu lists the game's own minds (`GAME_MINDS`), and the one the link chose if it is another,
      // listed or not: its panel says why the body cannot play it, and the bout is not played.
      const listed = choices.filter(value => GAME_MINDS.has(value) || value === previous);
      if (fromLink && !listed.includes(previous) && Object.hasOwn(MINDS, previous)) listed.push(previous);
      fromLink = false;
      control.replaceChildren(...listed.map(value => Object.assign(document.createElement("option"), { value, textContent: CONTROLS[value] })));
      controller.hidden = listed.length < 2;
      const fallback = defaultControl(model, holds);
      const preferred = listed.includes(fallback) ? fallback : listed[0]!;
      control.value = listed.includes(previous) ? previous : preferred;
      offerFrontier();
      showSettings(control.value !== previous ? MINDS[control.value]!.config : editor.config);
    };
    for (const hand of SIDES) hands[hand].addEventListener("change", () => { hands[hand].blur(); refresh(); });
    refresh();
    pickers[side] = select;
    select.addEventListener("change", () => {
      appearances = { ...appearances, [side]: "default" };
      attributePanel.set({ model: bodyOf(), attributes: attributes[side] });
      delete skills[side];
      refresh();
      skillPanel.set(select.value, undefined);
      select.blur();
      if (attributePanel.read() !== null) void drawPreview[side]?.();
    }, { signal: lifetime.signal });
    appearancePicker.addEventListener("change", () => {
      const appearance = appearanceFor(bodyOf(), appearancePicker.value);
      appearances = { ...appearances, [side]: appearance };
      appearancePicker.blur();
      void drawPreview[side]?.();
    }, { signal: lifetime.signal });
    drawPreview[side] = () => showPortrait(select.value,
      { model: bodyOf(), attributes: controlCharacter(control.value, attributes[side]) }, appearances[side]).catch(previewFailed);
  }

  const levelPicker = need<HTMLSelectElement>("arena-level"), levelField = levelPicker.closest("label")!;
  for (const [value, definition] of Object.entries(LEVELS)) levelPicker.append(Object.assign(document.createElement("option"), { value, textContent: definition.label }));
  levelPicker.value = level;
  levelField.hidden = false;
  levelPicker.addEventListener("change", () => {
    const draft = new URL(setupAddress());
    level = readLevel(draft.search);
    const gap = readGap(draft.search, level);
    if (gap === undefined) draft.searchParams.delete("gap");
    openingGap = gap ?? LEVELS[level].gap.default;
    context.replace(draft);
    void prepareLevel(level);
  });

  function setupAddress(): string {
    const models: Matchup = { left: pickers.left.value, right: pickers.right.value };
    const query = new URLSearchParams(location.search);
    query.set("control", SIDES.map(side => controlPickers[side].value).join(","));
    query.set("level", levelPicker.value);
    for (const side of SIDES) {
      const draft = attributeEditors[side].read();
      if (draft) writeAttributes(query, side, draft);
      writeSkills(query, side, skills[side]);
      query.set(`${side}.loadout`, SIDES.map(hand => loadoutPickers[side][hand].value).join(","));
    }
    const search = mindsSearch(`?${query}`, { left: mindOf.left(), right: mindOf.right() });
    return new URL(arenaViewSearch(youSearch(appearanceSearch(matchupSearch(search, models), models, appearances),
      youPicker.value === "left" || youPicker.value === "right" ? youPicker.value : null), view), location).href;
  }
  context.own(() => context.remember(setupAddress()));

  // Each model's dresser, loaded once: its skin, or its shapes if the skin does not load. Shapes are
  // not kept: the next bout asks for the skin again.
  let skeletonArt: Promise<SkeletonArt> | null = null;
  const dressers = new Map<string, Promise<Dresser>>();
  const dresser = (model: BodyModel, appearance: Appearance): Promise<Dresser> => {
    const key = `${model}:${appearance}`;
    let found = dressers.get(key);
    if (!found) {
      found = dresserFor(model, scene, { appearance, skeletonArt: () => skeletonArt ??= loadSkeletonArt().catch((error: unknown) => { skeletonArt = null; throw error; }),
        shapes: () => { dressers.delete(key); artMissed(); } });
      dressers.set(key, found);
    }
    return found;
  };

  const audio = new GameAudio();
  context.own(() => audio.dispose());
  // What each side's controller is called while its bout runs (`controllerLabel`).
  let controllers: Record<Side, string> = { left: "", right: "" };
  let bout: Bout | null = null, drawn: (SkinView | BodyShapes)[] = [], puppets: Puppet[] = [], paused = false, verdictShown = false;
  const highlights = sideHighlights(scene);
  context.own(() => highlights.dispose());
  /** A body drawn: its puppet, where it is in a frame, its centre and life as last shown. */
  interface Drawn { readonly puppet: Puppet; readonly offset: number; readonly centre: Vector3; life: number }
  /** Each side's body of the bout, with its skin and shapes, and what the camera follows of it; and every body drawn. */
  const bodies = new Map<Side, { readonly body: Drawn; readonly skin: SkinView; readonly shapes: BodyShapes; readonly head: TransformNode | null; readonly subject: ArenaSubjects[Side] }>();
  let shownBodies: Drawn[] = [], subjects: ArenaSubjects | null = null;
  /** A trial's overlays (`trialOverlay`), while the bout plays one. */
  let overlay: ReturnType<typeof trialOverlay> | null = null;
  const profile = sceneProfile(scene);
  profile.register("world", arena);
  let geometryLevel = level, geometry = solidGeometry(scene, arenaSolids(level));
  let unregisterGeometry = profile.register("tactical", geometry);
  let stage: { level: ArenaLevel; ready: Promise<void> } | undefined;
  const prepareLevel = (next: ArenaLevel): Promise<void> => {
    if (stage?.level === next) return stage.ready;
    levelField.setAttribute("aria-busy", "true");
    const ready = arena.setLevel(next).then(() => {
      if (context.signal.aborted || stage?.ready !== ready || next === geometryLevel) return;
      unregisterGeometry(); geometry.dispose();
      geometry = solidGeometry(scene, arenaSolids(next));
      unregisterGeometry = profile.register("tactical", geometry);
      geometryLevel = next;
    });
    stage = { level: next, ready };
    const settled = () => { if (stage?.ready === ready) levelField.removeAttribute("aria-busy"); };
    void ready.then(settled, error => {
      if (stage?.ready !== ready) return;
      settled(); stage = undefined; previewFailed(error);
    });
    return ready;
  };
  context.own(() => { profile.dispose(); geometry.dispose(); });
  const applyView = () => {
    profile.setView(view.view);
    meter.reset();
    for (const { skin, shapes } of bodies.values()) {
      skin.setEnabled(view.view === "world");
      for (const mesh of shapes.meshes) mesh.setEnabled(view.view === "tactical");
      for (const mesh of [...skin.meshes, ...shapes.meshes]) shadows.removeShadowCaster(mesh);
      for (const mesh of (view.view === "world" ? skin : shapes).meshes) shadows.addShadowCaster(mesh);
    }
  };
  const undraw = () => {
    highlights.clear();
    for (const drawing of drawn) { for (const mesh of drawing.meshes) shadows.removeShadowCaster(mesh); drawing.dispose(); }
    for (const puppet of puppets) puppet.dispose();
    drawn = []; puppets = []; bodies.clear(); shownBodies = []; subjects = null;
  };
  // The view's button and its panel, which floats under it.
  const viewPanel = need("arena-view"), viewButton = need<HTMLButtonElement>("arena-view-button");
  floatingPanel(viewButton, need("arena-view-controls"), context.signal);
  viewButton.addEventListener("click", () => viewButton.blur());
  for (const type of ["pointerdown", "pointermove", "wheel"]) viewPanel.addEventListener(type, event => event.stopPropagation());
  const viewFields: Control[] = [];
  const chooseView = (patch: Partial<ArenaView>) => {
    view = normalizeArenaView({ ...view, ...patch }, you);
    rig.choose(view); applyView(); requestFrame();
    context.replace(arenaViewSearch(location.search, view) + location.hash);
    for (const control of viewFields) control.refresh();
  };
  viewFields.push(...viewControls(() => view, chooseView),
    // The focus is asked only of a camera that offers more than one.
    following(() => view.camera, mode => when(() => cameraFocuses(mode).length > 1, choice("Focus", cameraFocuses(mode).map(value => ({ value,
      name: ({ both: "Both", left: "Left", right: "Right" } satisfies Record<ArenaFocus, string>)[value] })),
      () => view.focus, focus => chooseView({ focus })))));
  need("arena-view-controls").append(...viewFields.map(control => control.element));
  /** Whether the bout holds where the person's side has a new choice, and whether it is held so now, for the person to pick. */
  let pauseOnChoice = false, choosing = false;
  /** Whether the bout's world runs in its worker now, and whether its scene is warm enough that it may. */
  let running = false, warm = false;
  /** The person's lead and each side's looks as last sent to the worker, to send only what changed. */
  let leadSent = "", looksSent: Record<Side, string> = { left: "", right: "" };
  /** Run the bout's world while it is shown: warm, not paused, not loading, and its tab visible. */
  const sync = () => {
    const run = bout !== null && warm && !paused && !context.busy && document.visibilityState === "visible";
    if (run !== running) { running = run; arena.drawing?.reset(); bout?.link.run(run); }
  };
  document.addEventListener("visibilitychange", sync, { signal: context.signal });
  const end = () => {
    arena.drawing?.reset();
    routes.update([]);
    flashes.clear();
    context.root.classList.remove("is-draining");
    choosing = false;
    for (const row of rows) row.choices.reset();
    for (const row of rows) row.condition.reset();
    hud.hidden = true;
    undraw(); bout?.link.dispose(); bout = null; verdictShown = false; running = false; warm = false;
    leadSent = ""; looksSent = { left: "", right: "" };
    overlay?.dispose(); overlay = null;
    trial = null; trialShown = false; clearTimeout(nextTimer);
  };

  context.own(end);

  // Each side's pool, damaged parts and recent actions accompany its detailed mind inspector.
  const hud = need("hud");
  hud.hidden = true;
  const rows = SIDES.map((side) => {
    const column = document.createElement("div"), label = document.createElement("strong"), bar = document.createElement("progress");
    column.className = "hud-col"; column.dataset.side = side; bar.max = 1; bar.value = 1;
    column.style.setProperty("--side-colour", ARENA_SIDES[side].colour);
    const status = document.createElement("small"), target = document.createElement("small"), mind = document.createElement("details"), summary = document.createElement("summary");
    target.hidden = true;
    const condition = fighterHud(ARENA_SIDES[side].label, (kind) => allParts()[kind]);
    mind.className = "hud-mind"; summary.textContent = "Mind"; mind.append(summary);
    bar.setAttribute("aria-label", `${ARENA_SIDES[side].label} fighter health`);
    // A choice orders an attack on the person's side and resumes the bout.
    const choices = choicePanel((foe) => ARENA_SIDES[foe as Side]?.name ?? foe,
      (strike, among) => { if (!bout?.person) return; bout.link.input({ kind: "attack", strike, among }); setPaused(false); });
    for (const panel of [mind, choices.element]) panel.addEventListener("toggle", requestFrame, { signal: context.signal });
    column.append(label, bar, condition.element, status, target, choices.element, mind); hud.append(column);
    return { side, label, bar, status, target, mind, condition, choices, inspector: null as ReturnType<typeof mindInspector> | null };
  });
  const showControl = () => {
    choiceLabel.hidden = bout?.person == null;
    for (const row of rows) row.label.textContent = `${ARENA_SIDES[row.side].label} · ${matchupLabel(row.side)}${row.side === bout?.person ? " (you)" : ""}`;
  };
  const clockColumn = document.createElement("div"), clock = document.createElement("span"), pauseButton = document.createElement("button");
  const meter = frameMeter(engine, context.signal);
  clockColumn.className = "hud-col hud-clock";
  pauseButton.id = "arena-pause"; pauseButton.type = "button"; pauseButton.className = "action quiet";
  pauseButton.textContent = "Pause"; pauseButton.title = "Pause or resume (Space / Esc)"; pauseButton.hidden = true;
  pauseButton.setAttribute("aria-controls", "pause-menu"); pauseButton.setAttribute("aria-pressed", "false");
  // Pause on choice, while the person leads a side; paused so, what to do and how to go on.
  const choiceBox = Object.assign(document.createElement("input"), { type: "checkbox", checked: pauseOnChoice });
  const choiceLabel = document.createElement("label"), choosingLine = document.createElement("div");
  const goOn = Object.assign(document.createElement("button"), { type: "button", className: "action quiet", textContent: "Go on" });
  choiceLabel.className = "hud-choice-setting"; choiceLabel.append(choiceBox, " Pause on choice"); choiceLabel.hidden = true;
  choosingLine.className = "hud-choosing"; choosingLine.hidden = true;
  choosingLine.append(Object.assign(document.createElement("span"), { textContent: "A new choice: pick one under your side, or go on (Space)" }), goOn);
  for (const control of [controlField, choiceLabel, goOn]) for (const type of ["pointerdown", "pointermove"]) control.addEventListener(type, event => event.stopPropagation());
  choiceBox.addEventListener("change", () => { choiceBox.blur(); pauseOnChoice = choiceBox.checked; bout?.link.input({ kind: "hold", hold: pauseOnChoice }); });
  goOn.addEventListener("click", () => { goOn.blur(); setPaused(false); });
  // The bout's tools stand in one row under its clock: who the person leads, pause, the view and the frame meter.
  const tools = document.createElement("div");
  tools.className = "hud-tools"; tools.append(controlField, pauseButton, viewPanel, meter.element);
  // The pause menu floats under them, by the button that opens it.
  clockColumn.append(clock, tools, choiceLabel, choosingLine, need("pause-menu")); hud.insertBefore(clockColumn, rows[1].label.parentElement);
  // A reel's trial: which, its conditions and the outcome it was read as, auto-play and the next trial.
  const reelLine = document.createElement("div"), trialText = document.createElement("span");
  const autoBox = Object.assign(document.createElement("input"), { type: "checkbox", checked: auto });
  const autoLabel = document.createElement("label"), nextButton = Object.assign(document.createElement("button"), { type: "button", className: "action quiet", textContent: "Next trial" });
  reelLine.className = "hud-reel"; reelLine.hidden = true;
  autoLabel.append(autoBox, " Auto-play");
  reelLine.append(trialText, autoLabel, nextButton); clockColumn.append(reelLine);
  /** Whether the trial under way has played as long as it was scored, and when the next begins on its own. */
  let trialShown = false, nextTimer: ReturnType<typeof setTimeout> | undefined;

  /** Pauses or resumes the bout: paused for the menu, or for the person to pick a choice (`why: "choice"`), which shows no menu. */
  const setPaused = (value: boolean, why: "menu" | "choice" = "menu") => {
    const decided = !!bout?.news?.verdict;
    paused = value && bout !== null && !decided;
    choosing = paused && why === "choice";
    show("pause-menu", paused && !choosing);
    choosingLine.hidden = !choosing;
    // The button stays where it is while the bout is paused, marked so, and resumes it.
    pauseButton.hidden = !bout || decided; pauseButton.setAttribute("aria-pressed", String(paused));
    audio.setActive(!paused && bout !== null && !decided);
    sync(); requestFrame();
  };
  let screen: "setup" | "fight" = "setup";
  const setup = () => {
    // Leaving a reel opens the setup of the trial last shown, with its choices in the pickers.
    if (trial) { context.navigate(arenaViewSearch(caseSearch(trial.world.recipe), view), { setup: true }); return; }
    end(); setPaused(false); show("bout-end", false); show("curtain", true); screen = "setup"; viewPanel.hidden = true;
    for (const side of SIDES) {
      pickers[side].value = matchup[side];
      refreshChoices[side]();
      attributeEditors[side].set({ model: matchupModels(matchup)[side], attributes: attributes[side] });
      skillEditors[side].set(matchup[side], skills[side]);
      const drafted = attributeEditors[side].read() !== null;
      if (drafted) void drawPreview[side]?.();
    }
  };
  /** Begins a bout of `next`: the reel's trial `given`, or the one the pickers make, from a start drawn again where `restart`. */
  const begin = async (next: Matchup, given: Trial | null = null, restart = false) => {
    if (beginButton.disabled) return;
    if (!given) {
      for (const side of SIDES) {
        const draft = attributeEditors[side].read();
        if (!draft) return;
        attributes[side] = draft;
        const resolved = resolveCharacterChecked(characterOf(side, next[side], controlPickers[side].value));
        if (isRefused(resolved)) { need("boot-note").textContent = resolved.refused; return; }
      }
      // A mind with a fault is not played, nor another in its place.
      const faults = SIDES.flatMap((side) => mindFaultsOf[side]().map((fault) => `${ARENA_SIDES[side].label}: ${fault}`));
      if (faults.length > 0) { need("boot-note").textContent = `The bout is not played: ${faults.join("; ")}`; return; }
    }
    beginButton.disabled = true;
    try {
      await context.loading("Preparing fighters", async stage => {
        const nextBodies = matchupModels(next);
        appearances = { left: appearanceFor(nextBodies.left, appearances.left), right: appearanceFor(nextBodies.right, appearances.right) };
        matchup = next;
        if (given) context.replace(arenaViewSearch(appearanceSearch(caseSearch(given.world.recipe), matchup, appearances), view) + reelAt());
        else {
          const query = new URLSearchParams(location.search);
          for (const side of SIDES) { writeAttributes(query, side, attributes[side]); writeSkills(query, side, skills[side]); }
          query.set(MATCHUP_PARAM, `${matchup.left},${matchup.right}`);
          query.set("control", SIDES.map((side) => controlPickers[side].value).join(","));
          // The start drawn, within what the level allows, goes in the address, so the link plays this very bout again.
          if (restart) {
            const { min, max } = LEVELS[level].gap, nearest = Math.max(min, openingGap - REPLAY_SPREAD), farthest = Math.min(max, openingGap + REPLAY_SPREAD);
            query.set("gap", String(Number((nearest + Math.random() * (farthest - nearest)).toFixed(3))));
          }
          for (const side of SIDES) query.set(`${side}.loadout`, SIDES.map((hand) => loadoutPickers[side][hand].value).join(","));
          const search = mindsSearch(`?${query}`, { left: mindOf.left(), right: mindOf.right() });
          context.replace(arenaViewSearch(youSearch(appearanceSearch(matchupSearch(search, matchup), matchup, appearances), you), view));
        }
        // The bout: the trial's recipe, or the one the address and the pickers make.
        const recipe = given?.world.recipe ?? recipeOf(location.search, attributes, level);
        const [loadedDressers] = await Promise.all([Promise.all(SIDES.map(async (side) => [side, await dresser(matchupModels(matchup)[side], appearances[side])] as const)),
          prepareLevel(recipe.level ?? "open")]);
        const dress = new Map(loadedDressers);
        context.signal.throwIfAborted();
        end();
        trial = given;
        audio.reset();
        controllers = { left: controllerLabel(location.search, "left"), right: controllerLabel(location.search, "right") };
        // A trial plays its own orders; a person leads their side of a new bout.
        const person = given ? null : you;
        const link = await arenaWorld.open<DuelCard>({ kind: "duel", start: {
          recipe, tape: given?.world.tape ?? [], played: given?.played ?? null, ...given ? { engine: given.world.engine, ...given.world.timing === undefined ? {} : { timing: given.world.timing } } : {},
          person, hold: pauseOnChoice, traced: given !== null,
        } }, readPlayback(location.search));
        const specs = { left: duelSpec(recipe, "left"), right: duelSpec(recipe, "right") };
        const current: Bout = bout = { link, recipe, specs, person, news: null, damage: { left: [], right: [] } };
        const readInspection = { left: inspectionReader(), right: inspectionReader() };
        const inspected: Record<Side, Inspected | null> = { left: null, right: null };
        link.listen({
          news: (news) => {
            if (bout !== current || !news.duel) return;
            current.news = news.duel;
            for (const side of SIDES) {
              const { hud, inspected: update } = news.duel.sides[side];
              if (hud.parts) current.damage[side] = hud.parts;
              if (update) inspected[side] = readInspection[side](update);
            }
            flashes.add(news.hits ?? []);
            for (const cue of news.duel.cues) audio.cue(cue);
            if (news.duel.trace) overlay?.add(news.duel.trace);
            if (news.held) setPaused(true, "choice");
            if (paused || news.duel.done) requestFrame();
          },
          fault: (message) => { if (bout === current) need("boot-note").textContent = `The bout stopped: ${message}`; },
        });
        // Each body as its worker built it, drawn at the world as it stands before the first step.
        link.roster.forEach(({ id, segments, card: { side } }, k) => {
          const puppet = puppetBody(specs[side], scene);
          puppets.push(puppet);
          if (segments.join() !== [...puppet.segments.keys()].join()) throw new Error(`the page draws ${id} with other segments than its world built`);
          const body: Drawn = { puppet, offset: link.offsets[k]!, centre: new Vector3(), life: 1 };
          shownBodies.push(body);
          posePuppet(puppet, body.offset, { from: link.newest, to: link.newest, share: 1 });
          bodyBetween(body.offset, { from: link.newest, to: link.newest, share: 1 }, body.centre);
          const hands = handsOf(puppet.configurations.state);
          const skin = dress.get(side)!(puppet, { clothing: { boots: true, armour: true }, closure: hands.closure });
          const shapes = drawBody(puppet, scene, Color3.FromHexString(ARENA_SIDES[side].colour));
          const held = drawHeld(puppet, scene);
          highlights.add(side, [...skin.meshes, ...shapes.meshes, ...held.meshes]);
          bodies.set(side, { body, skin, shapes, head: puppet.segments.get("head")?.node ?? null, subject: cameraSubject(puppet, body.centre) });
          for (const mesh of held.meshes) shadows.addShadowCaster(mesh);
          drawn.push(skin, shapes, held);
        });
        subjects = { left: bodies.get("left")!.subject, right: bodies.get("right")!.subject };
        if (given) overlay = trialOverlay(scene);
        rig.reset(); applyView();
        controlField.hidden = given !== null;
        showControl();
        const minds = duelMinds(recipe, defaultMind);
        for (const row of rows) {
          const config = minds[row.side];
          row.condition.bind(specs[row.side]);
          row.inspector = mindInspector(config, specs[row.side], () => bout === current ? inspected[row.side] : null);
          row.mind.replaceChildren(row.mind.firstElementChild!, row.inspector.element);
        }
        if (given) trialText.textContent = `Trial ${at + 1} of ${trials!.length}: ${given.condition}${given.outcome === null ? "" : `; read as ${given.outcome}`}`;
        reelLine.hidden = !given; nextButton.hidden = !given || at + 1 >= trials!.length;
        for (const id of ["random-replay", "bout-end-random"]) need(id).hidden = given !== null;
        hud.hidden = false;
        show("curtain", false); show("bout-end", false); setPaused(false); screen = "fight"; viewPanel.hidden = false;
        frame(); readout();
        await stage("Preparing lighting");
        await warmScene(scene, context.signal);
        firstFrame = true;
        warm = true;
      });
      if (!context.signal.aborted) canvas.focus();
    } catch (error) {
      if (context.signal.aborted) return;
      setup();
      need("boot-note").textContent = error instanceof Error ? error.message : String(error);
    } finally { beginButton.disabled = false; }
  };
  const redrawn = (): Matchup => ({ ...matchup, right: CHARACTERS[Math.floor(Math.random() * CHARACTERS.length)]! });
  const fromPickers = (): Matchup => ({ left: pickers.left.value, right: pickers.right.value });

  const beginButton = need<HTMLButtonElement>("begin");
  beginButton.addEventListener("click", () => {
    beginButton.blur();
    you = youPicker.value === "left" || youPicker.value === "right" ? youPicker.value : null;
    void begin(fromPickers());
  });
  for (const button of [pauseButton, need("resume")]) {
    for (const type of ["pointerdown", "pointermove"]) button.addEventListener(type, event => event.stopPropagation());
    button.addEventListener("click", () => { button.blur(); setPaused(button === pauseButton && !paused); });
  }
  /** Plays the reel's trial `k`. */
  const playTrial = (k: number) => { at = k; const one = trials![k]!; void begin({ left: one.world.recipe.left, right: one.world.recipe.right }, one); };
  /**
   * The bout under way again: the trial as it was recorded, or a new bout of the pickers' choices
   * from a start drawn again. The minds draw nothing by chance, so the same start is the same bout
   * to the bit; another start is another bout, as an evaluation's bouts differ by their gaps.
   */
  const replay = () => trial ? playTrial(at) : void begin(matchup, null, true);
  for (const id of ["restart", "bout-end-replay"]) need(id).addEventListener("click", replay);
  for (const id of ["random-replay", "bout-end-random"]) need(id).addEventListener("click", () => void begin(redrawn()));
  for (const id of ["leave", "bout-end-leave"]) need(id).addEventListener("click", setup);
  need<HTMLButtonElement>("to-menu").addEventListener("click", () => context.navigate(MENU_HREF));
  if (reel?.back) {
    const back = reel.back, link = need<HTMLAnchorElement>("case-back"), button = need<HTMLButtonElement>("bout-end-back");
    link.href = back; link.hidden = false; button.hidden = false;
    button.addEventListener("click", () => context.navigate(back));
  }
  for (const control of [nextButton, autoLabel]) for (const type of ["pointerdown", "pointermove"]) control.addEventListener(type, event => event.stopPropagation());
  nextButton.addEventListener("click", () => { nextButton.blur(); playTrial(at + 1); });
  autoBox.addEventListener("change", () => {
    autoBox.blur(); auto = autoBox.checked;
    context.replace(location.search + reelAt());
    clearTimeout(nextTimer);
    if (auto && trialShown && at + 1 < trials!.length) nextTimer = setTimeout(() => playTrial(at + 1), TRIAL_BEAT_MS);
  });
  const help = (open: boolean) => show("help", open);
  /** Whether the person's pointer gives their side an order now. */
  const orders = () => !!bout?.person && !paused && screen === "fight" && !bout.news?.verdict;
  const player = playerControls<Ray>(canvas, {
    signal: context.signal,
    enabled: orders,
    pick: ({ clientX, clientY }) => {
      const pick = pickingCoordinates(engine, { clientX, clientY }, canvas.getBoundingClientRect());
      const ray = scene.createPickingRay(pick.x, pick.y, null, camera);
      return { origin: vec(ray.origin), direction: vec(ray.direction), length: camera.maxZ };
    },
    order: ray => bout?.link.input({ kind: "point", ray }),
  });
  const releaseInput = () => { player.reset(); leadSent = ""; };
  youPicker.addEventListener("change", () => {
    youPicker.blur();
    if (!bout || trial) return;
    const next = youPicker.value === "left" || youPicker.value === "right" ? youPicker.value : null;
    if (next === bout.person) return;
    releaseInput();
    you = next; bout.person = next;
    routes.update([]);
    bout.link.input({ kind: "control", side: next });
    showControl();
    for (const row of rows) {
      row.choices.reset();
      renameControl[row.side]?.();
    }
    context.replace(youSearch(location.search, you) + location.hash);
    setPaused(paused);
    readout();
  });
  window.addEventListener("keydown", (event) => {
    if (event.target instanceof HTMLElement && event.target.matches("input, select, textarea")) return;
    if (event.key === "?") { help(need("help").classList.contains("gone")); return; }
    if (!bout) return;
    if (event.key === " " || event.key === "Escape") { event.preventDefault(); if (!bout.news?.verdict) setPaused(!paused); }
    else if (event.key === "r" || event.key === "R") replay();
  }, { signal: context.signal });
  // Losing focus pauses the bout, and lets go of every key and button: their releases are not heard.
  window.addEventListener("blur", () => {
    releaseInput();
    if (bout && !bout.news?.verdict) setPaused(true);
  }, { signal: context.signal });
  cameraControls(canvas, { signal: context.signal, enabled: () => screen === "fight", orders, camera: {
    orbit(dx, dy) { rig.orbit(dx, dy); requestFrame(); },
    zoom(factor) { rig.zoom(factor); requestFrame(); },
  } });
  const steer = () => {
    if (!bout?.person) return;
    const lead = player.sample({ x: -Math.sin(rig.azimuth), z: -Math.cos(rig.azimuth) });
    const sent = JSON.stringify(lead);
    if (sent !== leadSent) { leadSent = sent; bout.link.input({ kind: "lead", lead }); }
  };
  const airAt = new Vector3();
  const frame = (still = false) => {
    // A still view reaches the chosen framing in its one draw.
    if (still) rig.reset();
    rig.frame(screen, subjects, still ? Infinity : engine.getDeltaTime() / 1000, engine.getAspectRatio(camera));
    audio.setView(camera.position, { x: Math.sin(rig.azimuth), z: Math.cos(rig.azimuth) });
    if (profile.view === "world") arena.updateRoomOcclusion(screen === "fight" && bout ? SIDES.map(side => {
      const drawn = bodies.get(side)!;
      return { point: drawn.head?.position ?? drawn.body.centre };
    }) : []);
  };
  /** The world's time last shown, s. */
  let shownTime = 0;
  /** Pose every body between `at`'s frames. */
  const pose = (at: Between) => {
    for (const body of shownBodies) {
      posePuppet(body.puppet, body.offset, at);
      body.life = bodyBetween(body.offset, at, body.centre).life;
    }
    shownTime = at.from[0]! + (at.to[0]! - at.from[0]!) * at.share;
    flashes.update(shownTime);
  };
  const readout = () => {
    const news = bout?.news;
    if (!bout || !news) return;
    const own = bout.person ? news.sides[bout.person] : null;
    routes.update(own && !news.verdict ? [{ from: own.feet, points: own.route ?? [], forced: false, attacking: own.target !== null }] : []);
    const time = news.start + (news.verdict?.time ?? news.clock);
    const draining = !news.verdict && (bout.recipe.ends ?? GAME_ENDS).some(config => {
      const rule = endRuleOf(config);
      return (rule.drained?.(news.clock, { ...rule.defaults, ...config }) ?? 0) > 0;
    });
    context.root.classList.toggle("is-draining", draining);
    // The pulse follows the bout's clock, so pause and slow motion hold the damage cue too.
    if (draining) context.root.style.setProperty("--drain-opacity", String(.75 + .25 * Math.cos(news.clock * Math.PI)));
    for (const row of rows) {
      const side = news.sides[row.side], controller = controllers[row.side];
      row.bar.value = bodies.get(row.side)?.body.life ?? 1;
      row.condition.render({ ...side.hud, parts: bout.damage[row.side] }, time);
      // What its line says: the verdict, its time down, or what it is doing, which the style sheet hides where its chips show it.
      const saying = news.verdict ? "verdict" : side.down ? "down" : side.hud.now.length ? "doing" : "plain";
      if (row.status.dataset.kind !== saying) row.status.dataset.kind = saying;
      row.status.textContent = news.verdict
        ? news.verdict.winner === null ? "Draw" : news.verdict.winner === row.side ? "Winner" : "Defeated"
        : side.down
        ? `${side.holder}${side.downFor !== null && bout.recipe.recoverySeconds ? ` - ${Math.max(0, bout.recipe.recoverySeconds - side.downFor).toFixed(1)} s recovery left` : " - getting up"}`
        : `${controller} - ${side.phase}`;
      if (row.mind.open) row.inspector?.refresh();
      const leads = bout.person === row.side && !news.verdict;
      row.target.hidden = !leads || side.target === null;
      row.target.textContent = side.target === null ? "" : `Target: ${ARENA_SIDES[side.target as Side]?.name ?? side.target}`;
      // What the worker sends of the side: its choices while their list is open or opens, its mind while inspected.
      const look = { menu: row.choices.element.open || leads && choosing, mind: row.mind.open }, looked = JSON.stringify(look);
      if (looked !== looksSent[row.side]) { looksSent[row.side] = looked; bout.link.input({ kind: "look", side: row.side, ...look }); }
      row.choices.refresh(() => side.menu ?? null, { picks: leads, opens: leads && choosing });
    }
    // While either side is helped, each side's steadiness, per cent of its weight: the link's, or its character's.
    const helped = SIDES.some((side) => news.sides[side].assisted);
    const steadiness = SIDES.map((side) => bout!.recipe.steadiness?.[side] ?? bout!.specs[side].attributes.steadiness.value);
    // While either side is hasted, each side's haste, per cent over a person's, signed.
    const haste = SIDES.map((side) => bout!.specs[side].attributes.haste.value), hasted = haste.some((h) => h !== HUMAN_HASTE.value);
    clock.textContent = `${(news.verdict?.time ?? news.clock).toFixed(1)} s${helped ? ` · steadiness ${steadiness.join(" / ")} %` : ""}${hasted ? ` · haste ${haste.map(hasteText).join(" / ")} %` : ""}${trial ? " · replay" : ""}`;
    // A trial ends where it was scored: its verdict, if any, and its outcome as it was read.
    if (trial && news.done && !trialShown) {
      trialShown = true;
      arena.drawing?.reset();
      const last = at + 1 >= trials!.length, { verdict } = news;
      need("bout-end").style.setProperty("--side-colour", verdict?.winner ? ARENA_SIDES[verdict.winner].colour : "var(--hot)");
      need("bout-verdict").textContent = `Trial ${at + 1} of ${trials!.length}${trial.outcome === null ? "" : `: ${trial.outcome}`}${last ? " · the reel is played" : ""}`;
      const decided = verdict ? `${verdict.winner ? `${matchupLabel(verdict.winner)} ` : ""}${endingText(verdict.ending)} · ` : "";
      need("bout-ending").textContent = `${trial.condition} · ${decided}${news.clock.toFixed(1)} s`;
      show("bout-end", true); audio.setActive(false); pauseButton.hidden = true;
      if (auto && !last) nextTimer = setTimeout(() => playTrial(at + 1), TRIAL_BEAT_MS);
    }
    if (!trial && news.verdict && !verdictShown) {
      pauseButton.hidden = true;
      verdictShown = true;
      arena.drawing?.reset();
      const { winner, ending, time } = news.verdict;
      const how = endingText(ending);
      need("bout-end").style.setProperty("--side-colour", winner ? ARENA_SIDES[winner].colour : "var(--hot)");
      need("bout-verdict").textContent = winner ? `${ARENA_SIDES[winner].label} wins${winner === you ? " (you)" : ""}` : "Draw";
      need("bout-ending").textContent = `${winner ? `${matchupLabel(winner)} ` : ""}${how} · ${time.toFixed(1)} s`;
      show("bout-end", true); audio.setActive(false);
    }
  };

  const measurement = new URLSearchParams(location.search).get("measure") === "1" ? arenaMeasurement(document.body) : null;
  let firstFrame = true;
  function requestFrame() { engine.runRenderLoop(render); }
  function render() {
    sync();
    if (context.busy) { firstFrame = true; meter.reset(); return; }
    // A held world is still once the moment drawn has reached its last frame.
    const still = (paused || bout?.news?.done === true) && (bout?.link.caughtUp() ?? true);
    if (firstFrame) meter.reset();
    const shownBefore = shownTime;
    const timing = meter.frame(() => {
      const seconds = firstFrame ? 0 : engine.getDeltaTime() / 1000; firstFrame = false;
      if (bout) {
        const received = bout.link.received(), now = performance.now();
        meter.world(received, running ? bout.link.newest[2]! : 0);
        if (running && !bout.news?.verdict && !bout.news?.done) arena.drawing?.sample(bout.link.newest[1]!, bout.link.hz, received.ms, now);
        const newest = bout.link.newest;
        pose(still ? { from: newest, to: newest, share: 1 } : bout.link.between(now));
        if (!still && bout.news) for (const { side, speed, at } of bout.news.air) audio.swish(side, speed, airAt.set(at[0], at[1], at[2]));
      }
      if (!still && profile.view === "world") arena.burn(seconds);
      frame(still);
      if (!context.busy) steer();
      readout(); audio.update(); overlay?.update();
      scene.render(true, still);
    });
    measurement?.record({ ...timing, simulated: shownTime - shownBefore, time: shownTime, hz: bout?.link.hz ?? 0,
      active: running && !!bout && !bout.news?.verdict && !bout.news?.done });
    // A view change can need fresh shaders. Keep drawing until the frozen view is complete.
    if (still && drawnReady(scene)) {
      engine.stopRenderLoop(render);
      meter.idle(); firstFrame = true;
    }
  }
  engine.onResizeObservable.add(requestFrame);
  engine.onContextRestoredObservable.add(requestFrame);
  requestFrame();
  context.own(() => measurement?.dispose());
  /**
   * From a console: the bout's world (`WorldLink`, its tape by `world.tape()`), its verdict, its
   * bodies' puppets, and `step(n)`, which takes `n` steps in the worker, then draws the newest, as
   * a hidden tab needs.
   */
  const step = async (steps = 1) => {
    if (!bout) return;
    await bout.link.step(steps);
    const newest = bout.link.newest;
    pose({ from: newest, to: newest, share: 1 });
    frame(); readout();
    scene.render();
  };
  Object.assign(window, { __arena: { get world() { return bout?.link ?? null; }, get verdict() { return bout?.news?.verdict ?? null; },
    get puppets() { return shownBodies.map((body) => body.puppet); }, step, scene, engine } });

  const unread = unreadMinds(location.search);
  bootNote.textContent = [...unread, ...trials ? [trialNote(trials[at]!)] : []].join(" ");
  beginButton.disabled = false;
  // A reel plays from its trial at once: it has no setup of its own. A link that names its matchup
  // opens the bout directly, unless a mind it names could not be read.
  if (trials) playTrial(at);
  else if (context.autostart && new URLSearchParams(location.search).has(MATCHUP_PARAM) && unread.length === 0) await begin(matchup);
  else void Promise.all(SIDES.map(side => drawPreview[side]!())).then(() => {
    if (!context.signal.aborted && screen === "setup") void prepareLevel(level);
  });
  context.own(() => unhookConsole("__arena", engine));
}
