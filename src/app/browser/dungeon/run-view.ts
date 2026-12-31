import type { Scene } from "@babylonjs/core/scene.js";
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh.js";
import { LOOKS, wornBy } from "../../../game/appearance/models.ts";
import type { Command } from "../../../minds/command/commands.ts";
import type { MindConfig } from "../../../minds/catalog/config.ts";
import type { BodyModel } from "../../../core/bodies/models.ts";
import type { BodySpec } from "../../../core/bodies/spec/body.ts";
import { DrawnFighter } from "../render/drawn-fighter.ts";
import type { ContactShade } from "../render/contact-shade.ts";
import type { Dresser } from "../render/dress.ts";
import { LIFE_BAR, LifeBars } from "../render/life-bars.ts";
import type { Between, WorldLink } from "../worker/client.ts";
import type { ActorNews, BodyLook, CryptCard, CryptNews, LookedNews } from "../../worker/crypt-stage.ts";
import { BODY_HEAD } from "../../worker/frame.ts";
import { CAMERA_PITCH } from "../../../game/dungeon/bearing.ts";
import type { PlayerLead } from "../../../game/player-input.ts";
import { cellKey, distance, pastGate, type DungeonMap, type Point } from "../../../game/dungeon/map.ts";
import { actorName, HERO_ID, type PreparedDungeonCharacters, type RunStatus } from "../../../game/dungeon/run.ts";
import { FadedBodies } from "../render/faded.ts";
import { idleOf, type Idle } from "./idle.ts";
import type { DungeonSurfaces } from "./stone.ts";
import { buildDungeonWorld, type DungeonWorld } from "./world.ts";
import { damageFlashes, type DamageFlashes } from "../render/damage-flashes.ts";

/**
 * A body of a run as its page draws it: who it is, its spec and mind as the worker built it, its
 * puppet once built, and the latest news of it.
 */
export interface ViewActor {
  readonly id: string;
  readonly name: string;
  readonly model: BodyModel;
  readonly character: string;
  readonly side: "party" | "enemy";
  readonly spec: BodySpec;
  readonly mind: MindConfig;
  /** Where it is in a frame (`WorldLink.offsets`). */
  readonly offset: number;
  /** What the run last said of it. */
  news: ActorNews;
  /** Its body drawn, once the run has built it; posed from the frames. */
  drawn: DrawnFighter | null;
  /** Lays on it, once posed, the small movements of one who stands held (`idleOf`). */
  idle: Idle | null;
  /** When it was first drawn as one that others go through (`FadedBodies`), s on the frames' clock; null before that. */
  fadedAt: number | null;
  /** What is drawn of it, shown while it is in sight, and picked to select or lock it. */
  meshes: readonly AbstractMesh[];
  /** Whether it stands in the fight, as far as anybody knows: one taken for dead does not. */
  readonly alive: boolean;
  readonly vitality: number;
  /** Where it stands on the ground: where its centre is drawn while it stands, else where the run says. */
  feet(): Point;
}

/** Each side's colour, on its life bars and in the HUD. */
export const TEAM_COLOURS = Object.freeze({ party: "#74e1b5", enemy: "#ff7768" });

/** Whether a frame holds a body at `offset` not yet built: its first segment at the origin, unturned (`cryptStage`). */
const unbuilt = (frame: Float64Array, offset: number): boolean => {
  const at = offset + BODY_HEAD;
  return frame[at] === 0 && frame[at + 1] === 0 && frame[at + 2] === 0 && frame[at + 6] === 1;
};

/**
 * **A Crypt run as its page holds it**, its world in a worker (`cryptStage`): the level drawn with
 * no colliders, each body a puppet from the run's first news that it is built, and what the run
 * last said (`CryptNews`): what the party has explored and sees, the doors open, the status, the
 * selection and the notice. Commands and selection go to the run as input; live movement
 * (`PlayerLead`) is sent when it changes (`send`).
 */
