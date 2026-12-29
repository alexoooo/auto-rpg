import { Duel, duelFighters, SIDES, type DuelRecipe } from "../game/arena/duel.ts";
import { TeamBout, type TeamRecipe } from "../game/arena/team-bout.ts";
import { validBoutTiming, type CaseWorld, type WorldKind } from "./evaluation.ts";
import { addArenaSolids, arenaSolids } from "../game/arena/solids.ts";
import type { PhysicsEngine } from "../core/physics/engine.ts";
import { DEFAULT_ENGINE, loadEngine, type EngineName } from "../core/physics/engines.ts";
import { createWorld, type World } from "../core/world/world.ts";
import type { MindPlace } from "../minds/seat/apart.ts";
import { type GameContext, perContext } from "../game/context.ts";
import type { Catalog } from "../minds/catalog/catalog.ts";

/** How a bout's world is built beside its recipe. */
interface BoutOptions {
  /** The engine by name, loaded here; the arena's unless given. */
  readonly engine?: EngineName;
  /** An engine already made, in place of the named one: an experiment's. */
  readonly physicsEngine?: PhysicsEngine;
  readonly hz?: number;
  readonly actuation?: World["actuation"];
  /** The command's delay, steps (`World.delay`): the game's unless a study asks for another. */
  readonly delay?: number;
  /** Where its minds run (`World.minds`); in the world's thread unless given. */
  readonly minds?: MindPlace;
  readonly hooks?: ConstructorParameters<typeof Duel>[3];
}

/** A bout's world, its duel, and each solid's fixed collider by name. */
export interface BuiltBout {
  readonly catalog: Catalog;
  readonly world: World;
  readonly duel: Duel;
  readonly colliders: ReadonlyMap<string, number>;
  dispose(): void;
}

/** A team bout's world and its bout (`buildTeamBout`). */
interface BuiltTeamBout {
  readonly world: World;
  readonly bout: TeamBout;
  dispose(): void;
}

export const createBout = perContext((context: GameContext) => {
  /** The keys of the mind data a bout of `recipe`'s minds load (`duelFighters`, `treeData`). */
  const duelKeys = (recipe: DuelRecipe) => {
    const fighters = duelFighters(recipe, context.defaultMind);
    return SIDES.flatMap((side) => context.catalog.treeData(fighters[side].mind));
  };

  /** A world with the arena's solids and `recipe`'s bout in it. */
  async function buildBout(
    recipe: DuelRecipe,
    { engine: name = DEFAULT_ENGINE, physicsEngine, hz = 120, actuation, delay, minds, hooks = {} }: BoutOptions = {},
  ): Promise<BuiltBout> {
    const options = { hz, actuation, ...(delay === undefined ? {} : { delay }), ...(minds ? { minds } : {}) };
    const world = createWorld(physicsEngine ?? await loadEngine(name), options);
    try {
      const solids = arenaSolids(recipe.level);
      const fixed = addArenaSolids(world.physics, solids);
      const colliders = new Map(solids.map((solid, k) => [solid.name, fixed[k].id]));
      const duel = new Duel(world, recipe, context, { solids, ...hooks });
      return { catalog: context.catalog, world, duel, colliders, dispose() {
        duel.dispose();
        world.dispose();
      } };
    } catch (error) {
      world.dispose();
      throw error;
    }
  }

  /**
   * The bout world kind: built by `buildBout`, handed its tape, both sides traced, played by the
   * bout's clock, each side under its recipe's mind or else its model's (`defaultMind`), ended by
   * its recipe's end rules or the game's (`GAME_ENDS`), a side led by its recipe's Commander where
   * it names one.
   */
  const BOUT_WORLD: WorldKind<Extract<CaseWorld, { readonly kind: "bout" }>, BuiltBout> = {
    build: (world, options) => {
      if (world.timing !== undefined && !validBoutTiming(world.timing)) return Promise.resolve({ refused: "invalid recorded bout timing" });
      if (world.timing && options?.hz !== undefined && options.hz !== world.timing.hz) {
        return Promise.resolve({ refused: "a recorded bout's rate cannot be overridden" });
      }
      return buildBout(world.recipe, { engine: world.engine, ...world.timing ?? (options?.hz === undefined ? {} : { hz: options.hz }) });
    },
    loads: ({ recipe }) => ({ models: SIDES.map((side) => recipe[side]), keys: duelKeys(recipe) }),
    start: (built, world) => built.duel.play(world.tape),
    traced: (built) => SIDES.map((side) => built.duel.duelists[side].built),
    clock: (built) => built.duel.clock,
    hosted: (built) => SIDES.map((side) => built.duel.duelists[side].minded),
    save: (built) => built.duel.save(),
    load: (built, saved) => built.duel.load(saved as ReturnType<Duel["save"]>),
  };

  /** A world with the arena's solids and `recipe`'s team bout in it. */
  async function buildTeamBout(
    recipe: TeamRecipe,
    { engine: name = DEFAULT_ENGINE, physicsEngine, hz = 120, minds }: Omit<BoutOptions, "hooks" | "actuation"> = {},
  ): Promise<BuiltTeamBout> {
    const world = createWorld(physicsEngine ?? await loadEngine(name), { hz, ...(minds ? { minds } : {}) });
    try {
      const solids = arenaSolids(recipe.level);
      addArenaSolids(world.physics, solids);
      const bout = new TeamBout(world, recipe, context, { solids });
      return { world, bout, dispose() {
        bout.dispose();
        world.dispose();
      } };
    } catch (error) {
      world.dispose();
      throw error;
    }
  }

  return { duelKeys, buildBout, BOUT_WORLD, buildTeamBout };
});

/** The registered world factory for this builder. */
export const boutWorld = (context: GameContext) => createBout(context).BOUT_WORLD;
