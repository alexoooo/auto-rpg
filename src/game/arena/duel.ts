import type { Hook } from "../../core/bodies/step-host.ts";
import { constructionScope } from "../../core/construction.ts";
import { scripted, type Scripted } from "./scripted.ts";
import type { ScriptConfig, ScriptStatus } from "./order-script.ts";
import { solidSenses, type SolidSense } from "../../core/bodies/object-senses.ts";
import type { AssistCeiling } from "../../core/bodies/assist.ts";
import { characterNamed, modelCharacter, type BodyModel } from "../../core/bodies/models.ts";
import { isRefused } from "../../core/refusal.ts";
import { admitFighter, fighterBody, fighterModel, type Fighter, type FighterBody, type MadeBody } from "../fighter.ts";
import { characterLoadout } from "../model-loadouts.ts";
import { FIGHT_ENTRY, type EntryRule } from "../../minds/catalog/catalog.ts";
import type { Part } from "../../parts/parts.ts";
import type { GameContext } from "../context.ts";
import type { AttributeOverrides } from "../../core/bodies/character-attributes.ts";
import { EMPTY_LOADOUT, withLoadout, type Loadout } from "../../core/bodies/items/carried.ts";
import { combatantRecordingIdentity } from "../combatant.ts";
import type { SheetLog } from "../../minds/seat/sheets.ts";
import type { BodyMemory } from "../../minds/seat/physical-body.ts";
import type { MindConfig } from "../../minds/catalog/config.ts";
import { isOrders, sameOrders, type Orders } from "../../minds/orders.ts";
import { createSenses, type SensesHub } from "../../core/world/senses.ts";
import { watchBlows, type BlowWatch, type LandedBlow } from "../../combat/blows.ts";
import { seedOf } from "../../core/math/random.ts";
import { phaseOf } from "../../minds/seat/host.ts";
import { rulebook, type Rulebook, type RulebookOverride } from "../../combat/rulebook.ts";
import type { BodySpec, SegmentSpec, SkillChoices } from "../../core/bodies/spec/body.ts";
import { derive, type Vec3 } from "../../core/quantity.ts";
import type { BuiltBody } from "../../core/bodies/build/build-body.ts";
import { saveState, stateShape, type Saved } from "../../core/state.ts";
import { loadWorld, type World } from "../../core/world/world.ts";
import { sensedBounds } from "../../skills/locomotion/shared/navigation/sensed-bounds.ts";
import { arenaSolids } from "./solids.ts";
import { levelDefinition, levelSpawn, spawnClearanceFaults, type ArenaLevel } from "./levels.ts";
import type { EndRuleConfig } from "./end-rule.ts";
import { CAP_SECONDS, Fight, type FightMember, type FightState, type Verdict } from "./fight.ts";
import { shoveFaults, shoveOnCue, type Shove } from "./shove.ts";
import { recordingIdentity, requireRecordingIdentity, type RecordingIdentity } from "../../core/world/recording.ts";
import { type ArenaSeat as Side, otherSeat as otherSide, ARENA_SEATS as SIDES, bySeat } from "./seat.ts";

/**
 * **A bout in the arena**: two fighters (`duelFighters`), each body carrying what the recipe names
 * (`DuelRecipe.loadouts`) under a mind made from its config (`createMind`), wounded by the core's blows under the arena's
 * rulebook, and judged.
 *
 * - **They stand** the recipe's gap apart (the level's default unless it says) across the arena's
 *   centre, each facing the other (`levelSpawn`).
 * - **Each side, left to itself**, does as its mind decides: a planner picks its foe from the
 *   bodies it senses (`targets.ts`) and closes on it, strikes or holds off as its parts choose.
 *   What each sees of the other is the bout's senses'
 *   (`createSenses`): each sees the other as late as its own reaction time, its character's
 *   (`AttributeSpec.reaction`).
 * - **A side given orders** (`Duel.order`) does what it is ordered and nothing else, until it is
 *   handed back to itself or is out of the fight. Every order is kept with the step it was given
 *   before (`Duel.tape`), so the recipe and the tape are the whole of what made a bout, and
 *   `Duel.play` gives a tape again as the bout steps.
 * - **A side is out** by the recipe's end rules, the game's unless it names its own (`GAME_ENDS`:
 *   its pool ended, or its life drained, `DRAIN_END`); a side down stays in the fight while its
 *   mind tries to rise. The other side wins; both out on one step is a draw. Its fight judges it
 *   (`Fight`), as a team bout's does.
 * - **Its life** (`Duel.life`) is its bar less what the end rules have drained: what the page's
 *   bar, the senses and the verdict read.
 * - **At the cap** (`CAP_SECONDS`) the fuller life wins, and equal lives draw; under the game's
 *   rules the drain has ended the bout by then.
 * - **Each side's assist** (`Assist`) has the ceiling its steadiness is: its character's per cent of
 *   its weight (`AttributeSpec.steadiness`), or the recipe's, at what the rulebook's per cent is, or the recipe's.
 *   It is withdrawn at the verdict.
 *
 * The world is the caller's, with the arena's solids already in it (`addArenaSolids`); the bout adds
 * its bodies and hooks, and takes them away again on `dispose`, so a replay is a new bout in the same world.
 *
 * Everything of a bout that a step changes is the physics' and one state (`Duel.state`,
 * `src/core/state.ts`): `Duel.save` gives both, and `Duel.load` puts a bout of the same recipe
 * there, in this world or another, to go on as the saved bout went on.
 */

