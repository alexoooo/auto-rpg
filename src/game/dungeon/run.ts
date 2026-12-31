import { constructionScope } from "../../core/construction.ts";
import { isRefused, type Refused } from "../../core/refusal.ts";
import type { PhysicsEngine } from "../../core/physics/engine.ts";
import { enlist, type Combatant, type Enlistment } from "../combatant.ts";
import { buildBody } from "../../core/bodies/build/build-body.ts";
import { builtAngles, createMind, warmApart } from "../../minds/seat/create-mind.ts";
import type { BodySpec } from "../../core/bodies/spec/body.ts";
import { characterNamed, modelCharacter, type BodyModel, type ResolvedCharacter } from "../../core/bodies/models.ts";
import { admitFighter, plainFighter, type Fighter, type MadeBody } from "../fighter.ts";
import { configuredSpawn } from "./attribute-placement.ts";
import type { MindConfig } from "../../minds/catalog/config.ts";
import { createSenses, type SensesHub } from "../../core/world/senses.ts";
import { isClash, watchBlows, type BlowWatch, type LandedBlow } from "../../combat/blows.ts";
import { levelsOf, stirs, type LevelAsk, type LevelRule } from "../levels.ts";
import { rulebook } from "../../combat/rulebook.ts";
import { atan2, cos, sin } from "../../core/math/real.ts";
import { seedOf } from "../../core/math/random.ts";
import { phaseOf } from "../../minds/seat/host.ts";
import { cryptModel } from "./actors.ts";
import { saveState } from "../../core/state.ts";
import { createWorld, loadWorld, type World, type WorldSave } from "../../core/world/world.ts";
import type { MindPlace } from "../../minds/seat/apart.ts";
import { contactLabels } from "../contact-labels.ts";
import { atExit, canSee, clearSegment, distance, explorationGoal, longestUnseen, findPath, knownExit, pastGate, reveal, sightIndex,
  walkable, type DungeonMap, type Point, type SightIndex } from "./map.ts";
import type { PlayerLead } from "../player-input.ts";
import { dungeonSolids, type DungeonLevel } from "./solids.ts";
import { CAMERA_PITCH } from "./bearing.ts";
import { companionSpawn } from "./party-placement.ts";
import { generateEncounterLevel } from "./encounters.ts";
import type { NavigationReport } from "../../skills/framework/navigation.ts";
import type { Skills } from "../../skills/framework/skills.ts";
import type { Orders } from "../../minds/orders.ts";
import { namesFoe, STAND_ORDERS } from "../../minds/orders.ts";
import { createCommander, type CommanderConfig } from "../../minds/command/commander.ts";
import type { MemberPost, MemberSense, SensedBody, TeamLevel, TeamSenses } from "../../minds/command/senses.ts";
import { createTeam, type MemberReport, type Team } from "../../minds/command/team.ts";

/** Each side's Commander where a run names none: a party that follows its leader, and a mob. */
export const RUN_COMMANDERS: Readonly<Record<"party" | "enemies", CommanderConfig>> = Object.freeze({
  party: Object.freeze({ kind: "follow-leader" }),
  enemies: Object.freeze({ kind: "mob" }),
});
import type { Command } from "../../minds/command/commands.ts";
import { doorApproach } from "./door-approach.ts";
import type { GameContext } from "../context.ts";

/**
 * **A crypt run**: the level's colliders are fixed boxes in a world
 * (`dungeonSolids`), and the party and the enemies are bodies (`src/core/`), each under a mind
 * that carries out its team's orders. Each side is a team (`Team`) under a Commander: the party
 * under the level's, unless the run is given another (`DungeonRunOptions.party`), and a person orders
 * any of its members past it by `Command`s and live movement input (`PlayerLead`); the enemies under
 * a mob (`MOB`), unless given another, or nobody (`DungeonRunOptions.enemies`). The run is their
 * host: it answers for the map (`TeamLevel`), steps the party and then the enemies before every
 * mind, has the enemies look when the party looks, and gives each mind its team's orders.
 * The run keeps the map, who is built, each body's level, the doors that open, and its status.
 *
 * - **Who fights** are the run's fighters (`RunFighters`): the hero, the companions, and an enemy at each of the map's
 *   spawns, whoever the run is given for each, else the map's own (`defaultFighters`).
 * - **The minds** choose how to engage the assigned foes, including movement and facing.
 * - **Wounds** are the core's blows (`watchBlows`) under the dungeon's rulebook. A fighter is out
 *   of the fight once its pool has ended; a fallen body stays in the fight while it gets up. An eliminated body goes limp:
 *   nothing drives its muscles again, and a step costs it only what the solver takes.
 * - **An enemy is built** once a standing party member comes within `WAKE_METRES` of where it waits,
 *   beyond its sight, and not before: every body built costs each step its control and solve.
 * - **Each body's level** is the core's rule's (`levelsOf`, `LEVELS`): an enemy waiting at its
 *   home with the party far off and nobody walking near is fixed where it stands with
 *   nothing driving it, until the party or a walker comes near again; and the dead, once they
 *   have lain long enough for their fall to end, are fixed where they lie while nobody walks near.
 *
 * The run is lost when the whole party is out and won at the exit. In a battle the last enemy's
 * defeat opens the way out. Only wounds put a fighter out.
 */

