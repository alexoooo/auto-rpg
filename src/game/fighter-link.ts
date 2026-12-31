import type { AttributeOverrides } from "../core/bodies/character-attributes.ts";
import { isSide, type Side } from "../core/bodies/bilateral.ts";
import { EMPTY_LOADOUT, loadoutKey, readLoadout, type Loadout } from "../core/bodies/items/carried.ts";
import { characterNamed, modelHolding, modelHolds, readCharacter, type BodyModel } from "../core/bodies/models.ts";
import type { SkillChoices } from "../core/bodies/spec/body.ts";
import { isRefused } from "../core/refusal.ts";
import { FIGHT_ENTRY } from "../minds/catalog/catalog.ts";
import { mindLinks, type LinkedMind } from "../minds/catalog/config-link.ts";
import type { MindConfig } from "../minds/catalog/config.ts";
import { presetFitsModel } from "../minds/catalog/controller.ts";
import { isPackage, PACKAGE, packageOf } from "../minds/package/controller.ts";
import { appearanceFor, type Appearance } from "./appearance/appearance.ts";
import { readAttributes, writeAttributes } from "./attribute-link.ts";
import type { GameContext } from "./context.ts";
import { fighterBody, type Fighter } from "./fighter.ts";
import { characterLoadout } from "./model-loadouts.ts";
import { readSkills, writeSkills } from "./skill-link.ts";

/**
 * **A fighter in an address**: every one of its keys begins with its scope, a seat of the Arena (`left`, `right`) or a slot of the
 * Crypt (`hero`, `ally-0`, `enemy.skeleton`), so a fighter set up in one is the same fighter in the other under its scope.
 *
 * - `<scope>.character` is its character, by name, or a body for its own (`readCharacter`);
 * - `<scope>.<attribute>` each attribute it has over its character's (`readAttributes`);
 * - `<scope>.skills` its skills in place of its character's (`readSkills`);
 * - `<scope>.loadout` what its hands hold, the left's first (`loadoutKey`);
 * - `<scope>.front` the foot it keeps ahead, `left` or `right`, where that is chosen and not by what it holds;
 * - `<scope>.control` the preset its Mind is, or was changed from, and `<scope>.mind` its Mind's whole tree where it was changed, or
 *   the file its AI is;
 * - `<scope>.appearance` its look, which is no part of the fighter.
 */

/**
 * What a page starts `<scope>` on where its address says nothing: its character, and what a `character` holds there, `named` by
 * the address or the start's own.
 */
export interface FighterStart {
  readonly character: string;
  readonly loadout: (character: string, named: boolean) => Loadout;
}

/** Whether `query` names `scope`'s character. */
export const namesFighter = (query: URLSearchParams, scope: string): boolean => query.has(`${scope}.character`);

/** The character `query` names for `scope`; `start` where it names none there is. */
export const linkedCharacter = (query: URLSearchParams, scope: string, start: string): string =>
  readCharacter(query.get(`${scope}.character`) ?? undefined) ?? start;

/** What `scope`'s hands hold: what the address says, else the start's; and nothing on a body that can hold nothing. */
export function linkedLoadout(query: URLSearchParams, scope: string, start: FighterStart): Loadout {
  const character = linkedCharacter(query, scope, start.character);
  if (!modelHolds(characterNamed(character).model)) return EMPTY_LOADOUT;
  return readLoadout(query.get(`${scope}.loadout`) ?? "") ?? start.loadout(character, namesFighter(query, scope));
}

/** `scope`'s look on a body of `model`. */
export const linkedAppearance = (query: URLSearchParams, scope: string, model: BodyModel): Appearance =>
  appearanceFor(model, query.get(`${scope}.appearance`));

/** Writes `scope`'s look where it is not the ordinary one. */
export function writeAppearance(query: URLSearchParams, scope: string, model: BodyModel, appearance: Appearance): void {
  const shown = appearanceFor(model, appearance);
  if (shown === "default") query.delete(`${scope}.appearance`);
  else query.set(`${scope}.appearance`, shown);
}