export { SIDES };

/** A side of a duel: its fight's member, and whether it stands. */
interface Duelist extends FightMember {
  /** Its pool not ended and its body not down. */
  readonly standing: boolean;
}

/**
 * **What a bout is, as plain data**: enough to build the same bout again in another world, on
 * another thread. Nothing here is a function or a live object.
 */
export interface DuelRecipe {
  readonly left: BodyModel;
  readonly right: BodyModel;
  /** Each character's attributes; a stored recipe carries their resolved values. */
  readonly attributes?: Readonly<Record<Side, AttributeOverrides>>;
  /** Each side's character (`CHARACTERS`) where it is not its model's own (`modelCharacter`). */
  readonly characters?: Readonly<Partial<Record<Side, string>>>;
  /** Each character's skills, each by the variation it runs (`SkillChoices`), in place of its character's. */
  readonly skills?: Readonly<Partial<Record<Side, SkillChoices>>>;
  /** Physical stage and its spawn policy; the open stage unless given. */
  readonly level?: ArenaLevel;
  /** How far apart the two stand, m; the level's default unless given. */
  readonly gap?: number;
  /** `CAP_SECONDS` unless given. */
  readonly capSeconds?: number;
  /** The bout's seed, a 32-bit word, each side's mind drawing from its own (`seedOf` with the side); 0 unless given (`boutSeedOf`). */
  readonly seed?: number;
  /**
   * Each side's steadiness, per cent of its weight, in place of its character's (`AttributeSpec.steadiness`): an experiment's, or a link's.
   */
  readonly steadiness?: { readonly left: number; readonly right: number };
  /** Each side's haste, per cent over a person's, in place of its character's (`AttributeSpec.haste`): an experiment's, or a link's. */
  readonly haste?: Readonly<Partial<Record<Side, number>>>;
  /** What a per cent of steadiness is, in place of the rulebook's (`Rulebook.steadiness`): a sweep's. */
  readonly steadinessPercent?: AssistCeiling;
  /** Each side's mind, in place of its model's (`defaultMind`): an experiment's, or a table's row. */
  readonly minds?: Readonly<Record<Side, MindConfig>>;
  /** Seconds continuously down before a fall ends the bout; null continues until injury or the cap. Zero is the reference fall rule. */
  readonly recoverySeconds?: number | null;
  /** What each hand of each fighter holds (`duelBody`). */
  readonly loadouts?: Readonly<Record<Side, Loadout>>;
  /** The foot each side keeps ahead, for those that chose one (`Fighter.front`). */
  readonly fronts?: Readonly<Partial<Record<Side, Side>>>;
  /** The arena's rules with these in their place (`rulebook`'s override): an experiment's. */
  readonly rules?: RulebookOverride;
  /** For each segment named, what its surface's stiffness is times, on both sides: a sensitivity sweep's. */
  readonly surfaces?: Readonly<Record<string, number>>;
  /** What a mind must do beyond fitting its body to enter (`EntryRule`): a fight's (`FIGHT_ENTRY`) unless given. */
  readonly entry?: readonly EntryRule[];
  /** What puts a side out, in order (`EndRuleConfig`, `END_RULES`): the game's (`GAME_ENDS`: damage, then the drain) unless given. */
  readonly ends?: readonly EndRuleConfig[];
  /**
   * Where a side stands at the start, on the floor (x, z, m), and which way it faces (rad, zero
   * facing +z), in place of its level's spawn (`levelSpawn`): a scenario's arrangement.
   */
  readonly start?: Readonly<Partial<Record<Side, { readonly at?: readonly [number, number]; readonly heading?: number }>>>;
  /**
   * The script that gives a side its orders (`OrderScript`): a drill's. A side named none is left to its mind.
   */
  readonly scripts?: Readonly<Partial<Record<Side, ScriptConfig>>>;
  /** A shove given a side's body once (`Shove`): a drill's. */
  readonly shove?: Shove;
}