export class RunView {
  readonly map: DungeonMap;
  /** The level drawn: its floor, walls and doors, with no colliders. */
  readonly level: DungeonWorld;
  readonly actors: ViewActor[];
  readonly hero: ViewActor;
  /** The bodies one person orders: the hero first, then the companions. */
  readonly party: ViewActor[];
  readonly enemies: ViewActor[];
  /** How many foes the party knows of still live. */
  get foesLeft(): number { return this.enemies.filter(enemy => enemy.alive).length; }
  readonly explored = new Set<number>();
  visible: ReadonlySet<number> = new Set();
  status: RunStatus = "playing";
  /** The run's clock, s. */
  clock = 0;
  /** What the person is told of the walks they asked of the party, or "". */
  notice = "";
  /** Which party members the person's commands go to, by id. */
  selected: ReadonlySet<string> = new Set();
  /** The bodies the page looks at (`look`), by id, as the run last said. */
  looked: ReadonlyMap<string, LookedNews> = new Map();
  /** Why the run's worker failed, or null while it has not. */
  fault: string | null = null;
  /** The camera's elevation and the unit step on the ground toward it, which the cut-away and the keys follow. The page sets them. */
  pitch = CAMERA_PITCH;
  toward: Point;
  /** Live movement sent to the worker in world coordinates. */
  lead: PlayerLead = { keys: null, walk: false };
  private leaderId = HERO_ID;
  /** The look last sent. */
  private sentLook = "[]";
  private running = false;
  private disposed = false;
  /** The lead last sent. */
  private sentLead: string;
  private readonly link: WorldLink<CryptCard>;
  private readonly scene: Scene;
  private readonly built: (actor: ViewActor) => void;
  private readonly shade: ContactShade;
  private readonly dresser: (card: CryptCard) => Dresser;
  private readonly flashes: DamageFlashes;
  private readonly faded = new FadedBodies();
  private readonly bars: LifeBars;

  /**
   * The run `link` steps, on `map` drawn with `visuals`, its fighters as `prepared`, each dressed by its `dresser` with
   * the page's `shade` under it, its lead `lead` as the run was started with it; `built` is given each body
   * as it is drawn.
   */
  constructor(scene: Scene, link: WorldLink<CryptCard>, options: {
    readonly map: DungeonMap; readonly visuals: DungeonSurfaces; readonly prepared: PreparedDungeonCharacters;
    readonly shade: ContactShade; readonly dresser: (card: CryptCard) => Dresser; readonly lead: PlayerLead; readonly toward: Point;
    readonly built: (actor: ViewActor) => void;
  }) {
    this.scene = scene;
    this.bars = new LifeBars(scene, LIFE_BAR.crowd);
    this.link = link;
    this.built = options.built;
    this.shade = options.shade;
    this.dresser = options.dresser;
    this.flashes = damageFlashes(scene, new Map(link.roster.map(({ id, card }) => [id, LOOKS[card.model].tint])));
    this.map = options.map;
    this.level = buildDungeonWorld(scene, this.map, options.visuals);
    this.lead = options.lead;
    this.toward = { ...options.toward };
    this.sentLead = JSON.stringify(options.lead);
    const { bodies, participants } = options.prepared;
    this.actors = link.roster.map(({ card }, k): ViewActor => {
      const actor: ViewActor = {
        id: card.id, name: actorName(card.character), model: card.model, character: card.character, side: card.side,
        spec: bodies.get(card.id)!.spec, mind: participants.find(({ id }) => id === card.id)!.fighter.mind, offset: link.offsets[k]!,
        news: {
          id: card.id,
          built: false,
          alive: true,
          limp: false,
          fixed: false,
          lies: false,
          known: true,
          passable: false,
          vitality: 1,
          feet: { x: 0, z: 0 },
          target: null,
          task: "",
          forced: false,
          route: null,
        },
        drawn: null, idle: null, fadedAt: null, meshes: [],
        get alive() { return this.news.alive && this.news.known; },
        get vitality() { return this.news.vitality; },
        feet() {
          const { limp, lies, feet } = this.news;
          return this.drawn && !limp && !lies ? { x: this.drawn.centre.x, z: this.drawn.centre.z } : feet;
        },
      };
      return actor;
    });
    this.hero = this.actors.find((actor) => actor.id === HERO_ID)!;
    this.party = [this.hero, ...this.actors.filter((actor) => actor.side === "party" && actor !== this.hero)];
    this.enemies = this.actors.filter((actor) => actor.side === "enemy");
    link.listen({ news: (news) => {
      if (this.disposed) return;
      this.flashes.add(news.hits ?? []);
      if (news.crypt) this.hear(news.crypt);
    },
      fault: (message) => {
        this.fault = message;
        console.error(`The crypt's world failed: ${message}`);
      } });
  }

