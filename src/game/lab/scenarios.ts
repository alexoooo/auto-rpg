import { readViewSettings, viewSearch, type ViewSettings } from "../appearance/view.ts";
import { appearanceFor, type Appearance } from "../appearance/appearance.ts";
import { playHref } from "../route.ts";
import { CHARACTERS } from "../appearance/characters.ts";
import { HUMANOID_MODELS, modelLabel, modelSpec, type HumanoidModel } from "../../core/bodies/models.ts";
import { CARRIED, type Loadout } from "../../core/bodies/items/carried.ts";
import type { GameContext } from "../context.ts";
import { offered, presetFitsModel, type MindPreset } from "../../minds/catalog/controller.ts";
import type { MindConfig } from "../../minds/catalog/config.ts";
import type { BodySpec, SkillChoices } from "../../core/bodies/spec/body.ts";
import { mindLinks, type Staging } from "../../minds/catalog/config-link.ts";
import { isWayUp, type TechniqueName } from "../../skills/recovery/shared/technique.ts";
import { readAttributes, writeAttributes } from "../attribute-link.ts";
import type { AttributeOverrides } from "../../core/bodies/character-attributes.ts";
import { loadoutAttributes, loadoutSpec } from "./loadout.ts";
import { GROUND_LEVELS, type GroundLevel } from "./ground-environment.ts";
import { GROUND_POSTURES } from "./ground-starts.ts";
import { dummyParts } from "./dummy-spec.ts";
import { attackTargetPart as targetPart } from "./attack-target.ts";

/**
 * **The lab's scenarios, and the address that opens one.** `?play=lab` is the scenario menu
 * (`setup.ts`); `?play=lab&scenario=…` runs that scenario (`main.ts`), where the loadout, the steadiness, the mind, the
 * rate, the view and the camera are chosen, and the address keeps them: the mind as a preset's id or
 * its whole tree (`readMind`). Choosing a scenario, or going back to
 * the menu, is a navigation, as every change of screen in the game is.
 *
 * Pure and free of the DOM. The menu reads its options from here, so an option offered is one the lab has.
 */

export type ScenarioId = "balance" | "attack" | "locomotion" | "ground" | "reach";

interface ScenarioInfo {
  readonly id: ScenarioId;
  readonly name: string;
  /**
   * What it gives a mind and asks of it (`Staging`): Attack drives a mind against targets, so it
   * must strike; any other asks nothing beyond fitting the body, so a mind may hold what it never
   * uses. None gives anything beyond the body and the world.
   */
  readonly staging: Staging;
  /**
   * Whether it asks its body nothing, its mind deciding for itself by its objective (Reach), and
   * plays the Walker unless the address names another; every other drives its body by orders,
   * and plays Option Mind.
   */
  readonly byItself: boolean;
}

/** What a scenario that asks nothing of a mind gives it: the menu's, and all but Attack's. */
const NO_STAGING: Staging = { entry: [] };

/** Every scenario, in the menu's order; the first is the default. */
export const SCENARIOS: readonly ScenarioInfo[] = [
  { id: "balance", name: "Balance", staging: NO_STAGING, byItself: false },
  { id: "ground", name: "Stand-up", staging: NO_STAGING, byItself: false },
  { id: "attack", name: "Attack", staging: { entry: ["attacks"] }, byItself: false },
  { id: "locomotion", name: "Locomotion", staging: NO_STAGING, byItself: false },
  { id: "reach", name: "Reach a place", staging: NO_STAGING, byItself: true },
];
const infoOf = (scenario: ScenarioId | null): ScenarioInfo | undefined => SCENARIOS.find((s) => s.id === scenario);

export const MODELS: readonly { readonly id: HumanoidModel; readonly name: string }[] =
  HUMANOID_MODELS.map((id) => ({ id, name: modelLabel(id) }));