/** The seed of a bout of `recipe`: the recipe's, or 0. */
export const boutSeedOf = (recipe: Pick<DuelRecipe, "seed">): number => recipe.seed ?? 0;

/**
 * What a mind must do to enter a bout of `recipe` (`DuelRecipe.entry`): the recipe's rule, or a
 * fight's; a page with no recipe yet plays a fight.
 */
export const entryRules = (recipe?: Pick<DuelRecipe, "entry">): readonly EntryRule[] => recipe?.entry ?? FIGHT_ENTRY;

/** The character `side` of a bout of `recipe` is: the one it names, else its model's own. One on another body throws. */
function characterIn(recipe: DuelRecipe, side: Side): string {
  const model = recipe[side];
  const character = recipe.characters?.[side] ?? modelCharacter(model);
  if (characterNamed(character).model !== model) throw new Error(`the ${side} side's character ${character} is no ${model}`);
  return character;
}

/**
 * `side`'s body in a bout of `recipe`: the recipe's steadiness, haste and attributes over its character's own, its skills where
 * the recipe names them, the foot it keeps ahead where the recipe names one, and what the recipe says it carries; else, where the
 * recipe names no mind for it either, its character's own items (`characterLoadout`), which its character's mind fights with;
 * else empty hands.
 */
export const duelBody = (recipe: DuelRecipe, side: Side): FighterBody => ({
  character: characterIn(recipe, side),
  attributes: {
    ...(recipe.steadiness?.[side] !== undefined ? { steadiness: recipe.steadiness[side] } : {}),
    ...(recipe.haste?.[side] !== undefined ? { haste: recipe.haste[side] } : {}),
    ...recipe.attributes?.[side],
  },
  skills: recipe.skills?.[side] ?? null,
  loadout: recipe.loadouts?.[side] ?? (recipe.minds?.[side] ? EMPTY_LOADOUT : characterLoadout(characterIn(recipe, side))),
  ...(recipe.fronts?.[side] ? { front: recipe.fronts[side] } : {}),
});

/** **The two fighters of a bout of `recipe`**: each side's body (`duelBody`) under the recipe's mind, else its own (`defaultMind`). */
export function duelFighters(recipe: DuelRecipe, defaultMind: GameContext["defaultMind"]): Readonly<Record<Side, Fighter>> {
  return bySeat((side) => {
    const body = duelBody(recipe, side);
    return { ...body, mind: recipe.minds?.[side] ?? defaultMind(recipe[side], body.loadout, body.character) };
  });
}

/** What a bout is of besides its two fighters, as a page or a link sets it. */
type DuelConditions = Pick<DuelRecipe, "level" | "gap" | "capSeconds" | "seed" | "rules">;

/**
 * **The recipe of a bout of `fighters`** under `conditions` (`duelFighters` reads them back). It says of a character and its
 * skills only what is not its body's and its character's own, as every recipe the hub has played does.
 */
export function duelOf(fighters: Readonly<Record<Side, Fighter>>, { level, gap, capSeconds, seed, rules }: DuelConditions): DuelRecipe {
  const models = bySeat((side) => fighterModel(fighters[side]));
  const of = <T>(read: (side: Side) => T | null): Partial<Record<Side, T>> | null => {
    const made = Object.fromEntries(SIDES.flatMap((side) => {
      const one = read(side);
      return one === null ? [] : [[side, one]];
    })) as Partial<Record<Side, T>>;
    return Object.keys(made).length ? made : null;
  };
  const characters = of((side) => fighters[side].character === modelCharacter(models[side]) ? null : fighters[side].character);
  const skills = of((side) => fighters[side].skills);
  const fronts = of((side) => fighters[side].front ?? null);
  return {
    ...models, ...characters ? { characters } : {}, ...level === undefined ? {} : { level }, minds: bySeat((side) => fighters[side].mind),
    attributes: bySeat((side) => fighters[side].attributes), ...gap === undefined ? {} : { gap },
    ...capSeconds === undefined ? {} : { capSeconds }, loadouts: bySeat((side) => fighters[side].loadout),
    ...seed === undefined ? {} : { seed }, ...rules === undefined ? {} : { rules },
    ...skills ? { skills } : {}, ...fronts ? { fronts } : {},
  };
}