/**
 * Another character picked for `scope` in `query`: it starts from its own looks, skills, front foot and Mind, holding its own
 * items where it has any and else what the hands held, with the attributes that were set.
 */
export function pickCharacter(query: URLSearchParams, scope: string, character: string, start: FighterStart): void {
  const own = characterNamed(character).items === undefined ? linkedLoadout(query, scope, start) : characterLoadout(character);
  for (const key of ["skills", "front", "control", "mind", "appearance"]) query.delete(`${scope}.${key}`);
  query.set(`${scope}.character`, character);
  query.set(`${scope}.loadout`, loadoutKey(own));
}

/** A side's choice of mind: a preset's id (`MINDS`), or `PACKAGE` for an AI from a file, which its Mind names. */
export type Control = string;

/** What a setup's pickers hold for a fighter, and its address says of it. */
export interface FighterChoices {
  readonly character: string;
  /** What a person or a link sets, over its character's and its preset's (`controlCharacter`). */
  readonly attributes: AttributeOverrides;
  /** Undefined keeps its character's own. */
  readonly skills: SkillChoices | undefined;
  readonly loadout: Loadout;
  /** The foot it keeps ahead (`Fighter.front`); undefined where none is chosen. */
  readonly front: Side | undefined;
  /** The preset its Mind is, or was changed from; null for a Mind of no preset, read again as its body's default changed. */
  readonly control: Control | null;
  readonly mind: MindConfig;
  readonly appearance: Appearance;
}

/** A fighter as an address carries it: the choices, its Mind's faults, and why an address's Mind could not be read, else null. */
export interface LinkedFighter extends FighterChoices {
  readonly control: Control;
  readonly faults: LinkedMind["faults"];
  readonly unread: string | null;
}

