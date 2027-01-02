import { humanoidSpecChecked, type HumanoidAnatomy } from "./human/spec.ts";
import { PHYSIQUE_ATTRIBUTES, type Physique } from "./human/physique.ts";
import { BOUT_HASTE } from "./human/attributes.ts";
import { withVariations, type BodySpec, type SkillChoices } from "./spec/body.ts";
import characters from "../../../assets/characters/characters.json" with { type: "json" };
import { quadrupedSpec, type QuadrupedData } from "./quadruped/spec.ts";
import { deepFreeze } from "../state.ts";
import { isRefused, type Refused } from "../refusal.ts";
import { canHold } from "./human/grip.ts";
import { isSide, type Side } from "./bilateral.ts";
import { loadoutFaults, readLoadout, withLoadout, withLoadoutChecked, type Loadout } from "./items/carried.ts";
import { attributesError, type AttributeOverrides, type BodyNumbers, type CharacterAttributes } from "./character-attributes.ts";
import { sourced } from "../quantity.ts";
import { quantityAdmission } from "./spec/admission.ts";
import { bodyIntersections } from "./spec/clearance.ts";
import { quadrupedPhysique } from "./quadruped/physique.ts";
import { dataInCode } from "../../core/data/asset.ts";

const reptileBody = dataInCode(new URL("../../../assets/reptile/body.bin", import.meta.url)) as QuadrupedData;
const ratBody = dataInCode(new URL("../../../assets/rat/body.bin", import.meta.url)) as QuadrupedData;

/**
 * **Every body**, by its entry in `assets/characters/characters.json` (`bodies`), in the file's order. An entry is the whole of a
 * body on an anatomy the core has (`ANATOMIES`), each layer reading its own part of it: its anatomy, hit points, steadiness and
 * own character here; what it holds (`src/game/model-loadouts.ts`); what the Crypt asks of it (`src/game/dungeon/actors.ts`);
 * how it looks (`src/game/appearance/models.ts`); and the Mind it plays (`src/app/catalog.ts`).
 */
export type BodyModel = keyof typeof characters.bodies;
export const BODY_MODELS: readonly BodyModel[] = Object.freeze(Object.keys(characters.bodies) as BodyModel[]);
/** Whether `model` is a body model (`BODY_MODELS`): a body's spec may name a model that is none of them. */
export const isBodyModel = (model: string): model is BodyModel => (BODY_MODELS as readonly string[]).includes(model);

/**
 * A model with explicit attribute overrides, omitted fields inheriting its character's own; the
 * character it is (`CHARACTERS`), its model's own where it names none; and the skills it has
 * chosen (`SkillChoices`) and the foot it keeps ahead (`BodySpec.front`), its character's where it names none.
 */
export interface CharacterConfig {
  readonly model: BodyModel;
  readonly character?: string;
  readonly attributes?: AttributeOverrides;
  readonly skills?: SkillChoices;
  readonly front?: Side;
}

/** **A resolved character**: its recipe and its sourced anatomy. */
export interface ResolvedCharacter {
  readonly config: {
    readonly model: BodyModel;
    readonly character: string;
    readonly attributes: CharacterAttributes;
    readonly skills: SkillChoices;
  };
  readonly spec: BodySpec;
}

/** **An anatomy** (`ANATOMIES`): the body it makes with an entry's numbers, and that body under a physique and haste. */
interface Anatomy {
  readonly humanoid: boolean;
  spec(body: BodyNumbers): BodySpec;
  physique(body: BodyNumbers, original: BodySpec, physique: Physique, haste: number): BodySpec | Refused;
}

const humanoid = (anatomy: HumanoidAnatomy): Anatomy => deepFreeze({
  humanoid: true,
  spec(body: BodyNumbers) {
    const spec = humanoidSpecChecked(anatomy, body);
    if (isRefused(spec)) throw new Error(spec.refused);
    return spec;
  },
  physique: (body: BodyNumbers, _original: BodySpec, physique: Physique, haste: number) =>
    humanoidSpecChecked(anatomy, body, physique, haste),
});
/** A quadruped's anatomy over its body file: the reptile's sprawl, or the rat's legs under its trunk. */
const quadruped = (data: Parameters<typeof quadrupedSpec>[0], source: Parameters<typeof quadrupedSpec>[2]): Anatomy => deepFreeze({
  humanoid: false,
  spec: (body: BodyNumbers) => quadrupedSpec(data, body, source),
  physique: (_body: BodyNumbers, original: BodySpec, physique: Physique, haste: number) => quadrupedPhysique(original, physique, haste) });