/**
 * `spec` with each segment `factors` names as stiff as its own surface times its factor, and each
 * place on it as stiff as that place's times the same.
 */
function stiffened(spec: BodySpec, factors: Readonly<Record<string, number>>): BodySpec {
  for (const name of Object.keys(factors)) {
    if (!spec.segments.some((segment) => segment.name === name)) throw new Error(`${spec.model} has no segment ${name} to stiffen`);
  }
  return {
    ...spec,
    segments: spec.segments.map((segment) => {
      const factor = factors[segment.name];
      if (factor === undefined) return segment;
      const times = derive("1", "the recipe's factor on this surface", [], () => factor);
      const scaled = <Surface extends SegmentSpec["surface"]>(surface: Surface): Surface =>
        ({
          ...surface,
          stiffness: derive("N/m", "the surface's stiffness, times the recipe's factor", [surface.stiffness, times], (k, f) => k * f),
        });
      return {
        ...segment,
        surface: scaled(segment.surface),
        ...(segment.places && { places: segment.places.map((place) => ({ ...place, surface: scaled(place.surface) })) }),
      };
    }),
  };
}

/** A recipe as JSON with every object's keys in order: two recipes that say the same in it are one bout's, however each was written. */
const recipeKey = (recipe: DuelRecipe): string => JSON.stringify(recipe, (_, value: unknown) =>
  typeof value === "object" && value !== null && !Array.isArray(value)
    ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0)) : value);

/** `side`'s body made (`duelBody`), for a recipe already admitted. */
function madeBody(recipe: DuelRecipe, side: Side): MadeBody {
  const made = fighterBody(duelBody(recipe, side));
  if (isRefused(made)) throw new Error(made.refused);
  return made;
}

/**
 * The memories `side` of `recipe` keeps of its skills, in one order whatever order its recipe names them in: each skill by its variation,
 * and by its name alone where its variations are settings of one control over one memory (`Part.variationsSet`).
 */
const memoriesHeld = (recipe: DuelRecipe, side: Side, parts: Readonly<Record<string, Part>>): string =>
  (madeBody(recipe, side).spec.skills ?? []).map((held) => {
    const skill = held.split("/")[0]!;
    return parts[skill]?.variationsSet ? skill : held;
  }).sort().join(" ");

/**
 * The spec `side` of `recipe` is built from: its fighter's (`made`, else the recipe's), stiffened where the recipe says. A page
 * draws the body a worker builds from it.
 */
export function duelSpec(recipe: DuelRecipe, side: Side, made = madeBody(recipe, side)): BodySpec {
  return recipe.surfaces ? withLoadout(stiffened(made.character.spec, recipe.surfaces), duelBody(recipe, side).loadout) : made.spec;
}

/** An order given: before which of the bout's steps, to which side, and what. Null hands the side back to itself. */
export interface OrdersEntry {
  readonly step: number;
  readonly side: Side;
  readonly orders: Orders | null;
}

/** External orders carry a reachable step, one side and the complete public order contract. */
export function isOrdersEntry(entry: unknown): entry is OrdersEntry {
  if (typeof entry !== "object" || entry === null) return false;
  const { step, side, orders } = entry as Record<string, unknown>;
  return Number.isSafeInteger(step) && (step as number) >= 0
    && (side === "left" || side === "right") && (orders === null || isOrders(orders));
}

/** The persisted order format, separate from live orders a caller queues with `Duel.play`. */
const ORDERS_PROTOCOL = "arena-orders/3";

interface OrdersRecording {
  readonly identity: RecordingIdentity;
  readonly tape: readonly OrdersEntry[];
}

/** The protocol of a bout's save (`DuelSave`). */
const SAVE_PROTOCOL = "arena-save/3";

/**
 * A bout at a step, whole: whose bodies and conditions it is of (`identity`: its recipe less its
 * minds and their skills), the recipe that played it, the physics' bytes, every module's memory
 * and the shape each part of that memory was built in (`shapesOf`). Plain data.
 */
interface DuelSave {
  readonly identity: RecordingIdentity;
  readonly recipe: DuelRecipe;
  readonly physics: Uint8Array;
  readonly state: Saved;
  readonly shapes: Readonly<Record<string, string>>;
}

/**
 * **What a bout remembers**, and the root every module's memory hangs on: the world's, the senses',
 * the blow watch's, and each side's body's, mind's and pool's.
 */