/** The map a run of `options` plays: its layout, or the encounter level its seed generates. */
export function runMap(options: Pick<DungeonRunOptions, "seed" | "layout">): DungeonMap | Refused {
  if (options.layout) return options.layout;
  const generated = generateEncounterLevel(options.seed);
  return isRefused(generated) ? generated : generated.map;
}

/** The character that waits at `map`'s `i`th spawn: its post's, else its encounter's body's own, else its battle's, else the Skeleton. */
export const spawnCharacter = (map: DungeonMap, i: number): string =>
  map.posts?.[i]?.character ?? modelCharacter(map.encounters?.[i]?.model ?? map.battle?.enemy?.model ?? "skeleton");

/** **Who a run fields**: the party, the hero first, and an enemy for each of its map's spawns, in their order. */
export interface RunFighters {
  readonly party: readonly Fighter[];
  readonly enemies: readonly Fighter[];
}

/**
 * Who a run on `map` fields where nobody says: the `party` of these characters, a Warrior alone unless given, and its spawns'
 * own characters, each as it is (`plainFighter`); in a battle, holding the battle's loadout, its enemies with its attributes.
 */
export function defaultFighters(context: GameContext, map: DungeonMap, party: readonly string[] = ["warrior"]): RunFighters {
  const plain = (character: string) => plainFighter(context, character, map.battle?.loadout);
  return {
    party: party.map(plain),
    enemies: map.spawns.map((_, i) => ({ ...plain(spawnCharacter(map, i)), attributes: map.battle?.enemy?.attributes ?? {} })),
  };
}

/** The hero's id among a run's participants. */
export const HERO_ID = "hero";
/** The most companions a hero takes into a run, as the setup offers them. */
export const MOST_COMPANIONS = 3;
/** The id of a run's `i`th companion. */
const allyId = (i: number): string => `ally-${i}`;
/** The party's ids with `companions` companions, as its participants carry them: the hero's, then each companion's in turn. */
export const partyIds = (companions: number): string[] => [HERO_ID, ...Array.from({ length: companions }, (_, i) => allyId(i))];

/** A body of a run: its id, its side and its fighter. */
export interface Participant extends Pick<DungeonActor, "id" | "side"> {
  readonly fighter: Fighter;
}

/** Every body a run of `fighters` fields: the hero, the companions, then the enemies. */
export function runParticipants({ party, enemies }: RunFighters): Participant[] {
  const ids = partyIds(party.length - 1);
  return [...party.map((fighter, i): Participant => ({ id: ids[i]!, side: "party", fighter })),
    ...enemies.map((fighter, i): Participant => ({ id: `enemy-${i}`, side: "enemy", fighter }))];
}

/** What a character is called in the party list and the target panel. */
export const actorName = (character: string): string => characterNamed(character).label.toLowerCase();

export interface DungeonActor {
  readonly character: ResolvedCharacter;
  /** The Mind it was fielded with. */
  readonly mind: MindConfig;
  readonly id: string;
  readonly name: string;
  readonly model: BodyModel;
  readonly side: "party" | "enemy";
  /** The body, its mind (`minded`) and its pool, once built; an enemy waits unbuilt until the party is near (`WAKE_METRES`). */
  fighter: Combatant | null;
  /**
   * Where the body stands on the ground: its centre of mass over the floor; where its root lies,
   * limp; or where it waits unbuilt. A living body that is fixed reads where it stood, which is
   * where it stands.
   */
  feet(): Point;
  /** Whether it still fights under the crypt's wound and fall rules. */
  readonly alive: boolean;
  /** Whether its body lies limp: out of the fight, with nothing driving its muscles (`DungeonRun.levels`). */
  readonly limp: boolean;
  /** Whether its body is fixed where it is, with nothing driving it (`LEVELS`). */
  readonly fixed: boolean;
  /** Whether it lies at its post and nothing has stirred it yet: alive, with nothing driving its muscles. */
  readonly lies: boolean;
  /** Whether it is seen for what it is; one that lies among the dead is taken for one of them until it is stirred. */
  readonly known: boolean;
  /** Whether others go through it (`BodySense.passable`): dead, its fall ended, in a level where they do. */
  readonly passable: boolean;
  /** The run's clock when it was first found out of the fight, s; null while it is in it. */
  outAt: number | null;
  /** Its pool's bar: 1 whole, 0 spent. */
  readonly vitality: number;
  /** The body it fights: its Mind's focus (`MindReport.focus`), where its team's orders name it (`namesFoe`); null when none. */
  readonly target: DungeonActor | null;
  /** Where it was placed: where an enemy waits, and a party member's start. */
  readonly home: Point;
  /** The way it faces as it is built, rad about y from +z. */
  readonly heading: number;
  /** Its footprint's radius on the map, m (`cryptModel`). */
  readonly radius: number;
  /** Navigation feedback and geometric route from its selected Mind, where it exposes the role. */
  readonly navigation: NavigationReport | null;
  /** The skills its Mind runs, where it runs the game's: the way its legs face and the limits they state. */
  readonly skills: Skills | null;
}

/** How near a standing party member comes before an enemy is built: beyond its sight, so it is standing when it can
 * first see. */
export const WAKE_METRES = 16;
/**
 * The levels' rule (`levelsOf`): an enemy is let go with a party
 * member within `wake`, before it could see one, or a body going somewhere within `company`,
 * before that body could reach it; waiting, it is fixed with the party beyond `rest` and nobody
 * going anywhere within `clear`. A body out of the fight is fixed by the last two once it has
 * lain `settle` seconds, longer than a fall takes to end. Each pair's gap (`wake` and `rest`,
 * `company` and `clear`) keeps a body on the line from being fixed and let go by turns.
 */
