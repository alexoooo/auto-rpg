import type { GaitName } from "./skill.ts";
import { hasResource, segmentResource, LEG_RESOURCE, BODY_RESOURCE } from "./action.ts";
import type { ActionRequest, Resource } from "./action.ts";
import type { Vec3 } from "../../core/quantity.ts";
import type { MovementRequest } from "./movement.ts";

/**
 * **What a mind asks of its body**, each control step: how to move, which way to face, and what
 * each hand does. It is the vocabulary a person's keys and an AI share (a person never commands
 * muscles), and it names no joint, pose or push: the skills
 * (`src/skills/framework/skills.ts`) decide how the body does it, and say how it is going
 * (`SkillReport`).
 */
export interface Intent {
  /**
   * Walk at this velocity, m/s: forward along the body's heading and to its right; its speed is
   * capped at the body's fastest walk (`Body.envelope`). Null stands.
   */
  readonly move: readonly [forward: number, right: number] | null;
  /** A tactical movement objective, resolved by navigation before the skills read `move`. */
  readonly movement?: MovementRequest;
  /** A movement objective's ceiling on the speed rule's speed (`travelSpeed`), m/s; absent, none. */
  readonly pace?: number;
  /** Go no faster than the body's plain walk goes forward (the balance's walk, `Body.envelope`): a ceiling, whatever the gait. */
  readonly walk?: true;
  /** Face along the route: always with true, or until this many metres remain before the ordered facing takes over. */
  readonly travelFacing?: true | number;
  /** Face this way, rad about up (0 faces +z, growing to the right); the body turns toward it as its walk allows. */
  readonly face: number;
  /**
   * Face within this of `face`, rad: standing, legs that turn on the spot step round to it
   * (`LegsGoal.facing`); absent, they turn only as they walk.
   */
  readonly facing?: number;
  /**
   * What each hand covers (`Cover`), by the hand's segment; a hand not named, or null, holds the
   * guard's pose. The guard skill puts what the hand covers with between the threat and the place
   * guarded (`src/skills/guard/shared/guard.ts`); a hand an attack has does not guard.
   */
  readonly guard: Readonly<Partial<Record<string, Cover | null>>>;
  /**
   * The enabled skill chosen of each service it names, by its `skill/variation` name (`skillName`);
   * a service not named keeps the one it has.
   */
  readonly skills?: Readonly<Partial<Record<Service, string>>>;
  /** How far under its standing height to hold the centre of mass, m; `BALANCE_LOWER` when not given. */
  readonly lower?: number;
  /** Discrete commitments requested on this control step. */
  readonly actions: readonly ActionRequest[];
  /**
   * Live actions to end at once, as interrupted, freeing what they hold, by id; one whose executor
   * cannot be stopped at once runs its course (`Executor.interrupt`).
   */
  readonly interrupt?: readonly number[];
  /**
   * How far the body is from where its walk is taking it, m; absent where it is taking it nowhere.
   * Its locomotion may choose its gait by it (`move`).
   */
  readonly destination?: number;
  /**
   * Where the body stands, its walk arrived: the place it was taken to, world (x, z), m, which the
   * legs hold the centre of mass over while they stand and nothing else asks where it goes
   * (`LegsGoal.centre`); absent where no walk has arrived.
   */
  readonly rest?: readonly [number, number];
  /** The gait to go by, by name (`Gait.name`), for legs that walk by gaits; absent, their own choice (`move`'s rules). */
  readonly gait?: GaitName;
}

/** **A service a mind chooses one of its enabled skills of** (`Intent.skills`): the guard. */
export type Service = "guard";

/** Every service (`Service`). */
export const SERVICES: readonly Service[] = Object.freeze(["guard"]);

/** What a guarding hand covers: where the threat is, and the place of its own body it is kept from; world, m. */
export interface Cover {
  readonly threat: Vec3;
  readonly guarded: Vec3;
  /** Optional observed arrival time limits the guard's shared tracking duration. */
  readonly seconds?: number;
}

/** No hand covers anything: each holds the guard's pose. */
export const NO_COVER: Intent["guard"] = Object.freeze({});

/** Standing in guard, facing `face`. */
export const standIntent = (face = 0): Intent => ({ move: null, face, guard: NO_COVER, actions: [] });

/** The final approach's length, m: a walk that faces its way turns to face as asked there, while it can still turn. */
export const FACE_NEAR = 1;

/** Whether navigation supplies the facing at this remaining route distance, m. */
export const facesTravel = (asked: Intent["travelFacing"], remaining?: number): boolean =>
  asked === true || typeof asked === "number" && remaining !== undefined && remaining > asked;

/**
 * **What one option of a set a mind selected asks this step**: the resources it claims while it
 * runs (`*`, the whole body), what its asks hold (`SkillsActions.needs`), and its asks: the walk and facing
 * where it claims the legs, its actions and its hands' covers.
 */
export interface SelectedAsk {
  readonly claims: readonly Resource[];
  readonly holds: readonly Resource[];
  readonly asked: Omit<Intent, "guard"> & { readonly guard?: Readonly<Record<string, Cover>> };
}

/** Whether `claims` hold the legs, the whole body holding every resource. */
export const claimsLegs = (claims: readonly Resource[]): boolean => hasResource(claims, LEG_RESOURCE) || hasResource(claims, BODY_RESOURCE);

/**
 * **The intent of a set selected** (`SelectedAsk`, a mind's intent as the options it selected): the
 * asks of the first member that claims the legs, its walk and facing, else `idle`'s; every member's
 * actions; every member's covers of a hand no member's asks hold; and every member's skill of a
 * service (`Intent.skills`), two members choosing two of one service refused.
 */
export function intentOfSet(set: readonly SelectedAsk[], idle: () => Omit<Intent, "guard" | "actions">): Intent {
  let legs: SelectedAsk["asked"] | null = null;
  const skills: Partial<Record<Service, string>> = {};
  const actions: ActionRequest[] = [];
  const held: Resource[] = [];
  const guard: Record<string, Cover> = {};
  for (const { claims, holds, asked } of set) {
    for (const action of asked.actions) actions.push(action);
    for (const resource of holds) if (!hasResource(held, resource)) held.push(resource);
    if (asked.guard) Object.assign(guard, asked.guard);
    if (asked.skills) for (const service of SERVICES) {
      const skill = asked.skills[service];
      if (skill === undefined) continue;
      if (skills[service] !== undefined && skills[service] !== skill) throw new Error(`two ${service} skills chosen on the same step`);
      skills[service] = skill;
    }
    if (legs === null && claimsLegs(claims)) legs = asked;
  }
  for (const hand of Object.keys(guard)) if (hasResource(held, segmentResource(hand))) delete guard[hand];
  return { ...(legs ?? idle()), actions, guard: { ...NO_COVER, ...guard }, skills };
}
