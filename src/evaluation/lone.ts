import { isRefused, type Refused } from "../core/refusal.ts";
import { scopedAsync } from "../core/construction.ts";
/**
 * **A lone body as a case**: one character under one mind, standing at the open stage's centre with
 * the arena's solids and no one else, for its reader to read: what a mind does alone (stands, walks
 * its orders, keeps its feet). Built as a fight builds a body (`enlist`), under the fight's senses
 * and rules, so it is bit-equal between JavaScript engines as a bout is. Its script gives it orders
 * and shoves at set times (`LoneCue`).
 */
import { Vector3 } from "../core/math/vector.ts";
import { addArenaSolids } from "../game/arena/solids.ts";
import type { AttributeOverrides } from "../core/bodies/character-attributes.ts";
import { enlist, type Combatant } from "../game/combatant.ts";
import { loadEngine } from "../core/physics/engines.ts";
import { EMPTY_LOADOUT, type Loadout } from "../core/bodies/items/carried.ts";
import type { MindConfig } from "../minds/catalog/config.ts";
import type { Orders } from "../minds/orders.ts";
import { cos, sin } from "../core/math/real.ts";
import { createSenses, type SensesHub } from "../core/world/senses.ts";
import { modelHoldingChecked, modelSpec, type BodyModel } from "../core/bodies/models.ts";
import { buildBody, type BuiltBody } from "../core/bodies/build/build-body.ts";
import type { SkillChoices } from "../core/bodies/spec/body.ts";
import { rulebook } from "../combat/rulebook.ts";
import { createWorld, loadWorld, type World, type WorldSave } from "../core/world/world.ts";
import type { CaseWorld, WorldKind } from "./evaluation.ts";
import { labGusts, startWind } from "../game/lab/wind.ts";
import { type GameContext, perContext } from "../game/context.ts";
import { saveState } from "../core/state.ts";

/**
 * A cue of a lone body's script, `at` s into the case: the orders it is given from then on (none
 * where absent: the last given hold), and a shove then, a level impulse at its middle trunk's
 * centre of mass of `impulse` N s, `degrees` from +z toward +x.
 */
export interface LoneCue {
  readonly at: number;
  readonly orders?: Orders | null;
  readonly shove?: { readonly impulse: number; readonly degrees: number };
}

/**
 * One lone body, as plain data: its body, its character's attributes, what it holds, its mind in
 * full, its steadiness, per cent of its weight, in place of its character's, its script, whether the
 * lab's gusts blow (`labGusts`, scaled by its mass), and the seed of its mind's chance and the gusts (its mind's own
 * where it names none, the gusts' 1).
 */
export interface LoneCase {
  /** An open square floor's side, m, in place of the Arena, for travel beyond its walls. */
  readonly floorSize?: number;
  /** Initial facing, radians about up; the body and its recording use the same heading. */
  readonly heading?: number;
  readonly model: BodyModel;
  readonly character?: AttributeOverrides;
  /** Its character's skills in place of its own (`Character.skills`); none for its own. */
  readonly skills?: SkillChoices;
  readonly loadout?: Loadout;
  readonly mind: MindConfig;
  readonly steadiness?: number;
  readonly script?: readonly LoneCue[];
  readonly gusts?: true;
  readonly seed?: number;
  /** A body lying by it; none unless given. */
  readonly lying?: LoneLying;
  /**
   * Its start moved along x, m: a draw of a play whose outcome its rounding decides (a cell's `lookDraws`), on a floor where
   * no place differs from another.
   */
  readonly nudge?: number;
}

/**
 * **A body laid beside the lone one** (`LoneCase.lying`): `model` on its back with nothing driving its muscles, out of the fight as
 * a body whose life has ended is, the middle of its length over `at` (x, z), m, its feet toward `heading`, radians about up.
 */
export type LoneLying = {
  readonly model: BodyModel;
  readonly at: readonly [x: number, z: number];
  readonly heading: number;
};

/** How high a body is laid from, m: enough that no part of it starts in the floor. */
const LAID_FROM = .35;

/** An open floor's side, m (`LoneCase.floorSize`): room for a run of the drills' longest course with no wall or post in its way. */
export const OPEN_FLOOR = 400;

/** A lone body's world, for its reader. */
export interface BuiltLone {
  readonly world: World;
  readonly state: object;
  readonly body: Combatant;
  /** The body lying by it (`LoneCase.lying`), or null. */
  readonly lying: BuiltBody | null;
  /** The world's senses hub, which a load shows again (`loadWorld`). */
  readonly senses: SensesHub;
  dispose(): void;
}