/** **Every anatomy a body can be built on**, by the name its entry gives: the one list a new one is added to in the core. */
const ANATOMIES: Readonly<Record<string, Anatomy>> = Object.freeze({
  man: humanoid("man"),
  woman: humanoid("woman"),
  skeleton: humanoid("skeleton"),
  reptile: quadruped(reptileBody, "reptile-anatomy"),
  rat: quadruped(ratBody, "rat-anatomy"),
});

/** **A character** (`CHARACTERS`): the body it is built on, its label, and the skills it holds unless it is given others. */
export interface Character {
  readonly model: BodyModel;
  readonly label: string;
  readonly portrait?: string;
  readonly skills: SkillChoices;
  /** Its attributes over its body's; absent, its body's. */
  readonly attributes?: AttributeOverrides;
  /** What it holds, as `loadoutKey` writes it, and the Mind it plays, each where it is not its body's. */
  readonly items?: string;
  readonly mind?: string;
  /** The foot it keeps ahead; absent, by what it holds (`frontOf`). */
  readonly front?: Side;
}

/** What the core reads of a body's entry (`BODY_MODELS`): its anatomy, its numbers, its own character and what it holds. */
interface BodyEntry extends Omit<BodyNumbers, "model"> {
  readonly anatomy: string;
  readonly character: string;
  readonly items: string;
}

/**
 * **The bodies and the characters** (`assets/characters/characters.json`): as many characters
 * on a body as it likes, one of them the body's own.
 */
interface CharacterRegistry {
  readonly bodies: Readonly<Record<BodyModel, BodyEntry>>;
  readonly characters: Readonly<Record<string, Character>>;
}

/** The file as it is read, before `checkRegistry` admits it. */
interface RegistryFile {
  readonly bodies: Readonly<Record<string, BodyEntry>>;
  readonly characters: Readonly<Record<string, Omit<Character, "model" | "skills"> & { readonly model: string; readonly skills: unknown }>>;
}

/** What a body's entry says, all but the last three of it always, and what a character's may, each word read by the layer it is
 * for: a misspelt one would be read by nobody. */
const BODY_WORDS = ["anatomy", "hp", "steadiness", "character", "items", "mind", "art", "tint", "minds", "wears", "crypt"];
const BODY_MAY = 3;
const CHARACTER_WORDS = ["model", "label", "portrait", "skills", "attributes", "items", "mind", "front", "art", "wears", "foe"];

/** The first word of `entry` that is none of `words`, or null. */
function strayWord(entry: object, words: readonly string[]): string | null {
  const stray = Object.keys(entry).find((word) => !words.includes(word));
  return stray === undefined ? null : `nothing reads ${stray}`;
}

/** Why `items` name no item for each hand, or null. */
const itemsError = (items: unknown): string | null =>
  typeof items === "string" && readLoadout(items) ? null : `${String(items)} names no item for each hand`;

/** Why `front` is no foot to keep ahead, or null. */
const frontError = (front: unknown): string | null => isSide(front) ? null : `front: left or right, not ${String(front)}`;

/** Why `registry` has no such body, or null: an anatomy the core has, numbers a character can have, items there are, a character on it. */
function bodyError(registry: RegistryFile, model: string): string | null {
  const entry = registry.bodies[model]!;
  const { anatomy, hp, steadiness, character, items } = entry;
  const missing = BODY_WORDS.slice(0, -BODY_MAY).find((word) => !Object.hasOwn(entry, word));
  const worded = missing === undefined ? strayWord(entry, BODY_WORDS) : `no ${missing}`;
  if (worded) return `body ${model}: ${worded}`;
  if (!Object.hasOwn(ANATOMIES, anatomy)) return `body ${model}: no anatomy called ${String(anatomy)}`;
  const numbers = attributesError({ hp, steadiness });
  if (numbers) return `body ${model}: ${numbers}`;
  const held = itemsError(items);
  if (held) return `body ${model}: ${held}`;
  return Object.hasOwn(registry.characters, character) && registry.characters[character]!.model === model ? null
    : `body ${model}'s character ${String(character)} is no character on it`;
}

/**
 * Why `registry` is no registry of bodies and characters, or null: each body one (`bodyError`), and each character on a known
 * body, holding skills (`skillsError`).
 */