interface DuelState extends FightState {
  /** How long each side has been down without a break, s, where the recipe gives a fallen side time to rise. */
  readonly recovery?: Record<Side, number>;
  /** What each side is ordered; null leaves it to itself. */
  readonly given: Record<Side, Orders | null>;
  readonly tape: OrdersEntry[];
  /** Orders still to give (`play`), in the order of their steps. */
  readonly queued: OrdersEntry[];
  readonly world: object;
  readonly senses: object;
  readonly watch: object;
  readonly left: SideState;
  readonly right: SideState;
  /** Each side's script's memory, where the recipe names one (`DuelRecipe.scripts`). */
  readonly scripts?: Partial<Record<Side, object>>;
  /** The bout's second the recipe's shove came at, null before it, where the recipe names one (`DuelRecipe.shove`). */
  readonly shove?: { at: number | null };
}

interface SideState {
  readonly body: BodyMemory;
  /** Its mind's memory above its body's (`Minded.state`). */
  readonly mind: object;
  readonly pool: object;
}

/** A side's mind's memory: above its body's (`SideState.mind`) and within it (the body's `mind`). */
const mindMemory = (side: SideState): readonly object[] => [side.mind, side.body.mind];

/** The name of `side`'s mind's memory among a bout's parts (`shapesOf`). */
const mindPart = (side: Side): string => `${side}'s mind`;

/**
 * **The shape each part of a bout's memory is built in** (`stateShape`), by the part's name: each
 * side's mind's (`mindMemory`), its body's without it and its pool's, the world's, the senses', the
 * blow watch's, the scripts' and the bout's own slots. A save carries them (`DuelSave.shapes`)
 * and loads part by part (`Duel.load`).
 */
function shapesOf(state: DuelState): Readonly<Record<string, string>> {
  const { world, senses, watch, left, right, scripts } = state;
  const shapes: Record<string, string> = {
    "the bout": stateShape(state, [world, senses, watch, left, right, ...(scripts ? [scripts] : [])]),
    "the world": stateShape(world), "the senses": stateShape(senses), "the blow watch": stateShape(watch),
    ...(scripts ? { "the scripts": stateShape(scripts) } : {}),
  };
  for (const side of SIDES) {
    const memory = mindMemory(state[side]);
    shapes[`${side}'s body`] = stateShape(state[side].body, memory);
    shapes[`${side}'s pool`] = stateShape(state[side].pool);
    shapes[mindPart(side)] = stateShape(memory);
  }
  return Object.freeze(shapes);
}

/** What a page hears of a bout. */
interface DuelHooks {
  /** Collision geometry granted by the same builder that installs the physical arena. */
  readonly solids?: readonly SolidSense[];
  /** Hears each blow as it lands. */
  readonly onBlow?: (blow: LandedBlow) => void;
  /** Hears each side as its body is built, before it first steps: the page dresses it. */
  readonly onBuilt?: (duelist: Duelist, built: BuiltBody) => void;
  /** Write each side's order sheets (`Combatant.sheets`); not unless asked. */
  readonly record?: boolean;
  /** Each side's order sheets, played in place of its mind: the recipe's bout again with no mind made. */
  readonly replay?: Readonly<Record<Side, SheetLog>>;
}

export class Duel {
  readonly world: World;
  /** The bout's recipe, as it was given. */
  readonly recipe: DuelRecipe;
  readonly rules: Rulebook;
  readonly duelists: Readonly<Record<Side, Duelist>>;
  /** Its memory, and every module's under it: what `save` copies and `load` fills. */
  readonly state: DuelState;
  /** What decides it: its sides' lives, who is out and the verdict. */
  private readonly fight: Fight;
  private readonly senses: SensesHub;
  private readonly feeding: Hook;
  private readonly watch: BlowWatch;
  private readonly judging: Hook;
  private readonly identity: RecordingIdentity;
  /** What a save of it loads into (`load`): its recipe less its minds and the skills they run, and its physical conditions. */
  private readonly saved: RecordingIdentity;
  /** Every part by its kind (`Catalog.allParts`). */
  private readonly parts: Readonly<Record<string, Part>>;
  /** The shape each part of its memory was built in (`shapesOf`). */
  private readonly shapes: Readonly<Record<string, string>>;
  /** The sides the recipe's scripts order (`DuelRecipe.scripts`). */
  private readonly scripts: Readonly<Partial<Record<Side, Scripted>>>;
  /** What gives the recipe's shove, where it names one. */
  private readonly shoving: Hook | null;