/** The hands that hold, and the clothing worn or not, as the loadout names them. */
export const LAB_HANDS = ["right", "left"] as const;
export const LAB_WORN = ["boots", "armour"] as const;

/**
 * What each body wears unless the address says: the Character Lab's own default loadout for
 * the humans, the Warrior armoured and the Rogue not; the skeleton wears nothing.
 */
const WORN: Readonly<Record<HumanoidModel, { readonly boots: boolean; readonly armour: boolean }>> = {
  man: CHARACTERS.man.defaults,
  woman: CHARACTERS.woman.defaults,
  skeleton: { boots: false, armour: false },
};

/**
 * **A loadout**: the body, what each hand holds, and what it wears. The body and the hands are
 * physical: they make the spec (`loadout.ts`). Boots and armour are the skin's meshes alone; the
 * core has no clothing, and the boot is in the foot's shape whatever the skin shows.
 */
/** A loadout: the model, what each hand holds, and the clothing worn. */
export type LabLoadout = {
  readonly model: HumanoidModel;
  readonly attributes?: AttributeOverrides;
  /** Its character's skills in place of its own (`Character.skills`), an evaluation's fall's; none for its own. */
  readonly skills?: SkillChoices;
  /**
   * The body's haste, per cent over a person's speed in its legs, in place of its character's
   * (`AttributeSpec.haste`); null is the character's.
   */
  readonly haste: number | null;
}
  & Loadout & Readonly<Record<(typeof LAB_WORN)[number], boolean>>;

/**
 * The physics and control rates on offer, Hz: the game's (`PHYSICS_HZ`, which the test pins
 * this to without the menu loading the engine), and a finer step where the readings converge.
 */
export const LAB_RATES = [120, 480] as const;
type LabRate = (typeof LAB_RATES)[number];


/** Whether `scenario` asks its body nothing (`ScenarioInfo.byItself`); the menu asks. */
const byItself = (scenario: ScenarioId | null): boolean => infoOf(scenario)?.byItself ?? false;

/** What `scenario` gives a mind and asks of it (`ScenarioInfo.staging`); the menu, nothing. */
export const labStaging = (scenario: ScenarioId | null): Staging => infoOf(scenario)?.staging ?? NO_STAGING;

/** What a Stand-up body gets up by (`LabAddress.ground.rise`): the first, its mind's own techniques. */
export const GROUND_RISES = ["mind", "stand-up"] as const;
export type GroundRise = (typeof GROUND_RISES)[number];

/** The Attack field's target count and random seed unless the address supplies them. */
const LAB_TARGETS = { most: 30, count: 10, seed: 1 } as const;

export interface LabAddress extends LabLoadout, ViewSettings {
  readonly ground: {
    /** The ground a fall happens on (`GROUND_LEVELS`): the stand-up target's falls are on the open floor. */
    readonly level: GroundLevel;
    /** A technique its mind gets up by alone, in place of those it names; "mind", as `rise` says. */
    readonly drive: "mind" | TechniqueName;
    /** What the mind gets up by: its own techniques or the game's Stand up's. */
    readonly rise: GroundRise;
    /** Shoved once, dropped, placed on the ground, or a round of the stand-up target's falls (`startGround`). */
    readonly start: "shoved" | "dropped" | "placed" | "round";
    readonly posture: (typeof GROUND_POSTURES)[number];
    /** Null draws the shove from the seed. */
    readonly degrees: number | null;
    readonly impulse: number | null;
    readonly foe: 0 | 1 | 2 | 4;
    readonly gusts: boolean;
  };
  readonly appearance: Appearance;
  /** The scenario to run; none is the menu. */
  readonly scenario: ScenarioId | null;
  /** The body's steadiness, per cent of its weight, in place of its character's (`AttributeSpec.steadiness`); null is the character's. */
  readonly steadiness: number | null;
  /** A limb of the body crippled from the start (`crippleLimb`), by its name (`LimbSpec.name`); null, none. */
  readonly crippled: string | null;
  /** A limb of the body cut off from the start (`cutOff`), by its name (`LimbSpec.name`); null, none. */
  readonly cut: string | null;
  /** The body's mind, as the address carries it: faults and all (`labMind`). */
  readonly mind: MindConfig;
  readonly hz: LabRate;
  /** Targets maintained in the Attack field, 0 to `LAB_TARGETS.most`. */
  readonly targets: number;
  /** The anatomical part the Attack field's physical targets represent (`targetPartOf`). */
  readonly targetPart: string;
  readonly seed: number;
}