function registryError(registry: RegistryFile): string | null {
  for (const model of Object.keys(registry.bodies)) {
    const fault = bodyError(registry, model);
    if (fault) return fault;
  }
  for (const [name, character] of Object.entries(registry.characters)) {
    if (!/^[a-z][a-z-]*$/.test(name)) return `character ${name}: a name of lower-case words`;
    if (!Object.hasOwn(registry.bodies, character.model)) return `character ${name}: unknown model ${String(character.model)}`;
    if (typeof character.label !== "string" || !character.label) return `character ${name}: no label`;
    if (character.portrait !== undefined && (typeof character.portrait !== "string" || !character.portrait)) {
      return `character ${name}: invalid portrait`;
    }
    const { attributes, items, front } = character;
    const fault = strayWord(character, CHARACTER_WORDS) ?? skillsError(character.skills)
      ?? (attributes === undefined ? null : attributesError(attributes)) ?? (items === undefined ? null : itemsError(items))
      ?? (front === undefined ? null : frontError(front));
    if (fault) return `character ${name}: ${fault}`;
  }
  return null;
}

/** `registry` admitted as a registry of characters; a fault (`registryError`) throws. */
function checkRegistry(registry: RegistryFile): asserts registry is RegistryFile & CharacterRegistry {
  const fault = registryError(registry);
  if (fault) throw new Error(`assets/characters/characters.json: ${fault}`);
}

const FILE: RegistryFile = deepFreeze(characters);
checkRegistry(FILE);
const REGISTRY: CharacterRegistry = FILE;

/** The entry of a trusted model from `BODY_MODELS`. */
function bodyOf(model: BodyModel): BodyEntry {
  const body = Object.hasOwn(REGISTRY.bodies, model) ? REGISTRY.bodies[model] : undefined;
  if (!body) throw new Error(`unknown model ${String(model)}`);
  return body;
}
const anatomyOf = (model: BodyModel): Anatomy => ANATOMIES[bodyOf(model).anatomy]!;
const numbersOf = (model: BodyModel): BodyNumbers => ({ model, hp: bodyOf(model).hp, steadiness: bodyOf(model).steadiness });

/** The bodies on the human plan. */
export const HUMANOID_MODELS: readonly BodyModel[] = Object.freeze(BODY_MODELS.filter((model) => anatomyOf(model).humanoid));

/** **Every character's name** (`CHARACTERS`), in its registry's order. */
export const CHARACTERS: readonly string[] = Object.freeze(Object.keys(REGISTRY.characters));

/** The character `name` (`CHARACTERS`); an unknown name throws. */
export function characterNamed(name: string): Character {
  const character = Object.hasOwn(REGISTRY.characters, name) ? REGISTRY.characters[name] : undefined;
  if (!character) throw new Error(`unknown character ${name}`);
  return character;
}

/** `model`'s own character's name: the one a model alone stands for. */
export const modelCharacter = (model: BodyModel): string => bodyOf(model).character;

/** In a character override, `skill/-` replaces all of that skill's variations with none. */
export const NO_VARIATION = "-";

/**
 * **`model`'s own character's skills holding `variations`** in place of its variations of those
 * skills (`withVariations`); undefined where none are named, so its character's own. An omission
 * must survive merging overrides until they replace the character's defaults here.
 */
export function characterSkills(model: BodyModel, variations: SkillChoices | undefined): SkillChoices | undefined {
  if (!variations?.length) return undefined;
  const skills = withVariations(characterNamed(modelCharacter(model)).skills, variations);
  return Object.freeze(skills.filter(name => !name.endsWith(`/${NO_VARIATION}`)));
}

/** The character `text` names: a character's name, or a model's for its own character (`modelCharacter`); undefined for anything else. */
export function readCharacter(text: string | undefined): string | undefined {
  if (text === undefined) return undefined;
  if (Object.hasOwn(REGISTRY.characters, text)) return text;
  return isBodyModel(text) ? modelCharacter(text) : undefined;
}

/** **`model`'s label**: its own character's. */
export const modelLabel = (model: BodyModel): string => characterNamed(modelCharacter(model)).label;

/** Why `skills` are no character's choice, or null: a list of `skill/variation`, both words, none twice. */
function skillsError(skills: unknown): string | null {
  if (!Array.isArray(skills)) return "skills: a list of skill/variation";
  const seen = new Set<string>();
  for (const name of skills) {
    if (typeof name !== "string" || !/^[a-z][a-z-]*\/[a-z][a-z-]*$/.test(name)) return `skills: ${String(name)} is not skill/variation`;
    if (seen.has(name)) return `skills: ${name} twice`;
    seen.add(name);
  }
  return null;
}

/** `model`'s anatomy as it is built, before any character's attributes. */
function anatomyDefaults(model: BodyModel): CharacterAttributes {
  const spec = plainSpec(model);
  return Object.freeze({ size: 1, weight: 1, strength: 1, speed: 1, hp: spec.wounds.hp.value,
    steadiness: spec.attributes.steadiness.value, haste: spec.attributes.haste.value, reaction: spec.attributes.reaction.value });
}