/** Bind the reading and writing of fighters to an application's Minds. */
export function createFighterLinks(context: Pick<GameContext, "catalog" | "defaultMind" | "modelRefusal">) {
  const { defaultMind, modelRefusal } = context;
  const MINDS = context.catalog.minds;
  const { parseMind, readMind, writeMind } = mindLinks(context.catalog);

  /** The selectable controllers' names on the page, by id. */
  const CONTROLS: Readonly<Record<Control, string>> =
    Object.freeze(Object.fromEntries(Object.entries(MINDS).map(([id, mind]) => [id, mind.label])));

  /** A side's attributes under `control`: the preset's (`MindPreset.character`), and over it those a person or a link sets. */
  const controlCharacter = (control: Control, attributes: AttributeOverrides = {}): AttributeOverrides =>
    ({ ...MINDS[control]?.character, ...attributes });

  /**
   * Pickers and links accept the same choices: the minds a body of `model` carrying `loadout`, its
   * attributes as each mind would play it (`controlCharacter`), can carry out (`modelRefusal`, a
   * fight's entry rules), so a mind that works with one loadout is offered with no other.
   */
  function controlsFor(model: BodyModel, loadout: Loadout = EMPTY_LOADOUT, attributes?: AttributeOverrides): readonly Control[] {
    return Object.keys(MINDS).filter((control) => presetFitsModel(MINDS[control]!, model)
      && modelRefusal({ model, loadout, attributes: controlCharacter(control, attributes) }, MINDS[control]!.config, FIGHT_ENTRY) === null);
  }

  /** The choice a side starts on: its character's own mind (`defaultMind`) where it is offered, else the first offered. */
  function defaultControl(
    model: BodyModel, loadout: Loadout = EMPTY_LOADOUT, character?: string, attributes?: AttributeOverrides,
  ): Control {
    const choices = controlsFor(model, loadout, attributes);
    const own = defaultMind(model, loadout, character);
    return choices.find((control) => MINDS[control]!.config === own) ?? choices[0]!;
  }

  /** The fighter `choices` make. */
  const chosenFighter = ({ character, attributes, skills, loadout, front, control, mind }: FighterChoices): Fighter =>
    ({
      character, attributes: control === null ? attributes : controlCharacter(control, attributes), skills: skills ?? null, loadout,
      ...front ? { front } : {}, mind,
    });

  /**
   * **`scope`'s fighter as `query` carries it**, faults and all, on `start` where it says nothing. A preset it names is its own,
   * offered to its body or not: one the body cannot play is refused where it is built, never replaced.
   */
  function readFighter(query: URLSearchParams, scope: string, start: FighterStart): LinkedFighter {
    const character = linkedCharacter(query, scope, start.character);
    const { model } = characterNamed(character);
    const loadout = linkedLoadout(query, scope, start);
    const attributes = readAttributes(query, scope);
    const skills = readSkills(query, scope);
    const foot = query.get(`${scope}.front`);
    const front = isSide(foot) ? foot : undefined;
    const bodyWith = (over: AttributeOverrides) =>
      fighterBody({ character, attributes: over, skills: null, loadout, ...front ? { front } : {} });
    const text = query.get(`${scope}.mind`);
    const own = readMind(text, {});
    const named = query.get(`${scope}.control`);
    const control = own && isPackage(own) ? PACKAGE : named !== null && Object.hasOwn(MINDS, named) ? named
      : defaultControl(model, loadout, character, isRefused(bodyWith(attributes)) ? undefined : attributes);
    const admitted = bodyWith(controlCharacter(control, attributes));
    const body = isRefused(admitted) ? bodyWith(controlCharacter(control)) : admitted;
    const read = parseMind(text, isRefused(body) ? modelHolding(model, EMPTY_LOADOUT) : body.spec, FIGHT_ENTRY);
    return {
      character, attributes, skills, loadout, front, control, appearance: linkedAppearance(query, scope, model),
      mind: read?.config ?? MINDS[control]!.config,
      faults: isRefused(body) ? [body.refused] : read?.faults ?? [],
      unread: text !== null && read === null ? `The link's ${scope} mind is no mind this build has; its preset is shown.` : null,
    };
  }

  /**
   * **Writes a fighter's `choices` as `scope`'s keys**, dropping each that says nothing its character does not. A null Mind is
   * its preset's as it is, written by name alone, so a preset this build has no more may be named.
   */
  function writeFighter(
    query: URLSearchParams, scope: string, choices: Omit<FighterChoices, "mind"> & { readonly mind: MindConfig | null },
  ): void {
    const { character, attributes, skills, loadout, front, control, mind, appearance } = choices;
    query.set(`${scope}.character`, character);
    writeAttributes(query, scope, attributes);
    writeSkills(query, scope, skills);
    query.set(`${scope}.loadout`, loadoutKey(loadout));
    if (front === undefined) query.delete(`${scope}.front`);
    else query.set(`${scope}.front`, front);
    // A Mind that is an AI from a file says so itself.
    const preset = control === null || mind && isPackage(mind) ? null : control;
    if (preset === null) query.delete(`${scope}.control`);
    else query.set(`${scope}.control`, preset);
    const text = mind && writeMind(mind);
    if (text === null || preset !== null && text === writeMind(MINDS[preset]!.config)) query.delete(`${scope}.mind`);
    else query.set(`${scope}.mind`, text);
    writeAppearance(query, scope, characterNamed(character).model, appearance);
  }

  /** What a page calls the Mind of `choices`: its preset's name, custom where it differs from the preset, or an AI's by its file. */
  function controllerLabel({ control, mind }: LinkedFighter): string {
    if (isPackage(mind)) return packageOf(mind.file)?.about.name ?? `AI ${mind.file}`;
    return JSON.stringify(mind) === JSON.stringify(MINDS[control]!.config) ? CONTROLS[control]! : `Custom (from ${CONTROLS[control]})`;
  }

  return { CONTROLS, controlCharacter, controlsFor, defaultControl, chosenFighter, readFighter, writeFighter, controllerLabel };
}

/** `query` as an address, its lists readable. */
export const fighterSearch = (query: URLSearchParams): string => `?${query.toString().replace(/%2C/g, ",")}`;