  constructor(world: World, recipe: DuelRecipe, context: GameContext, hooks: DuelHooks = {}) {
    const { catalog: GAME, build: BUILD_IDENTITY, defaultMind } = context;
    this.parts = GAME.allParts();
    if ("held" in recipe) throw new Error("obsolete single-held recipe; name both hands in loadouts");
    const { recoverySeconds } = recipe;
    if (recoverySeconds !== undefined && recoverySeconds !== null && (!Number.isFinite(recoverySeconds) || recoverySeconds < 0))
      throw new Error("invalid recovery window");
    const fighters = duelFighters(recipe, defaultMind);
    const made = bySeat((side) => {
      const admitted = admitFighter(context, fighters[side], entryRules(recipe));
      if (isRefused(admitted)) throw new Error(`the ${side} side cannot fight: ${admitted.refused}`);
      return admitted;
    });
    this.world = world;
    const sideAttributes = Object.freeze({ left: made.left.character.config.attributes, right: made.right.character.config.attributes });
    this.recipe = Object.freeze({ ...recipe, attributes: sideAttributes });
    const level = recipe.level ?? "open";
    const gap = recipe.gap ?? levelDefinition(level).gap.default;
    const spawns = bySeat((side) => {
      const spawn = levelSpawn(level, side, gap);
      const given = recipe.start?.[side];
      const atFaulty = given?.at !== undefined && !(given.at.length === 2 && given.at.every(Number.isFinite));
      const headingFaulty = given?.heading !== undefined && !Number.isFinite(given.heading);
      if (atFaulty || headingFaulty) throw new Error(`invalid ${side} start`);
      const position = given?.at ? [given.at[0], spawn.position[1], given.at[1]] as Vec3 : spawn.position;
      return { position, heading: given?.heading ?? spawn.heading };
    });
    if (spawns.left.position.every((v, k) => v === spawns.right.position[k])) throw new Error("the two start on one spot");
    // A downed side remains in the fight while its recovery allowance lasts: the fight is told how long each has been down.
    this.fight = new Fight(world, this.recipe, (member) => this.state.recovery?.[member.side] ?? 0);
    const solids = solidSenses(hooks.solids ?? arenaSolids(level));
    const effective = JSON.parse(recipeKey({ ...this.recipe, level, gap, capSeconds: recipe.capSeconds ?? CAP_SECONDS,
      seed: boutSeedOf(recipe), recoverySeconds: recipe.recoverySeconds === null ? null : recipe.recoverySeconds ?? 0,
      loadouts: bySeat((side) => fighters[side].loadout),
      minds: bySeat((side) => fighters[side].mind),
    })) as Record<string, unknown>;
    const conditions = {
      solids,
      engine: world.physics.engine,
      revision: world.physics.revision,
      hz: world.hz,
      gravity: world.physics.gravity,
      actuation: world.actuation,
      delay: world.delay,
    };
    this.identity = recordingIdentity(BUILD_IDENTITY, ORDERS_PROTOCOL, { recipe: effective, ...conditions });
    // A character's skills are what its mind runs, not its body: a save loads under others as under another mind.
    const { skills: _skills, ...bodily } = effective;
    this.saved = recordingIdentity(BUILD_IDENTITY, SAVE_PROTOCOL, { recipe: { ...bodily, minds: null }, ...conditions });
    this.rules = rulebook("arena", recipe.rules);
    const enlistments = SIDES.map(side => {
      const model = recipe[side];
      const config = fighters[side].mind;
      const enlisting = {
        id: side,
        side,
        spec: duelSpec(recipe, side, made[side]),
        at: spawns[side].position,
        heading: spawns[side].heading,
        rules: this.rules,
        seed: seedOf(boutSeedOf(recipe), side),
        phase: phaseOf(SIDES.indexOf(side)),
        ...(recipe.steadinessPercent ? { percent: recipe.steadinessPercent } : {}),
        ...((hooks.record || hooks.replay) ? { recording: { build: BUILD_IDENTITY, context: this.identity.configuration } } : {}),
      };
      return { side, model, config, enlisting };
    });
    if (hooks.replay) for (const { side, enlisting } of enlistments) {
      requireRecordingIdentity(hooks.replay[side]?.identity, combatantRecordingIdentity(world, enlisting));
    }
    const given: Record<Side, Orders | null> = { left: null, right: null };
    const lifetime = constructionScope();
    try {
    this.senses = lifetime.own(createSenses(world, this.fight.span));
    // In the step's sensing phase, after the senses and before every mind: a taped order is given
    // before the step it names.
    this.feeding = lifetime.own(world.sense(() => {
      const { queued } = this.state;
      while (queued.length > 0 && queued[0]!.step <= this.steps) {
        const { side, orders } = queued.shift()!;
        this.order(side, orders);
      }
    }));
    const duelists = {} as Record<Side, Duelist>;
    for (const { side, model, config, enlisting } of enlistments) {
      const member = this.fight.enlist({
        ...enlisting, model, senses: this.senses, solids,
        mind: config, catalog: GAME,
        ...(hooks.record ? { record: true } : {}), ...(hooks.replay ? { replay: hooks.replay[side] } : {}),
        name: `arena ${side}`,
        // Out of the fight it is left to itself, as a side nobody orders is.
        orders: (sensed) => sensed.out ? null : given[side],
      });
      lifetime.own(member.built);
      lifetime.own(member.body);
      const { pool, body } = member;
      duelists[side] = {
        ...member,
        get standing() { return pool.ending() === null && !body.down; },
      };
    }
    this.duelists = duelists;
    const spawnFaults = SIDES.flatMap(side => {
      const observer = duelists[otherSide(side)];
      const body = observer.senses().others.find(other => other.id === side)!;
      return spawnClearanceFaults(sensedBounds(body), arenaSolids(level));
    });
    const shoveFaulted = recipe.shove ? shoveFaults(recipe.shove, duelists[recipe.shove.side]?.built ?? duelists.left.built) : [];
    if (spawnFaults.length) throw new Error(`invalid ${level} spawn:\n${spawnFaults.join("\n")}`);
    if (shoveFaulted.length) throw new Error(`invalid shove: ${shoveFaulted.join("; ")}`);
    this.watch = lifetime.own(watchBlows(world, SIDES.map((side) => duelists[side]), this.rules, hooks.onBlow));
    const sideState = ({ body, minded, pool }: Duelist): SideState => ({ body: body.state, mind: minded.state, pool: pool.state });
    // Each asked in the sensing phase after the tape's orders, as a side a person leads is.
    const ordered = SIDES.flatMap((side) => {
      const config = recipe.scripts?.[side];
      return config ? [[side, lifetime.own(scripted(this, side, config, context.scripts))] as const] : [];
    });
    this.scripts = Object.fromEntries(ordered);
    this.state = this.fight.stateWith({
      given, tape: [], queued: [],
      ...(recipe.recoverySeconds === null || (recipe.recoverySeconds ?? 0) > 0 ? { recovery: { left: 0, right: 0 } } : {}),
      world: world.state, senses: this.senses.state, watch: this.watch.state,
      left: sideState(duelists.left), right: sideState(duelists.right),
      ...(ordered.length ? { scripts: Object.fromEntries(ordered.map(([side, one]) => [side, one.state])) } : {}),
      ...(recipe.shove ? { shove: { at: null } } : {}),
    });
    this.shapes = shapesOf(this.state);
    this.judging = lifetime.own(world.afterStep(() => this.judge()));
    const { shove } = recipe;
    this.shoving = lifetime.own(shove ? shoveOnCue(world, duelists[shove.side].built, shove, this.state.shove!, () => this.clock) : null);
    for (const side of SIDES) hooks.onBuilt?.(duelists[side], duelists[side].built);
    } catch (error) {
      lifetime.dispose();
      throw error;
    }
  }