export const LEVELS: LevelRule = Object.freeze({
  wake: WAKE_METRES, rest: 18, company: 4, clear: 5, beside: 4, apart: 5, pause: 0, settle: 10,
});
/**
 * The same in a level that says who waits at each spawn (`DungeonMap.posts`): a foe is held at his post, in
 * sight or out of it, until his Commander calls him away or one of the party is near enough to strike him, and again once he is back and
 * at rest. A friend lets him go only by coming near enough to run into him. One who lies at his post is fixed
 * sooner, and so are the dead. Where others go through them (`DungeonMap.passable`), nobody near lets them go again.
 */
const POSTED_LEVELS: LevelRule = Object.freeze({
  wake: 2.5, rest: 3.5, company: 1.2, clear: 1.8, beside: 2.5, apart: 3.5, pause: 2, settle: 3,
});
/**
 * How much farther than the levels' lines that let a fixed enemy go (`LevelRule.wake`, `company`)
 * an enemy is built, fixed where it waits until they let it go: a second or more before it is
 * wanted, at the party's walk, so the run builds at most one body a step.
 */
const AHEAD_METRES = 2;
/** How near its home an enemy with nothing to do counts as waiting there, m. */
const HOME_METRES = 0.5;
/** How high above the floor one that lies is laid, m: clear of it whatever way its limbs are bent. */
const LAID_METRES = 0.25;

/** How near a blow that wounds stirs one that lies, m. */
const STIRRING_METRES = 6;

type Placed = Pick<DungeonActor, "home" | "heading" | "character">;
/** `actor` on its feet at its home, facing its heading. */
const standing = ({ home, heading }: Placed): Pick<Enlistment, "at" | "heading"> => ({ at: [home.x, 0, home.z], heading });
/** `actor` on its back, its middle over its home and its feet toward its heading. */
function laidOut({ home, heading, character }: Placed): Pick<Enlistment, "at" | "rotation"> {
  const half = character.spec.stature.value / 2;
  const back = -Math.PI / 4;
  // A quarter turn back about its own x, then the turn to its heading.
  return { at: [home.x + sin(heading) * half, LAID_METRES, home.z + cos(heading) * half],
    rotation: [sin(back) * cos(heading / 2), cos(back) * sin(heading / 2), -sin(back) * sin(heading / 2), cos(back) * cos(heading / 2)] };
}

/** Who sees whom is read every `perceive`, s, and at once after a party member's plan is reset. */
const RUN_TIMING = Object.freeze({ perceive: 0.2 });
/** A win by the exit or the loss of the party. */
export type RunStatus = "playing" | "won" | "dead";

export interface DungeonRunOptions {
  readonly prepared?: PreparedDungeonCharacters;
  /** The level's seed (`generateLevel`), unless `layout` is given. */
  readonly seed: number;
  readonly engine: PhysicsEngine;
  readonly layout?: DungeonMap;
  /** Who fights; the map's own and a Warrior alone (`defaultFighters`) unless given. */
  readonly fighters?: RunFighters;
  /** Hears each blow as it lands. */
  readonly onBlow?: (blow: LandedBlow) => void;
  /** The levels' rule; the map's own unless given (`LEVELS`, `POSTED_LEVELS`). */
  readonly levels?: LevelRule;
  /** The party's Commander, otherwise the battle's or the person's (`party`). */
  readonly party?: CommanderConfig;
  /** The enemies' Commander, otherwise the battle's or a mob (`mob`), and null where nobody leads them: they stand. */
  readonly enemies?: CommanderConfig | null;
  /** Where its minds run (`World.minds`); in the world's thread unless given. */
  readonly minds?: MindPlace;
}

/** Every fighter's body and its place, resolved before allocating a world or replacing a running scene. */
export interface PreparedDungeonCharacters {
  readonly participants: readonly Participant[];
  /** Each participant's character and body, by its id. */
  readonly bodies: ReadonlyMap<string, MadeBody>;
  readonly homes: Map<string, Point>;
  /** The way each one who waits at a post faces as he is built, rad about y from +z, by his id. */
  readonly headings: ReadonlyMap<string, number>;
}