  /** The party member the camera follows: the hero while it stands, then the first companion that does. */
  get leader(): ViewActor { return this.actors.find((actor) => actor.id === this.leaderId) ?? this.hero; }

  /** The body `actor` fights (`DungeonActor.target`); null when none. */
  targetOf(actor: ViewActor): ViewActor | null {
    const id = actor.news.target;
    return id === null ? null : this.actors.find((other) => other.id === id) ?? null;
  }

  /** Take the run's news: the bodies built since are drawn, each as its puppet is made. */
  private hear(news: CryptNews): void {
    if (this.disposed) return;
    this.clock = news.clock;
    this.status = news.status;
    this.notice = news.notice;
    this.leaderId = news.leader;
    this.selected = new Set(news.selected);
    for (const cell of news.explored) this.explored.add(cell);
    if (news.visible) this.visible = new Set(news.visible);
    this.level.opened(news.doors);
    if (news.looked) this.looked = new Map(news.looked.map((said) => [said.id, said]));
    news.actors.forEach((said, k) => {
      const actor = this.actors[k]!;
      actor.news = said;
      if (!said.built || actor.drawn) return;
      const { segments, card } = this.link.roster[k]!;
      actor.drawn = new DrawnFighter({ scene: this.scene, shade: this.shade, bars: this.bars }, {
        spec: actor.spec, segments, offset: actor.offset, newest: this.link.newest,
        dress: this.dresser(card), wears: wornBy(card.character, k), colour: TEAM_COLOURS[actor.side], tint: LOOKS[actor.model].tint,
        life: () => actor.alive && this.shown(actor) ? actor.vitality : 0,
      });
      actor.idle = idleOf(actor.drawn.puppet, k);
      actor.meshes = actor.drawn.meshes;
      if (this.map.passable) this.faded.prepare(actor.meshes);
      this.built(actor);
    });
  }

  /** Pose every body built between `at`'s two frames; one built after either is posed as the newest frame has it. */
  pose(at: Between): void {
    const time = at.from[0]! + (at.to[0]! - at.from[0]!) * at.share;
    this.flashes.update(time);
    const newest = this.link.newest;
    for (const actor of this.actors) {
      if (!actor.drawn) continue;
      const between = unbuilt(at.from, actor.offset) || unbuilt(at.to, actor.offset) ? { from: newest, to: newest, share: 1 } : at;
      actor.drawn.pose(between);
      actor.idle?.(actor.alive && actor.news.fixed && !actor.news.lies, time);
      if (actor.news.passable) this.faded.show(actor.meshes, time - (actor.fadedAt ??= time));
    }
  }

  /** Draws every body as one that others go through, where they will, until the answer puts them back (`FadedBodies.rehearse`). */
  rehearse(): () => void {
    return this.faded.rehearse(this.map.passable ? this.actors.flatMap(({ meshes }) => meshes) : []);
  }

  /** Run the world in real time, the lead as it stands sent first, or hold it; told only where it changes. */
  play(running: boolean): void {
    if (running === this.running) return;
    this.running = running;
    if (running) this.send();
    this.link.run(running);
  }

  /** The frames to draw between at `now`, ms on `performance.now()`'s clock (`WorldLink.between`). */
  between(now: number): Between { return this.link.between(now); }