const KEYS = [
  "groundLevel", "groundRise", "groundStart", "groundPosture", "groundDegrees", "groundImpulse", "groundFoe", "groundGusts",
  "scenario", "model", "appearance", "right", "left", "boots", "armour", "crippled", "cut", "mind",
  "hz", "view", "camera", "projection", "targets", "targetPart", "seed",
] as const;

/** A switch in the address: `1` on, `0` off, anything else `fallback`. */
/** A whole number in the address, from `least` to `most`: plain digits, anything else `fallback`. */
function whole(value: string | null, least: number, most: number, fallback: number): number {
  if (value === null || !/^\d{1,10}$/.test(value)) return fallback;
  const n = Number(value);
  return n >= least && n <= most ? n : fallback;
}

const flag = (value: string | null, fallback: boolean): boolean => value === "1" ? true : value === "0" ? false : fallback;

/** Bind createLabScenarios to one immutable application context. */
export function createLabScenarios(context: GameContext) {
  const { treeObeys } = context.catalog;
  const TECHNIQUES = context.techniques;
  const MINDS = context.catalog.minds;
  const { mindFaults, mindText, readMind } = mindLinks(context.catalog);
  const attackTargetPart = (spec: BodySpec, mind: MindConfig) => targetPart(context, spec, mind);


  /**
   * **Standard** (`option-standard`), what every scenario but Reach plays unless the address names another
   * mind; it carries out the scenario's orders, or its script made orders (`Actor.drive`).
   */
  const LAB_MIND = MINDS["option-standard"]!.config;

  /** **The Walker** (`walker`), what Reach plays unless the address names another mind that decides for itself; on no other menu. */
  const LAB_WALKER = MINDS.walker!.config;

  /**
   * The mind `scenario` plays unless the address names another: the Walker where it asks its body
   * nothing (`byItself`), Option Mind elsewhere.
   */
  const scenarioMind = (scenario: ScenarioId | null): MindPreset => byItself(scenario) ? MINDS.walker! : MINDS["option-standard"]!;

  /**
   * Whether the Lab can drive `config` in `scenario`: by itself, where the scenario asks nothing of
   * it (`byItself`); elsewhere by orders, where it carries them out (`treeObeys`): the scenario's
   * own, or its script's made orders (`Actor.drive`).
   */
  const labDrives = (config: MindConfig, scenario: ScenarioId | null): boolean => byItself(scenario) || treeObeys(config);

  /** Named configurations offered for a model; a custom JSON tree is still checked by its parts. */
  const labMindsForModel = (model: BodySpec["model"]): Readonly<Record<string, MindPreset>> =>
    Object.fromEntries(Object.entries(MINDS).filter(([, preset]) => presetFitsModel(preset, model)));

  /**
   * Named calibrations the body `spec` and the scenario can run, including externally registered
   * minds; one driven by orders or by itself (`labDrives`), only where it is offered on the menus
   * (`offered`) or is the scenario's own (`scenarioMind`), as the Walker is Reach's.
   * Given the `loadout` that made `spec`, a preset that brings a character (`MindPreset.character`) is
   * judged on the body the loadout makes with it, as choosing it loads it.
   */
  const labPresets = (spec: BodySpec, scenario: ScenarioId | null, loadout?: LabLoadout) => Object.entries(labMindsForModel(spec.model))
    .filter(([, preset]) => {
      if (!labDrives(preset.config, scenario)) return false;
      if (!offered(preset) && preset.config !== scenarioMind(scenario).config) return false;
      const judged = loadout && preset.character
        ? loadoutSpec({ ...loadout, attributes: { ...loadout.attributes, ...preset.character } })
        : spec;
      return mindFaults(preset.config, judged, labStaging(scenario)).length === 0;
    })
    .map(([id, preset]) => ({ id, ...preset }));

  /**
   * What a Lab body of `spec` is driven by under the mind `config`, and what is wrong with `config`
   * (`mindFaults`): a faulty mind plays the scenario's own (`scenarioMind`).
   */
  function labMind(
    config: MindConfig,
    spec: BodySpec,
    scenario: ScenarioId | null = null,
  ): { readonly plays: MindConfig; readonly faults: readonly string[] } {
    const driven = labDrives(config, scenario);
    const faults = driven ? mindFaults(config, spec, labStaging(scenario)) : ["the Lab drives a mind that carries out orders"];
    return { plays: driven && faults.length === 0 ? config : scenarioMind(scenario).config, faults };
  }

  /**
   * The part the Attack field's targets are made of for a body of `spec` under `mind`: `requested`,
   * where a ball is made of it, else the part its mind's strikes aim at (`attackTargetPart`).
   */
  const targetPartOf = (spec: BodySpec, mind: MindConfig, requested: string | null): string =>
    requested !== null && dummyParts(spec).includes(requested) ? requested : attackTargetPart(spec, mind);

  /**
   * `address` under `mind`: where its target part is the one its last mind's strikes aim at
   * (`targetPartOf`), the one `mind`'s do; one chosen stays.
   */
  function labWithMind(address: LabAddress, mind: MindConfig): LabAddress {
    const spec = modelSpec(address.model);
    const targetPart = address.targetPart === attackTargetPart(spec, address.mind) ? attackTargetPart(spec, mind) : address.targetPart;
    return { ...address, mind, targetPart };
  }

  /** Read the lab's address; anything missing or unknown is the default. */
  function labAddress(search: string): LabAddress {
    const query = new URLSearchParams(search);
    const attributes = readAttributes(query, "body");
    const model = MODELS.find((m) => m.id === query.get("model"))?.id ?? MODELS[0].id;
    const worn = WORN[model];
    const bounded = (key: string, lo: number, hi: number, fallback: number): number => {
      const text = query.get(key);
      const value = text === null || text.trim() === "" ? NaN : Number(text);
      return Number.isFinite(value) && value >= lo && value <= hi ? value : fallback;
    };
    const scenario = SCENARIOS.find((s) => s.id === query.get("scenario"))?.id ?? null;
    const mind = readMind(query.get("mind"), labMindsForModel(model)) ?? scenarioMind(scenario).config;
    return {
      ground: {
        level: (Object.keys(GROUND_LEVELS) as GroundLevel[]).find(v => v === query.get("groundLevel")) ?? "open",
        drive: (Object.keys(TECHNIQUES) as TechniqueName[]).find(v => v === query.get("groundDrive") && isWayUp(TECHNIQUES[v])) ?? "mind",
        rise: GROUND_RISES.find(v => v === query.get("groundRise")) ?? "mind",
        start: (["shoved", "dropped", "placed", "round"] as const).find(v => v === query.get("groundStart")) ?? "shoved",
        posture: GROUND_POSTURES.find(v => v === query.get("groundPosture")) ?? "back",
        degrees: query.has("groundDegrees") ? bounded("groundDegrees", 0, 360, 0) : null,
        impulse: query.has("groundImpulse") ? bounded("groundImpulse", 40, 90, 60) : null,
        foe: ([0, 1, 2, 4] as const).find(v => String(v) === query.get("groundFoe")) ?? 0,
        gusts: flag(query.get("groundGusts"), false),
      },
      scenario,
      model,
      attributes,
      appearance: appearanceFor(model, query.get("appearance")),
      right: CARRIED.find((h) => h === query.get("right")) ?? "empty",
      left: CARRIED.find((h) => h === query.get("left")) ?? "empty",
      boots: flag(query.get("boots"), worn.boots),
      armour: flag(query.get("armour"), worn.armour),
      steadiness: attributes.steadiness ?? null,
      haste: attributes.haste ?? null,
      crippled: modelSpec(model).wounds.limbs.find((limb) => limb.name === query.get("crippled"))?.name ?? null,
      cut: modelSpec(model).wounds.limbs.find((limb) => limb.name === query.get("cut"))?.name ?? null,
      mind,
      hz: LAB_RATES.find((r) => String(r) === query.get("hz")) ?? LAB_RATES[0],
      ...readViewSettings(search),
      targets: whole(query.get("targets"), 0, LAB_TARGETS.most, LAB_TARGETS.count),
      targetPart: targetPartOf(modelSpec(model), mind, query.get("targetPart")),
      // A seed is taken modulo 2^32 (`mulberry32`), so any whole number under it names one stream.
      seed: whole(query.get("seed"), 0, 4294967295, LAB_TARGETS.seed),
    };
  }

  /**
   * The address of `address`, keeping whatever else `search` holds. The menu keeps the loadout,
   * the steadiness, the mind, the rate, the view and the camera, so going back to it and on to another scenario keeps them too.
   */
  function labHref(address: LabAddress, search = ""): string {
    const query = new URLSearchParams(playHref("lab", search));
    for (const key of KEYS) query.delete(key);
    if (address.ground.level !== "open") query.set("groundLevel", address.ground.level);
    query.delete("groundDrive");
    if (address.ground.drive !== "mind") query.set("groundDrive", address.ground.drive);
    if (address.ground.rise !== "mind") query.set("groundRise", address.ground.rise);
    if (address.ground.start !== "shoved") query.set("groundStart", address.ground.start);
    if (address.ground.posture !== "back") query.set("groundPosture", address.ground.posture);
    if (address.ground.degrees !== null) query.set("groundDegrees", String(address.ground.degrees));
    if (address.ground.impulse !== null) query.set("groundImpulse", String(address.ground.impulse));
    if (address.ground.foe !== 0) query.set("groundFoe", String(address.ground.foe));
    if (address.ground.gusts) query.set("groundGusts", "1");
    if (address.scenario) query.set("scenario", address.scenario);
    query.set("model", address.model);
    const appearance = appearanceFor(address.model, address.appearance);
    if (appearance !== "default") query.set("appearance", appearance);
    query.set("right", address.right);
    query.set("left", address.left);
    query.set("boots", address.boots ? "1" : "0");
    query.set("armour", address.armour ? "1" : "0");
    writeAttributes(query, "body", loadoutAttributes(address));
    if (address.crippled !== null) query.set("crippled", address.crippled);
    if (address.cut !== null) query.set("cut", address.cut);
    query.set("mind", mindText(address.mind, labMindsForModel(address.model)));
    query.set("hz", String(address.hz));
    const shown = new URLSearchParams(viewSearch("", address));
    for (const [key, value] of shown) query.set(key, value);
    if (address.targets !== LAB_TARGETS.count) query.set("targets", String(address.targets));
    const spec = modelSpec(address.model);
    const part = targetPartOf(spec, address.mind, address.targetPart);
    if (part !== attackTargetPart(spec, address.mind)) query.set("targetPart", part);
    if (address.seed !== LAB_TARGETS.seed) query.set("seed", String(address.seed));
    return `?${query}`;
  }
  return { LAB_MIND, LAB_WALKER, scenarioMind, labPresets, labMind, labWithMind, labAddress, labHref };
}