export function prepareDungeonCharacters(
  context: GameContext, map: DungeonMap, fighters: RunFighters,
): PreparedDungeonCharacters | Refused {
  const participants = runParticipants(fighters);
  const { spawns } = map;
  if (!fighters.party.length || fighters.enemies.length !== spawns.length) {
    return { refused: `a run is a hero and ${spawns.length} enemies, not ${fighters.party.length} and ${fighters.enemies.length}` };
  }
  // Enemies that are one fighter share its body's spec.
  const made = new Map<Fighter, MadeBody>();
  const bodies = new Map<string, MadeBody>();
  for (const { id, fighter } of participants) {
    let body = made.get(fighter);
    if (!body) {
      const admitted = admitFighter(context, fighter, []);
      if (isRefused(admitted)) return admitted;
      made.set(fighter, body = admitted);
    }
    bodies.set(id, body);
  }
  const placed = (id: string) => {
    const { character } = bodies.get(id)!;
    return cryptModel(character.config.model, character.spec);
  };
  const hero = placed(HERO_ID);
  const geometryChanged = (id: string) => {
    const a = bodies.get(id)!.character.config.attributes;
    return a.size !== 1 || a.weight !== 1;
  };
  if (geometryChanged(HERO_ID) && (!walkable(map, map.start, hero.radius, true) || !findPath(map, map.start, map.exit, hero.radius).length))
    return { refused: "Configured hero does not fit the dungeon's start or route to the exit." };
  const homes = new Map<string, Point>();
  const headings = new Map<string, number>();
  const occupied = [{ ...map.start, radius: hero.radius }];
  const encounters = spawns.map((_, i) => placed(`enemy-${i}`));
  for (const [i, at] of spawns.entries()) {
    const id = `enemy-${i}`;
    const info = encounters[i]!;
    const remaining = spawns.slice(i + 1).map((point, k) => ({ ...point, radius: encounters[i + 1 + k]!.radius }));
    const home = geometryChanged(id) ? configuredSpawn(map, at, info.radius, [...occupied, ...remaining]) : at;
    if (isRefused(home)) return home;
    homes.set(id, home);
    const toward = map.posts?.[i]?.toward;
    if (toward) headings.set(id, atan2(toward.x - home.x, toward.z - home.z));
    occupied.push({ ...home, radius: info.radius });
  }
  const partyTaken = [{ ...map.start, radius: hero.radius }];
  for (const i of fighters.party.slice(1).keys()) {
    const id = allyId(i);
    const info = placed(id);
    const at = companionSpawn(map, partyTaken, info.radius);
    if (!at) return { refused: `No floor beside the start for companion ${i + 1}` };
    partyTaken.push({ ...at, radius: info.radius });
    homes.set(id, at);
  }
  return { participants, bodies, homes, headings };
}

/** A constructed run consumes placements that pure admission has accepted. */
type AdmittedDungeonRunOptions = DungeonRunOptions & { readonly layout: DungeonMap; readonly prepared: PreparedDungeonCharacters };

/** Admit geometry and participants before allocating any runtime resources. */
export function createDungeonRun(options: DungeonRunOptions, context: GameContext): DungeonRun | Refused {
  const layout = runMap(options);
  if (isRefused(layout)) return layout;
  const prepared = options.prepared ?? prepareDungeonCharacters(context, layout, options.fighters ?? defaultFighters(context, layout));
  if (isRefused(prepared)) return prepared;
  return new DungeonRun({ ...options, layout, prepared }, context);
}

/**
 * A run as a step left it (`DungeonRun.save`), plain data: with it what its world was given and what was taken from it since its
 * level was built, in order: a body, by its actor's id, or a door opened, by its number. The physics names a collider by the place it
 * was put in, and one made after a door is gone takes the door's.
 */
export interface DungeonSave extends WorldSave {
  readonly changes: readonly (string | number)[];
}

interface ActorMemory {
  outAt: number | null;
  /** Since when it has lain at its post, s, the run's start until it is built; null for one that never lay there, or has been stirred. */
  laid: number | null;
  /** Since when it has waited at its post, s; null while it does not. */
  waits: number | null;
  /** Whether others go through it: dead, its fall ended, in a level where they do (`levels`). */
  passable: boolean;
  readonly home: Point;
  fighter: { readonly body: object; readonly mind: object; readonly pool: object; readonly built: object } | null;
}

/** What a run remembers from step to step. */
interface RunMemory {
  map: DungeonMap | null;
  world: object | null;
  senses: object | null;
  team: object | null;
  foes: object | null;
  watch: object | null;
  readonly actors: Record<string, ActorMemory>;
  lead: PlayerLead;
  explored: Set<number>;
  visible: Set<number>;
  status: RunStatus;
  nextPerception: number;
  readonly given: Map<string, Orders>;
  /** When the party last saw each cell, s, in a battle of several areas alone: a foe there can be anywhere it is not looking. */
  seenAt?: Float64Array;
}

export class DungeonRun {
  readonly state: RunMemory = {
    map: null, world: null, senses: null, team: null, foes: null, watch: null,
    actors: {}, lead: { keys: null, walk: false },
    explored: new Set(), visible: new Set(),
    status: "playing", nextPerception: 0, given: new Map(),
  };
  get map(): DungeonMap { return this.state.map!; }
  /** Live movement of the controlled party member. */
  get lead(): PlayerLead { return this.state.lead; }
  set lead(value: PlayerLead) { this.state.lead = value; }
  /** The world every body and collider is in. */
  readonly world: World;
  /** The level built: its floor, walls and doors, drawn, and their colliders in `world`. */
  readonly level: DungeonLevel;
  readonly actors: DungeonActor[] = [];
  readonly hero: DungeonActor;
  /** The bodies one person orders: the hero first, then the companions. */
  readonly party: DungeonActor[] = [];
  readonly enemies: DungeonActor[] = [];
  /** Every blow and clash so far. */
  get blows(): readonly LandedBlow[] { return this.watch.blows; }
  get explored(): Set<number> { return this.state.explored; }
  get visible(): Set<number> { return this.state.visible; }
  set visible(visible: Set<number>) { this.state.visible = visible; }
  get status(): RunStatus { return this.state.status; }
  set status(status: RunStatus) { this.state.status = status; }
  /** The camera's elevation, which decides where on a wall in front of the hero the cut-away falls. The page sets it. */
  pitch = CAMERA_PITCH;
  private get nextPerception(): number { return this.state.nextPerception; }
  private set nextPerception(time: number) { this.state.nextPerception = time; }
  /** The map's sight index, and how many of its doors were open when it was made: `sight` makes it again when another has opened. */
  private seeing: { index: SightIndex; opened: number } | null = null;
  private readonly rules = rulebook("dungeon");
  /** The blows among everybody built so far: each joins it as it is built, the party first, so a touch is read from the party's side. */
  private readonly watch: BlowWatch;
  /** What each body's segments are called by a mind that touches them. */
  private readonly labels = contactLabels();
  private readonly options: AdmittedDungeonRunOptions;
  private readonly senses: SensesHub;
  /** The party and the enemies, and the orders each last gave by member id: a body given none stands. */
  private readonly team: Team;
  private readonly foes: Team;
  private readonly groundLevel: TeamLevel;
  private get given(): Map<string, Orders> { return this.state.given; }
  private readonly rule: LevelRule;
  /** The levels' rule with its lines that let a fixed body go `AHEAD_METRES` farther: where an enemy is built (`wake`). */
  private readonly ahead: LevelRule;