  /** The steps the worker has sent since the last call, its time for them, ms, and the steps drawn (`WorldLink.received`). */
  received(): ReturnType<WorldLink["received"]> { return this.link.received(); }

  /** How fast the world plays: world seconds a real second, 1 in real time. */
  get speed(): number { return this.link.newest[2]!; }

  /**
   * Sends the person's next commands to these party members, or to everybody when `ids` is null,
   * after the current lead; the selection shows so until the run says otherwise.
   */
  select(ids: readonly string[] | null): void {
    this.send();
    const chosen = ids === null
      ? this.party.map((member) => member.id)
      : ids.filter((id) => this.party.some((member) => member.id === id));
    this.selected = new Set(chosen);
    this.link.input({ kind: "select", ids });
  }

  /** The person's command, sent to the run after the current lead. */
  command(command: Command): void {
    this.send();
    this.link.input({ kind: "command", command });
  }

  /** Asks the news to carry `bodies` (`looked`), told only where they change. */
  look(bodies: readonly BodyLook[]): void {
    const text = JSON.stringify(bodies);
    if (text === this.sentLook) return;
    this.sentLook = text;
    this.link.input({ kind: "look", bodies });
  }

  /** Send the lead when it changes. */
  send(): void {
    const lead = this.lead;
    const text = JSON.stringify(lead);
    if (text !== this.sentLead) {
      this.sentLead = text;
      this.link.input({ kind: "lead", lead });
    }
  }

  /** Whether the party sees `actor`: always one of its own. */
  shown(actor: ViewActor): boolean {
    return actor.side === "party" || this.visible.has(cellKey(this.map, actor.feet()));
  }

  /** The fog from what the party sees and has seen, and each body shown where the party sees it. */
  present(): void {
    this.level.present(this.visible, this.explored, this.leader.feet(), this.pitch, this.toward);
    for (const actor of this.actors) {
      const shown = this.shown(actor);
      for (const mesh of actor.meshes) mesh.isVisible = shown;
    }
  }

  /**
   * Shows every body, seen by the party or not, until `present`: for a loading screen, as a body whose shaders are not made yet
   * comes into sight without its clothes.
   */
  reveal(): void {
    for (const { meshes } of this.actors) for (const mesh of meshes) mesh.isVisible = true;
  }

  /** Whether the party sees an enemy that stands. */
  get foeInSight(): boolean { return this.enemies.some((actor) => actor.alive && this.shown(actor)); }

  /** The enemy standing in sight whose body this mesh belongs to, or null: a click on one attacks it. */
  targetAt(mesh: AbstractMesh): ViewActor | null {
    return this.enemies.find((actor) => actor.drawn && actor.alive && actor.meshes.includes(mesh) && this.shown(actor)) ?? null;
  }

  /**
   * Where a click sends the party that is on the gate of a level it may leave at any time (`mesh`), or on the ground (`at`) past it,
   * once somebody has seen the gate: out by it. Null for any other click.
   */
  wayOut(mesh: AbstractMesh | null, at: Point | null): Point | null {
    const { map, explored, level } = this;
    if (map.battle?.leave !== "any time" || !level.gate.some(leaf => leaf === mesh) && !(at && pastGate(map, at))) return null;
    const { point } = map.doors[map.battle.exitDoor]!;
    return [...explored].some(key => distance({ x: key % map.size, z: Math.floor(key / map.size) }, point) < 2) ? { ...map.exit } : null;
  }

  /** The party member whose body this mesh belongs to, standing, or null: a click on one selects it. */
  memberAt(mesh: AbstractMesh): ViewActor | null {
    return this.party.find((actor) => actor.alive && actor.meshes.includes(mesh)) ?? null;
  }

  /** The worker, the puppets and the level. */
  dispose(): void {
    this.disposed = true;
    this.link.dispose();
    this.flashes.dispose();
    this.bars.dispose();
    for (const actor of this.actors) actor.drawn?.dispose();
    this.faded.dispose();
    this.level.dispose();
  }
}