  /** Null while the bout is on. */
  get verdict(): Verdict | null { return this.fight.verdict; }

  /** Every blow and clash so far, in the order they landed. */
  get blows(): readonly LandedBlow[] { return this.watch.blows; }

  /** Every order given, in the order given: with the recipe, the whole of what made this bout. */
  get tape(): readonly OrdersEntry[] { return this.state.tape; }

  /** A portable recording identifies its immutable build and the physical recipe that gives the orders meaning. */
  get recording(): OrdersRecording { return { identity: this.identity, tape: JSON.parse(JSON.stringify(this.tape)) as OrdersEntry[] }; }

  /** The bout's second the recipe's shove came at; null before it or where the recipe names none (`DuelRecipe.shove`). */
  get shoved(): number | null { return this.state.shove?.at ?? null; }

  /** Seconds since the bout began. */
  get clock(): number { return this.fight.clock; }

  /** Steps the bout has taken. */
  get steps(): number { return this.fight.steps; }

  /** Where the script the recipe names for `side` is with it; null where none orders it. */
  scripted(side: Side): ScriptStatus | null { return this.scripts[side]?.status ?? null; }

  /** Order `side` from its next step on, or with null hand it back to itself. An order that repeats the last is not recorded. */
  order(side: Side, orders: Orders | null): void {
    if (sameOrders(this.state.given[side], orders)) return;
    // The side is given its orders as JSON carries them (a negative zero is zero there), so a tape
    // that has been through a file or a link gives the orders this bout gave.
    const given = JSON.parse(JSON.stringify(orders)) as Orders | null;
    this.state.given[side] = given;
    this.state.tape.push({ step: this.steps, side, orders: given });
  }