  /** The bodies built and the doors opened so far, in order (`DungeonSave.changes`). */
  private readonly changes: (string | number)[] = [];

  private readonly lifetime = constructionScope();
  private readonly context: GameContext;

  constructor(options: AdmittedDungeonRunOptions, context: GameContext) {
    this.context = context;
    this.options = options;
    this.rule = options.levels ?? (options.layout.posts ? POSTED_LEVELS : LEVELS);
    const { wake, company } = this.rule;
    // One held in sight is built before he can be seen, however near he is let go.
    this.ahead = { ...this.rule, wake: Math.max(wake, WAKE_METRES) + AHEAD_METRES, company: company + AHEAD_METRES };
    this.state.map = options.layout;
    const { participants, bodies, homes, headings } = options.prepared;
    this.world = this.lifetime.own(createWorld(options.engine, options.minds ? { minds: options.minds } : {}));
    let completed = false;
    try {
    this.state.world = this.world.state;
    this.senses = this.lifetime.own(createSenses(this.world));
    this.state.senses = this.senses.state;
    this.watch = this.lifetime.own(watchBlows(this.world, [], this.rules, options.onBlow));
    this.state.watch = this.watch.state;
    this.level = this.lifetime.own(dungeonSolids(this.map, this.world.physics, (door) => { this.changes.push(door.id); }));
    if (this.map.battle && this.map.rooms.length > 1) this.state.seenAt = new Float64Array(this.map.size * this.map.size);
    this.groundLevel = this.ground((places) => { this.visible = this.sight(places); });
    const party = options.party ?? this.map.battle?.party ?? RUN_COMMANDERS.party;
    this.team = createTeam(this.groundLevel, createCommander(context.commanders, this.groundLevel, party));
    const enemies = options.enemies === undefined ? this.map.battle?.enemies ?? RUN_COMMANDERS.enemies : options.enemies;
    const theirs = this.ground(() => {});
    this.foes = createTeam(theirs, enemies && createCommander(context.commanders, theirs, enemies));
    this.state.team = this.team.state;
    this.state.foes = this.foes.state;
    // As the step is prepared, before any body's own hooks, so each body's mind reads this step's orders.
    this.lifetime.own(this.world.prepare(() => this.plan()));
    const run = this;
    const create = ({ id, side, fighter }: Participant): DungeonActor => {
      const { character } = bodies.get(id)!;
      const { model } = character.config;
      const at = homes.get(id) ?? this.map.start;
      const info = cryptModel(model, character.spec);
      const does = side === "enemy" ? this.map.posts?.[this.enemies.length]?.does : undefined;
      const lying = does?.kind === "lie" ? does : null;
      const memory: ActorMemory = { outAt: null, laid: lying ? 0 : null, waits: null, passable: false, home: { ...at }, fighter: null };
      this.state.actors[id] = memory;
      const actor: DungeonActor = {
        id,
        name: actorName(character.config.character),
        model,
        character,
        mind: fighter.mind,
        side,
        fighter: null,
        get outAt() { return memory.outAt; },
        set outAt(time) { memory.outAt = time; },
        feet() {
          if (!this.fighter) return { x: this.home.x, z: this.home.z };
          // A limp or lying body's view is of the step its control left at; its root is where it lies now.
          const { muscles, physical } = this.fighter.body;
          const c = this.limp || this.lies ? muscles.dynamics.root.segment.pose.position : physical.centre;
          return { x: c.x, z: c.z };
        },
        get alive() { return this.fighter === null || this.fighter.pool.ending() === null; },
        get limp() { return !this.alive && this.fighter!.body.level !== "full"; },
        get fixed() { return this.fighter?.body.level === "fixed"; },
        get lies() { return memory.laid !== null && this.alive; },
        get known() { return !this.lies || lying!.known; },
        get passable() { return memory.passable; },
        get vitality() { return this.fighter?.pool.bar() ?? 1; },
        get target() {
          const id = this.fighter?.minded.report?.focus ?? null;
          return id === null || !namesFoe(run.given.get(this.id) ?? null, id) ? null : run.actors.find((other) => other.id === id) ?? null;
        },
        get home() { return memory.home; }, heading: headings.get(id) ?? 0, radius: info.radius,
        get navigation() { return this.fighter?.minded.report?.navigation ?? null; },
        get skills() { return (this.fighter?.minded as { readonly skills?: Skills } | undefined)?.skills ?? null; },
      };
      this.actors.push(actor);
      return actor;
    };
    // The hero, the enemies and then the companions: each body's place among the actors staggers when it thinks (`phaseOf`).
    const [hero, ...companions] = participants.filter(({ side }) => side === "party");
    this.party.push(this.hero = create(hero!));
    for (const one of participants) if (one.side === "enemy") this.enemies.push(create(one));
    for (const one of companions) this.party.push(create(one));
    for (const member of this.party) this.build(member);
    this.warm(options.engine);
    this.wake(Infinity);
    this.visible = this.sight(this.party.map(member => member.home));
    completed = true;
    } finally { if (!completed) this.lifetime.dispose(); }
  }