export const createLone = perContext((context: GameContext) => {
  const GAME = context.catalog;

  /** `lying`'s body built on its back in `world`. */
  function layBody(world: World, { model, at, heading }: LoneLying): BuiltBody {
    const spec = modelSpec(model);
    const half = spec.stature.value / 2;
    // Turned back a quarter about its right, then about up: its head goes back along the heading, its feet stay where it is built.
    const quarter = Math.SQRT1_2;
    const s = sin(heading / 2) * quarter;
    const c = cos(heading / 2) * quarter;
    return buildBody(spec, world, {
      position: [at[0] + half * sin(heading), LAID_FROM, at[1] + half * cos(heading)], rotation: [-c, s, s, c],
    });
  }

  /**
   * A world with the arena's solids or an open floor and `lone`'s body at the centre, facing +z, its script
   * played: each cue's orders from the step it falls on, and its
   * shove before that step; at `hz` steps a second where given (a confirmation's finer rate), else the game's.
   */
  async function buildLone(
    lone: LoneCase,
    engine: CaseWorld["engine"],
    { hz }: { readonly hz?: number } = {},
  ): Promise<BuiltLone | Refused> {
    if (lone.heading !== undefined && !Number.isFinite(lone.heading)) return { refused: "a lone body's heading must be finite" };
    if (lone.floorSize !== undefined && (!Number.isFinite(lone.floorSize) || lone.floorSize <= 0)) {
      return { refused: "an open floor needs a finite positive side" };
    }
    const spec = modelHoldingChecked(lone.model, lone.loadout ?? EMPTY_LOADOUT, lone.character, lone.skills);
    if (isRefused(spec)) return spec;
    if ((lone.script ?? []).some(cue => cue.shove) && !spec.segments.some(segment => segment.name === "middleTrunk")) {
      return { refused: "a shove needs a middle trunk" };
    }
    return scopedAsync(async (scope) => {
      const world = scope.own(createWorld(await loadEngine(engine), hz === undefined ? {} : { hz }));
      if (lone.floorSize === undefined) addArenaSolids(world.physics);
      else world.physics.addFixedBox([0, -0.5, 0], [lone.floorSize, 1, lone.floorSize]);
      const cues = [...(lone.script ?? [])].map((cue) => ({ ...cue, step: Math.round(cue.at * world.hz) }))
        .sort((a, b) => a.step - b.step);
      const state = { orders: null as Orders | null, next: 0, steps: 0 };
      const senses = scope.own(createSenses(world));
      const body = enlist(world, {
        id: "lone",
        side: "lone",
        name: "lone",
        spec,
        rules: rulebook("arena"),
        mind: lone.mind,
        catalog: GAME,
        at: [lone.nudge ?? 0, 0, 0],
        ...(lone.heading !== undefined ? { heading: lone.heading } : {}),
        senses,
        out: () => false,
        orders: () => state.orders,
        ...(lone.steadiness !== undefined ? { steadiness: lone.steadiness } : {}),
        ...(lone.seed !== undefined ? { seed: lone.seed } : {}),
      });
      scope.own(body.body);
      scope.own(body.built);
      const lying = lone.lying ? scope.own(layBody(world, lone.lying)) : null;
      if (lying) senses.add({ id: "lying", side: "lying", built: lying, out: () => true, down: () => true, life: () => 0 });
      const wind = lone.gusts ? startWind(body.built, world, labGusts(lone.model), lone.seed ?? 1) : null;
      if (isRefused(wind)) return wind;
      scope.own(wind);
      const trunk = body.built.segments.get("middleTrunk");
      const point = new Vector3();
      const impulse = new Vector3();
      // First in every step: the cues that fall on it, before the mind reads its orders.
      world.sense(() => {
        for (; state.next < cues.length && cues[state.next]!.step <= state.steps; state.next++) {
          const cue = cues[state.next]!;
          if (cue.orders !== undefined) state.orders = cue.orders;
          if (cue.shove) {
            if (!trunk) throw new Error("a shove needs a middle trunk");
            const way = cue.shove.degrees * Math.PI / 180;
            const pose = trunk.body.pose;
            const centre = trunk.body.massProperties.centre;
            point.set(centre[0], centre[1], centre[2]).applyRotationQuaternionToRef(pose.rotation, point).addInPlace(pose.position);
            trunk.body.applyImpulse(impulse.set(cue.shove.impulse * sin(way), 0, cue.shove.impulse * cos(way)), point);
          }
        }
        state.steps++;
      });
      return {
        world,
        body,
        lying,
        state: {
          world: world.state,
          script: state,
          body: body.body.state,
          mind: body.minded.state,
          senses: senses.state,
          wind: wind?.state ?? null,
        },
        senses,
        dispose: scope.dispose,
      };
    });
  }

  /** The lone-body world kind: built by `buildLone`, its one body traced, played by the world's clock. */
  const LONE_WORLD: WorldKind<Extract<CaseWorld, { readonly kind: "lone" }>, BuiltLone> = {
    build: (world, options) => buildLone(world.lone, world.engine, options?.hz === undefined ? {} : { hz: options.hz }),
    loads: ({ lone }) => ({ models: lone.lying ? [lone.model, lone.lying.model] : [lone.model], keys: GAME.treeData(lone.mind) }),
    traced: (built) => [built.body.built],
    clock: (built) => built.world.time,
    hosted: (built) => [built.body.minded],
    save: (built): WorldSave => ({ physics: built.world.physics.save(), state: saveState(built.state) }),
    load: (built, saved) => loadWorld(built.world, saved as WorldSave, { root: built.state, senses: built.senses, kept: [] }),
  };

  return { LONE_WORLD };
});

/** The registered world factory for this builder. */
export const loneWorld = (context: GameContext) => createLone(context).LONE_WORLD;