  /**
   * Give `tape`'s orders as the bout steps, each before the step it was given before, in place
   * of any tape still queued: with the bout's recipe, the same bout again, whoever steps the world.
   * The bout queues its own copies: a load writes into what is queued, and never into `tape`.
   */
  play(tape: readonly OrdersEntry[]): void {
    const { queued } = this.state;
    const copies = tape.map(({ step, side, orders }) => ({ step, side, orders: JSON.parse(JSON.stringify(orders)) as Orders | null }));
    queued.splice(0, queued.length, ...copies);
  }

  /** The bout as the last step left it: what `load` puts back, here or in any bout of these bodies and conditions. */
  save(): DuelSave {
    return {
      identity: this.saved,
      recipe: this.recipe,
      physics: this.world.physics.save(),
      state: saveState(this.state),
      shapes: this.shapes,
    };
  }

  /**
   * Put the bout where `saved` left one of its recipe less its minds and the skills they run (its
   * characters' `skills`): the same bodies, rules, Commanders and physical conditions. With the
   * minds and skills it was saved under, the next step is the step that followed the save. A mind
   * is this bout's own, whatever mind played the save: its settings and skills are this bout's,
   * and its memory is the save's where it is built as the save's was and of the same skills, so a
   * strike under another tuning carries on from where the save left its bodies and its mind; two
   * variations of a skill can keep memories of one shape at rest and read them otherwise under
   * way, so under others it starts fresh, but where they only set one control (`memoriesHeld`). The page's hooks hear
   * nothing of it. A save loads on whatever build made it, part by part (`shapesOf`): a part whose
   * memory this code builds otherwise refuses the save, named, but for a mind's, which stays as
   * built and starts fresh from the saved bodies; that takes a bout that has not stepped. The minds of
   * the sides `cold` names start fresh so too, built as the save's or not. The sides whose minds
   * started fresh are returned.
   */
  load(saved: DuelSave, cold: readonly Side[] = []): readonly Side[] {
    // Two bouts of different bodies can have worlds of the same counts, which the physics would take.
    const build = requireRecordingIdentity(saved.identity, this.saved);
    const fresh = SIDES.filter((side) => cold.includes(side) || saved.shapes[mindPart(side)] !== this.shapes[mindPart(side)]
      || memoriesHeld(saved.recipe, side, this.parts) !== memoriesHeld(this.recipe, side, this.parts));
    const minds = fresh.map(mindPart);
    const otherwise = Object.keys(this.shapes).find((part) => saved.shapes[part] !== this.shapes[part] && !minds.includes(part));
    if (otherwise !== undefined) {
      throw new Error(`that save's memory of ${otherwise} is built otherwise by this code; it was saved on ${build}`);
    }
    if (fresh.length > 0 && this.steps > 0) {
      throw new Error(`that save's memory of ${minds.join(" and ")} is built otherwise by this code; `
        + "a bout that has not stepped loads it, the mind starting fresh");
    }
    // A fresh mind's memory stays as this bout built it.
    const kept = fresh.flatMap((side) => mindMemory(this.state[side]));
    loadWorld(this.world, saved, { root: this.state, senses: this.senses, kept });
    return fresh;
  }

  /** Step the world until the verdict, or `seconds` more; returns the verdict, if there is one. */
  run(seconds = Infinity): Verdict | null {
    const until = this.clock + seconds;
    while (!this.verdict && this.clock < until) this.world.step();
    return this.verdict;
  }

  /** The side's life, a fraction of its full life: its bar less what the end rules have drained by now, never below none. */
  life(side: Side): number { return this.fight.life(side); }

  /** Whether the side is out under this bout's end rules (`DuelRecipe.ends`). */
  eliminated(side: Side): boolean {
    return this.fight.eliminated(side);
  }

  /** Count how long each side has been down, where the bout keeps the count, then judge the fight: after each step, until the verdict. */
  private judge(): void {
    if (this.verdict) return;
    if (this.state.recovery) {
      for (const side of SIDES) this.state.recovery[side] = this.duelists[side].body.down ? this.state.recovery[side] + this.world.dt : 0;
    }
    this.fight.judge();
  }

  dispose(): void {
    for (const side of SIDES) this.scripts[side]?.dispose();
    this.shoving?.dispose();
    this.judging.dispose();
    this.feeding.dispose();
    this.watch.dispose();
    this.senses.dispose();
    for (const side of SIDES) {
      this.duelists[side].body.dispose();
      this.duelists[side].built.dispose();
    }
  }
}