  /** Seconds since the run began: the world's clock. */
  get clock(): number { return this.world.time; }

  /**
   * Build `actor`'s body where it waits, under its mind, with
   * the assist its character's steadiness gives it, and watch its blows with everybody's. The mind
   * carries out the orders its team's Commander gives it, its target as the foe.
   * Facing remains independent of movement. It is asked only
   * while its body is at `full` (`levels`).
   */
  private build(actor: DungeonActor): void {
    actor.fighter = enlist(this.world, {
      id: actor.id, side: actor.side, spec: this.specOf(actor), ...actor.lies ? laidOut(actor) : standing(actor),
      rules: this.rules, senses: this.senses, out: () => !actor.alive || !actor.known,
      passable: () => this.state.actors[actor.id]!.passable,
      solids: () => this.level.sensedSolids,
      mind: actor.mind, catalog: this.context.catalog, name: `crypt ${actor.side}`, seed: seedOf(this.options.seed, actor.id),
      phase: phaseOf(this.actors.indexOf(actor)),
      contactIdentity: this.labels.touched,
      orders: () => this.given.get(actor.id) ?? STAND_ORDERS,
    });
    if (actor.lies) this.state.actors[actor.id]!.laid = this.clock;
    this.labels.add(actor.id, actor.fighter.built);
    this.lifetime.own(actor.fighter.body);
    this.changes.push(actor.id);
    this.state.actors[actor.id]!.fighter = {
      body: actor.fighter.body.state,
      mind: actor.fighter.minded.state,
      pool: actor.fighter.pool.state,
      built: {
        strength: actor.fighter.built.strength,
        toes: actor.fighter.built.toes,
        configurations: actor.fighter.built.configurations.state,
      },
    };
    this.watch.add(actor.fighter);
  }

  /**
   * What the run says of each built body, for its level: the actors, and their asks in the same
   * order. A body is out from the step it is found out of the fight, before `levels` marks it, and waits
   * from the first asking that finds it waiting.
   */
  private asks(): { actors: DungeonActor[]; asks: LevelAsk[] } {
    const actors = this.actors.filter(actor => actor.fighter);
    return {
      actors,
      asks: actors.map((actor) => {
        const memory = this.state.actors[actor.id]!;
        memory.waits = this.waiting(actor) ? memory.waits ?? this.clock : null;
        return {
          level: actor.fighter!.body.level, side: actor.side, at: actor.feet(),
          // One that lies is out of the fight until it is stirred, as the dead are for good.
          out: actor.alive && !actor.lies ? null : this.clock - (actor.outAt ?? memory.laid ?? this.clock),
          waited: memory.waits === null ? null : this.clock - memory.waits,
          passable: memory.passable,
        };
      }),
    };
  }

  /** Whether `actor` waits: an enemy in the fight that nothing calls away (`Team.waits`), standing or laid at its home. */
  private waiting(actor: DungeonActor): boolean {
    return actor.side === "enemy" && actor.alive && this.foes.waits(actor.id) && (actor.lies || !actor.fighter?.body.down) &&
      distance(actor.feet(), actor.home) < HOME_METRES;
  }

  /** The post `enemy` keeps: his map's, or, where it says nothing of him, where he was placed, facing any way and with nobody. */
  private postOf(enemy: DungeonActor): MemberPost {
    const { id, home, heading } = enemy;
    const post = this.map.posts?.[this.enemies.indexOf(enemy)];
    if (!post) return { at: home, face: null, group: id, does: { kind: "stand" } };
    // One who has been stirred stands from then on.
    const does = post.does.kind === "lie" && !enemy.lies ? { kind: "stand" } as const : post.does;
    return { at: home, face: { x: sin(heading), z: cos(heading) }, group: post.group, does };
  }

  /** `actor`'s body: its character's, holding its loadout (`PreparedDungeonCharacters.bodies`). */
  private specOf(actor: DungeonActor): BodySpec {
    return this.options.prepared.bodies.get(actor.id)!.spec;
  }

  /**
   * A body and mind of each enemy the run may build, made in a world of their own and let go: what a
   * mind derives from its spec and config alone is derived as the run loads, so the run's first foe
   * of a model is built as fast as its next. Where its minds run apart, they are warmed there too
   * (`warmApart`).
   */
  private warm(engine: PhysicsEngine): void {
    const apart = this.options.minds;
    const made = new Map<BodySpec, Set<MindConfig>>();
    const world = createWorld(engine, apart ? { minds: apart } : {});
    try {
      for (const enemy of this.enemies) {
        const spec = this.specOf(enemy);
        const { mind } = enemy;
        let minds = made.get(spec);
        if (!minds) made.set(spec, minds = new Set());
        if (minds.has(mind)) continue;
        minds.add(mind);
        const built = buildBody(spec, world, { position: [0, 0, 0], joints: builtAngles(this.context.catalog, spec, mind) });
        const wiring = { name: "warm", orders: () => STAND_ORDERS, rules: this.rules };
        try {
          if (apart) warmApart(this.context.catalog, built, world, mind, wiring);
          else {
            const body = createMind(this.context.catalog, built, world, mind, wiring);
            body.body.dispose();
          }
        } finally { built.dispose(); }
      }
    } finally { world.dispose(); }
  }