/** The attributes of the character `name` where nothing overrides them: its own, over its body's. */
export function characterDefaults(name: string): CharacterAttributes {
  const { model, attributes } = characterNamed(name);
  return Object.freeze({ ...anatomyDefaults(model), ...attributes });
}

/** Geometry validation depends only on geometric modifiers; each model retains its most recent valid configurations. */
const checkedGeometry = new Map<BodyModel, Set<string>>();

/** Safe authored rule graphs retain exactly the modifier branches a supplied recipe uses. */
const arithmeticTemplates = new Map<BodyModel, Map<string, BodySpec>>();

function scalingRefusal(model: BodyModel, physique: Physique, haste: number, defaultHaste: number): Refused | null {
  const keys = Object.keys(physique);
  const key = keys.join(",") + (haste === defaultHaste ? "" : ",haste");
  let templates = arithmeticTemplates.get(model);
  if (!templates) arithmeticTemplates.set(model, templates = new Map());
  let template = templates.get(key);
  if (!template) {
    // An adjacent representable factor keeps a modifier active without changing the body's geometry materially.
    const active = 1 + Number.EPSILON;
    const neutral = Object.fromEntries(keys.map((name) => [name, active]));
    const made = anatomyOf(model).physique(numbersOf(model), plainSpec(model), neutral,
      haste === defaultHaste ? defaultHaste : Number.EPSILON);
    if (isRefused(made)) throw new Error(`a model's neutral scaling rules do not build: ${made.refused}`);
    templates.set(key, template = deepFreeze(made));
  }
  return quantityAdmission(template, (quantity) => {
    const from = quantity.provenance;
    if (from.kind !== "source") return undefined;
    if (from.source === "physique") return Object.hasOwn(physique, from.where) ? physique[from.where as keyof Physique] : undefined;
    return from.source === "haste" && from.where === BOUT_HASTE ? haste : undefined;
  }, (quantity, value) => {
    // These positive physical capacities cannot disappear when every supplied factor is positive.
    if (!["kg", "kg m2", "m3", "N m", "rad/s"].includes(quantity.unit)) return null;
    const before = quantity.value;
    const vanished = typeof before === "number" && typeof value === "number"
      ? before > 0 && value === 0
      : Array.isArray(before) && Array.isArray(value) && before.some((number, k) => number > 0 && value[k] === 0);
    if (!vanished) return null;
    const what = quantity.provenance.kind === "derived" ? quantity.provenance.rule : quantity.provenance.where;
    return `${what} underflows a positive physical quantity`;
  });
}

/** Resolve supplied character settings, returning unsupported attributes or geometry before construction. */
export function resolveCharacterChecked(character: CharacterConfig): ResolvedCharacter | Refused {
  const { model } = character;
  const overrides = character.attributes ?? {};
  if (!isBodyModel(model)) return { refused: `unknown model ${String(model)}` };
  const name = character.character ?? modelCharacter(model);
  if (!Object.hasOwn(REGISTRY.characters, name)) return { refused: `unknown character ${String(name)}` };
  if (REGISTRY.characters[name]!.model !== model) return { refused: `character ${name} is no ${model}` };
  const invalid = attributesError(overrides) ?? (character.skills === undefined ? null : skillsError(character.skills))
    ?? (character.front === undefined ? null : frontError(character.front));
  if (invalid) return { refused: invalid };
  const front = character.front ?? REGISTRY.characters[name]!.front;
  const skills = character.skills === undefined ? REGISTRY.characters[name]!.skills : deepFreeze([...character.skills]);
  const defaults = anatomyDefaults(model);
  const attributes = Object.freeze({ ...characterDefaults(name),
    ...Object.fromEntries(Object.entries(overrides).filter(([, value]) => value !== undefined)) }) as CharacterAttributes;
  const physique = Object.fromEntries(PHYSIQUE_ATTRIBUTES.filter(key => attributes[key] !== 1).map(key => [key, attributes[key]]));
  const changed = Object.keys(physique).length > 0 || attributes.haste !== defaults.haste;
  if (changed) {
    const invalid = scalingRefusal(model, physique, attributes.haste, defaults.haste);
    if (invalid) return invalid;
  }
  let spec = !changed ? plainSpec(model) : anatomyOf(model).physique(numbersOf(model), plainSpec(model), physique, attributes.haste);
  if (isRefused(spec)) return spec;
  if (attributes.hp !== defaults.hp) {
    const hp = sourced(attributes.hp, "HP", "hp-pool", "a character's configured hit points");
    spec = { ...spec, wounds: { ...spec.wounds, hp } };
  }
  if (attributes.steadiness !== defaults.steadiness) {
    const steadiness = sourced(attributes.steadiness, "%", "steadiness", "a character's configured steadiness");
    spec = { ...spec, attributes: { ...spec.attributes, steadiness } };
  }
  if (attributes.reaction !== defaults.reaction) {
    const reaction = sourced(attributes.reaction, "s", "reaction-time", "a character's configured reaction time");
    spec = { ...spec, attributes: { ...spec.attributes, reaction } };
  }
  if (attributes.size !== 1 || attributes.weight !== 1) {
    let checked = checkedGeometry.get(model);
    if (!checked) checkedGeometry.set(model, checked = new Set());
    const key = `${attributes.size},${attributes.weight}`;
    if (!checked.has(key)) {
      const faults = bodyIntersections(spec);
      if (faults.length) return { refused: `Invalid ${model} geometry: ${faults.join("; ")}` };
      checked.add(key);
      if (checked.size > 64) checked.delete(checked.values().next().value!);
    }
  }
  if (spec.skills !== skills) spec = { ...spec, skills };
  if (front !== undefined) spec = { ...spec, front };
  return Object.freeze({ config: Object.freeze({ model, character: name, attributes, skills }), spec: deepFreeze(spec) });
}