  /**
   * Build an enemy that a party member, or a body going somewhere, has come within `AHEAD_METRES`
   * of stirring (`stirs`), `most` of them, and fix it where it waits: the levels let it go as they
   * let go any fixed body, when it is stirred (`levels`).
   */
  private wake(most = 1): void {
    const { asks } = this.asks();
    let built = 0;
    for (const enemy of this.enemies) {
      if (built >= most) return;
      if (enemy.fighter || !stirs(enemy.home, enemy.side, asks, this.ahead)) continue;
      this.build(enemy);
      // One that lies is laid a little above the floor, and is fixed once it has come to rest.
      enemy.fighter!.body.setLevel(enemy.lies ? "limp" : "fixed");
      built++;
    }
  }

  /**
   * Put each body at its level (`levelsOf`). One found out of the fight, for good, is out from now:
   * its assist is withdrawn, and the rule lets it go limp, so it lies as the blow or the fall left
   * it, wherever its mind had it.
   */
  private levels(): void {
    for (const actor of this.actors) if (actor.fighter && actor.lies && this.stirred(actor)) this.state.actors[actor.id]!.laid = null;
    for (const actor of this.actors) if (actor.fighter && actor.outAt === null && !actor.alive) {
      actor.outAt = this.clock;
      actor.fighter.body.assist.withdraw();
    }
    if (this.map.passable) this.pass();
    const { actors, asks } = this.asks();
    levelsOf(asks, this.rule).forEach((level, i) => actors[i]!.fighter!.body.setLevel(level));
  }

  /**
   * Let everybody through each of the dead whose fall has ended. One who falls among solid ones does not get to his feet: he comes
   * up standing on them, and falls again.
   */
  private pass(): void {
    for (const actor of this.actors) {
      const memory = this.state.actors[actor.id]!;
      if (!actor.fighter || memory.passable || actor.outAt === null || this.clock - actor.outAt < this.rule.settle) continue;
      memory.passable = true;
      for (const segment of actor.fighter.built.segments.values()) segment.body.setPassable();
    }
  }

  /** Whether `actor`, who lies, is stirred now: his team has something for him, he is hurt, or a blow has just wounded somebody by him. */
  private stirred(actor: DungeonActor): boolean {
    if (!this.foes.waits(actor.id) || actor.vitality < 1) return true;
    const at = actor.feet();
    // Those of the last step: a blow is listed as it lands, after the step's planning.
    const since = this.clock - 1.5 * this.world.dt;
    for (let i = this.blows.length - 1; i >= 0 && this.blows[i]!.time > since; i--) {
      const { point: [x, , z] } = this.blows[i]!;
      if (!isClash(this.blows[i]!) && distance(at, { x, z }) < STIRRING_METRES) return true;
    }
    return false;
  }

  /** What the party sees from where its members stand: every member's cells, one set, a cell one member sees not looked at for the next. */
  private sight(from: readonly Point[]): Set<number> {
    const index = this.sightIndex();
    const visible = new Set<number>();
    for (const at of from) reveal(this.map, at, this.explored, 12, index, visible);
    const { seenAt } = this.state;
    if (seenAt) for (const cell of visible) seenAt[cell] = this.clock;
    return visible;
  }

  /** Whether every foe is dead; one nobody knows of keeps nobody in. */
  private get cleared(): boolean {
    return !this.enemies.some(enemy => enemy.alive && enemy.known);
  }

  /** Whether the party goes for the way out by itself: at any time in an expedition, and in a battle once it is won. */
  private get leaving(): boolean {
    return !this.map.battle || this.cleared;
  }

  /** Where the party goes to see more: the edge of what it has explored, or, with none left, where it looked longest ago in a battle. */
  private frontier(from: Point, radius: number): Point | null {
    const { seenAt } = this.state;
    return explorationGoal(this.map, from, this.explored, radius, this.leaving)
      ?? (seenAt ? longestUnseen(this.map, from, this.explored, seenAt, radius) : null);
  }

  /** The party member the camera follows and the page reports: the hero while it stands, then the first companion that does. */
  get leader(): DungeonActor { return this.party.find(member => member.alive) ?? this.hero; }

  /** Which party members the person's commands go to, by id. */
  get selected(): ReadonlySet<string> {
    return new Set(this.party.filter((member) => this.team.report(member.id).selected).map((member) => member.id));
  }

  /** Sends the person's next commands to these party members, or to everybody when `ids` is null. Unknown ids are dropped. */
  select(ids: readonly string[] | null): void {
    this.command({ kind: "select", members: ids ?? this.party.map((member) => member.id) });
  }

  /** The person's command, heard at once and carried out on the members selected. */
  command(command: Command): void { this.team.hear(command, this.partySenses(false)); }

  /** What `actor`'s team says of it (`MemberReport`). */
  report(actor: DungeonActor): MemberReport { return (actor.side === "party" ? this.team : this.foes).report(actor.id); }

  /** What the person is told of the walks they asked of the party, or "". */
  get notice(): string { return this.team.notice; }

  /** The run's part of a step, before the bodies': who is built, each body's level, doors, each team's orders, and the status. */
  private plan(): void {
    if (this.status === "playing") this.wake();
    this.levels();
    if (this.status !== "playing") {
      this.given.clear();
      return;
    }
    this.level.updateDoors({
      actors: this.actors.filter(a => a.fighter && a.alive).map(a => a.feet()),
      cleared: this.cleared,
      leaving: this.map.battle?.leave === "any time" ? this.party.filter(member => {
        const to = member.fighter && member.alive ? this.team.sentTo(member.id) : null;
        return to && pastGate(this.map, to);
      }).map(member => member.feet()) : [],
    });
    const party = this.team.step(this.partySenses(this.clock >= this.nextPerception));
    if (party.looked) this.nextPerception = this.clock + RUN_TIMING.perceive;
    for (const [id, orders] of party.orders) this.given.set(id, orders);
    const foes = this.foes.step(this.sensed(this.enemies, this.party, party.looked, null));
    for (const [id, orders] of foes.orders) this.given.set(id, orders);
    // A recovering party member keeps the run alive; reaching the exit requires an upright body.
    const alive = this.party.filter(member => member.alive);
    if (!alive.length) this.status = "dead";
    else if (alive.some(member => !member.fighter?.body.down && atExit(this.map, member.feet()))) {
      this.status = "won";
    }
  }

  /**
   * The ground as a team of the run knows it (`TeamLevel`): the map's, its doors as they stand, its
   * routes and exit. `look` is what the team's look reveals.
   */
  private ground(look: TeamLevel["look"]): TeamLevel {
    const map = this.map;
    this.world.onLoad(() => {
      this.senses.show();
      this.seeing = null;
      this.level.refresh();
    });
    return {
      objective: map.battle ? "battle" : "escape",
      sees: (from, to, metres) => canSee(map, from, to, metres, this.sightIndex()),
      look,
      fits: (at, radius) => walkable(map, at, radius, true),
      passes: (from, to, radius) => clearSegment(map, from, to, radius, true),
      route: (from, to, radius) => findPath(map, from, to, radius),
      frontier: (from, radius) => this.frontier(from, radius),
      doorway: (from, to, radius) => doorApproach(map, this.level.sensedSolids, from, to, radius),
      open: (door) => map.doors.find((d) => d.id === door)?.open ?? false,
      exit: () => this.leaving ? knownExit(map, this.explored) : null,
    };
  }

  /** What the party senses now, with live movement as its lead. */
  private partySenses(look: boolean): TeamSenses {
    return this.sensed(this.party, this.enemies, look, this.lead);
  }

  /** What a team of `members` is told now: its built members, and every built body of `foes`. */
  private sensed(members: readonly DungeonActor[], foes: readonly DungeonActor[], look: boolean, lead: TeamSenses["lead"]): TeamSenses {
    const built = (actor: DungeonActor) => actor.fighter !== null;
    const known = (actor: DungeonActor) => built(actor) && actor.known;
    return {
      time: this.clock, look, lead,
      members: members.filter(built).map((actor): MemberSense => {
        const report = actor.fighter?.minded.report;
        // What its mind says is read when asked: a mind just made apart is waited for only by a team that reads it.
        return {
          id: actor.id,
          at: actor.feet(),
          fighting: actor.alive,
          held: actor.fixed || actor.lies,
          vitality: actor.vitality,
          radius: actor.radius,
          // An enemy keeps where it was placed. The party sets out from there, and keeps where its person leaves it.
          post: actor.side === "enemy" ? this.postOf(actor) : null,
          get navigation() { return actor.navigation; },
          get gaits() { return report?.gaits ?? null; },
          get heading() { return report?.heading ?? null; },
        };
      }),
      others: foes.filter(known).map((actor): SensedBody => ({
        id: actor.id,
        at: actor.feet(),
        fighting: actor.alive,
        down: actor.fighter!.body.down,
        life: actor.vitality,
      })),
    };
  }

  /** The map's sight index, made again once another door has opened. */
  private sightIndex(): SightIndex {
    let opened = 0;
    for (const door of this.map.doors) if (door.open) opened++;
    if (this.seeing?.opened !== opened) this.seeing = { index: sightIndex(this.map), opened };
    return this.seeing.index;
  }

  /** The run as the last step left it: what `load` puts back. */
  save(): DungeonSave {
    return {
      changes: [...this.changes],
      physics: this.world.physics.save(),
      state: saveState(this.state),
    };
  }

  /**
   * Put the run where `saved` left one of its options, so that the next step is the step that followed
   * the save. It loads a run that has not stepped: the enemies built and the doors opened since the
   * start are built and opened here first, in their order, as the physics is loaded into a world of the same bodies and colliders.
   */
  load(saved: DungeonSave): void {
    if (this.clock > 0) throw new Error("a crypt run is loaded before its first step");
    for (const change of saved.changes.slice(this.changes.length)) {
      if (typeof change === "number") this.level.opened([change]);
      else this.build(this.actors.find((actor) => actor.id === change)!);
    }
    loadWorld(this.world, saved, { root: this.state, senses: this.senses, kept: [] });
  }

  /** `n` steps of the world, each running the run's plan and then every body. */
  step(n = 1): void { this.world.step(n); }

  /** The steps owed after `seconds` of real time, no more than `most` (`World.advance`); none once the run is over. */
  advance(seconds: number, most?: number): number { return this.status === "playing" ? this.world.advance(seconds, most) : 0; }

  dispose(): void { this.lifetime.dispose(); }
}