/** Resolve a trusted recipe whose model, attributes and geometry already satisfy the body contract. */
export function resolveCharacter(character: CharacterConfig): ResolvedCharacter {
  const resolved = resolveCharacterChecked(character);
  if (isRefused(resolved)) throw new Error(resolved.refused);
  return resolved;
}

/**
 * Positional construction adapter for trusted scripts and experiments; external settings use `resolveCharacterChecked`.
 */
export function modelSpec(model: BodyModel, physique?: Physique, attributes: { readonly haste?: number } = {}): BodySpec {
  return resolveCharacter({ model, attributes: { ...physique, ...attributes } }).spec;
}

const plain = new Map<BodyModel, BodySpec>();
/**
 * `model`'s anatomy as it was authored, whatever attributes its own character has, read once: what a body's attributes are
 * applied to, and what a skin fitted to that anatomy is stretched from (`skinReference`).
 */
export function plainSpec(model: BodyModel): BodySpec {
  let spec = plain.get(model);
  if (!spec) {
    spec = deepFreeze({ ...anatomyOf(model).spec(numbersOf(model)), skills: characterNamed(modelCharacter(model)).skills });
    plain.set(model, spec);
  }
  return spec;
}

/** Each model's own character's spec, read once, for what its body can do. */
const specs = new Map<BodyModel, BodySpec>();
function specOf(model: BodyModel): BodySpec {
  let spec = specs.get(model);
  if (!spec) specs.set(model, spec = resolveCharacter({ model }).spec);
  return spec;
}

/** Whether `model`'s right hand can close on a haft (`canHold`). */
export const modelHolds = (model: BodyModel): boolean => canHold(specOf(model), "right");

/** Each model's spec with each per-hand loadout, read once. */
const holding = new Map<string, BodySpec>();
/**
 * `model`'s spec carrying `loadout` (`withLoadout`), read once: the body a mind must fit, its
 * character taking `attributes` and holding `skills` in place of its own where given.
 * A model that cannot hold an assigned item is refused.
 */
export function modelHolding(model: BodyModel, loadout: Loadout, attributes?: AttributeOverrides, skills?: SkillChoices): BodySpec {
  const faults = loadoutFaults(loadout);
  if (faults.length) throw new Error(faults.join("; "));
  if (attributes && Object.keys(attributes).length || skills) {
    const own = resolveCharacter({ model, attributes: attributes ?? {}, ...(skills ? { skills } : {}) }).spec;
    return withLoadout(own, loadout);
  }
  if (loadout.left === "empty" && loadout.right === "empty") return specOf(model);
  const key = `${model}/${loadout.left},${loadout.right}`;
  let spec = holding.get(key);
  if (!spec) holding.set(key, spec = withLoadout(specOf(model), loadout));
  return spec;
}

/** Resolve external character settings (`attributes`, `skills` in place of its own) and equipment before any world or body is made. */
export function modelHoldingChecked(
  model: BodyModel,
  loadout: Loadout,
  attributes?: AttributeOverrides,
  skills?: SkillChoices,
): BodySpec | Refused {
  const character = resolveCharacterChecked({
    model,
    ...(attributes === undefined ? {} : { attributes }),
    ...(skills === undefined ? {} : { skills }),
  });
  return isRefused(character) ? character : withLoadoutChecked(character.spec, loadout);
}
