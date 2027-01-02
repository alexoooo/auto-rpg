import type { PlayerLead } from "../../minds/command/senses.ts";
import { isRefused, type Refused } from "../../core/refusal.ts";
import type { Command } from "../../minds/command/commands.ts";
import type { CommanderConfig } from "../../minds/command/commander.ts";
import { loadEngine } from "../../core/physics/engines.ts";
import type { GroundPoint } from "../../skills/framework/movement.ts";
import { physicalReading, type PhysicalReading } from "../../control/observation.ts";
import { scopedAsync } from "../../core/construction.ts";
import type { BuiltBody } from "../../core/bodies/build/build-body.ts";
import { attachment, type ReadSegment } from "../../core/bodies/read-body.ts";
import type { Vec3 } from "../../core/quantity.ts";
import { aftermathLeft } from "../../game/aftermath.ts";
import type { GameContext } from "../../game/context.ts";
import type { Air } from "../../game/audio/body-sounds.ts";
import { debrisCues, type SoundCue } from "../../game/audio/cues.ts";
import { hearRun } from "../../game/dungeon/hearing.ts";
import { cellKey, type DungeonMap } from "../../game/dungeon/map.ts";
import { DungeonRun, prepareDungeonCharacters, type DungeonActor, type RunFighters, type RunStatus } from "../../game/dungeon/run.ts";
import { fighterReading, type FighterReader, type FighterReading } from "../../game/arena/fighter-readout.ts";
import type { MenuEntry } from "../../skills/framework/menu.ts";
import { inspectedOf, type Inspected } from "./inspection.ts";
import { frameLayout, packFrame, type FramedBody } from "./frame.ts";
import type { Stage, StageRuntime } from "./stage.ts";
import { damageCues } from "./damage-cues.ts";

/**
 * **A Crypt run as its page starts it** (`cryptStage`), plain data: the run's fighters, level, the
 * party's Commander and the person's lead as it stands. The enemies' is the level's.
 */
export interface CryptStart {
  readonly seed: number;
  /** The level, as the page drew it (`runMap`). */
  readonly layout: DungeonMap;
  readonly fighters: RunFighters;
  readonly party: CommanderConfig;
  readonly lead: PlayerLead;
}

/** What a Crypt page tells its run as it plays, each applied before the next step. */
export type CryptInput =
  /** The person's command, heard by the party (`DungeonRun.command`). */
  | { readonly kind: "command"; readonly command: Command }
  /** Which party members the person's next commands go to, every one for null (`DungeonRun.select`). */
  | { readonly kind: "select"; readonly ids: readonly string[] | null }
  /** The person's lead, read every step until the next. */
  | { readonly kind: "lead"; readonly lead: PlayerLead }
  /** The bodies the page's HUD shows: the news carries them (`CryptNews.looked`). */
  | { readonly kind: "look"; readonly bodies: readonly BodyLook[] };

/** A body a page's HUD shows, and whether its choices and its mind are open there. */
export interface BodyLook {
  readonly id: string;
  readonly menu: boolean;
  readonly mind: boolean;
}

/** What a page's HUD shows of a body it looks at: its damage and actions, and what the look opens. */
export interface LookedNews {
  readonly id: string;
  readonly hud: FighterReading;
  readonly menu?: readonly MenuEntry[] | null;
  readonly inspected?: Inspected;
}

/** An input as a run's tape keeps it: applied when the world had taken `step` steps. */
export interface CryptTapeEntry {
  readonly step: number;
  readonly input: CryptInput;
}

/** One body of the run after a step, as the page draws and reports it. */
export interface ActorNews {
  readonly id: string;
  /** Whether its body is built: an enemy's is once the party nears it (`DungeonRun`'s wake). */
  readonly built: boolean;
  readonly alive: boolean;
  readonly limp: boolean;
  readonly fixed: boolean;
  /** Whether it lies at its post, not stirred yet, and whether it is seen to be alive there (`DungeonActor.lies`, `known`). */
  readonly lies: boolean;
  readonly known: boolean;
  /** Whether others go through it (`DungeonActor.passable`). */
  readonly passable: boolean;
  readonly vitality: number;
  /** Where it stands on the ground (`DungeonActor.feet`). */
  readonly feet: GroundPoint;
  /** What its team says of it (`MemberReport`). */
  readonly target: string | null;
  readonly task: string;
  readonly forced: boolean;
  readonly told: boolean;
  readonly going: boolean;
  /** The route its mind walks, where it walks one. */
  readonly route: readonly GroundPoint[] | null;
}

/** **A Crypt run's news after a step**: what its page shows, hears and draws of it. */
export interface CryptNews {
  readonly clock: number;
  readonly status: RunStatus;
  /** When it ended, s of its clock, and whether what follows has been played too (`aftermathLeft`). */
  readonly ended: number | null;
  readonly done: boolean;
  readonly notice: string;
  /** The party member the camera follows (`DungeonRun.leader`), and those selected. */
  readonly leader: string;
  readonly selected: readonly string[];
  /** Every body, in the run's order (`DungeonRun.actors`). */
  readonly actors: readonly ActorNews[];
  /** The doors open, by id. */
  readonly doors: readonly number[];
  /** The cells explored since the last news, by `cellKey`. */
  readonly explored: readonly number[];
  /** The cells the party sees, where they changed since the last news; else null. */
  readonly visible: readonly number[] | null;
  /** What was heard where the party sees since the last news (`hearRun`, `debrisCues`). */
  readonly cues: readonly SoundCue[];
  /** The air of the bodies the party sees now (`RunHearing.airs`). */
  readonly air: readonly Air[];
  /**
   * The bodies the page looks at that are built, as the HUD refreshes them: `LOOKED_HZ` times a
   * second and at once after a look; absent between.
   */
  readonly looked?: readonly LookedNews[];
}

/** A body of a Crypt stage as the page draws it: who it is. */
export interface CryptCard extends Pick<DungeonActor, "id" | "side" | "model"> {
  readonly character: string;
}

/** What a Crypt run is built with beside its start: its stage's runtime, and where what a blow takes off is put. */
interface CryptRuntime extends StageRuntime {
  readonly cues: SoundCue[];
}

/**
 * `start`'s run built as its page plays it, with no look,
 * its minds' data loaded first, using the supplied minds adapter, and the
 * person's lead applied; `cues` is given what a blow takes
 * off where the party sees.
 */
async function buildCryptRun(context: GameContext, start: CryptStart, { cues, minds: makeMinds }: CryptRuntime) {
  const { treeData, loadData } = context.catalog;
  const layout = structuredClone(start.layout);
  // Admitting a fighter asks its Mind, which reads its data.
  const { party, enemies } = start.fighters;
  await loadData([...party, ...enemies].flatMap(({ mind }) => treeData(mind)));
  const prepared = prepareDungeonCharacters(context, layout, start.fighters);
  if (isRefused(prepared)) return prepared;
  return scopedAsync(async (scope) => {
    const minds = scope.own(await makeMinds?.());
    const seen = (point: Vec3) => run.visible.has(cellKey(run.map, { x: point[0], z: point[2] }));
    const builtOf = (id: string): BuiltBody => run.actors.find((actor) => actor.id === id)!.fighter!.built;
    const run: DungeonRun = scope.own(new DungeonRun({ seed: start.seed, layout, prepared, engine: await loadEngine(),
      party: start.party, ...minds ? { minds } : {},
      onBlow: (blow) => { if (seen(blow.point)) cues.push(...debrisCues(blow, builtOf)); } }, context));
    const apply = cryptInput(run);
    apply({ kind: "lead", lead: start.lead });
    return { run, prepared, builtOf, apply, dispose: scope.dispose };
  });
}

/**
 * How `run` takes a page's input, as its stage does before the next step and a replay of its tape
 * does: a command heard, the selection and the lead set.
 */
function cryptInput(run: DungeonRun): (input: CryptInput) => void {
  return (input) => {
    switch (input.kind) {
      case "command":
        run.command(input.command);
        return;
      case "select":
        run.select(input.ids);
        return;
      case "lead":
        run.lead = input.lead;
        return;
      case "look": return;
      default: {
        const never: never = input;
        throw new Error(`unknown input ${JSON.stringify(never)}`);
      }
    }
  };
}

/** How often the news carries the bodies looked at, a second: as the HUD refreshes. */
const LOOKED_HZ = 10;

/** Where a frame puts a body's segment before it is built: at the origin, unturned. */
const UNBUILT = Object.freeze({ pose: Object.freeze({ position: Object.freeze({ x: 0, y: 0, z: 0 }),
  rotation: Object.freeze({ x: 0, y: 0, z: 0, w: 1 }) }) });

/**
 * **A Crypt run's stage**: `start`'s run built by `buildCryptRun`, stepped to the end of its
 * aftermath (`aftermathLeft`), every body in its frames from the first, each segment of an enemy not
 * yet built at the origin (`ActorNews.built`); each step's news is what the Crypt shows
 * (`CryptNews`). The page's input is applied before the next step and kept on the run's tape, so a
 * run a person played replays from its start and its tape.
 */
export async function cryptStage(
  context: GameContext,
  start: CryptStart,
  runtime: StageRuntime = {},
): Promise<Stage<CryptCard, CryptInput> | Refused> {
  return scopedAsync(async (scope) => {
    const cues: SoundCue[] = [];
    const building = await buildCryptRun(context, start, { ...runtime, cues });
    if (isRefused(building)) return building;
    const { run, prepared, builtOf, apply } = scope.own(building);
    const hits = damageCues(() => run.blows, builtOf);
    const hearing = scope.own(hearRun(run, (cue) => { cues.push(cue); }));
    const tape: CryptTapeEntry[] = [];
    const roster = run.actors.map((actor) => ({ id: actor.id,
      segments: prepared.bodies.get(actor.id)!.spec.segments.map((segment) => segment.name),
      card: { id: actor.id, side: actor.side, model: actor.model, character: actor.character.config.character } }));
    const { length } = frameLayout(roster);
    const bodies: FramedBody[] = run.actors.map((actor, k) => {
      const { spec } = prepared.bodies.get(actor.id)!;
      const unbuilt = new Map(spec.segments.map((segment) => [segment.name, { ...UNBUILT, spec: segment }]));
      let reading: (() => PhysicalReading) | null = null;
      let on: ((segment: ReadSegment) => boolean) | null = null;
      const read = () => {
        if (reading) return reading();
        const built = actor.fighter!.built;
        if ([...built.segments.keys()].join() !== roster[k]!.segments.join()) {
          throw new Error(`${actor.id} was built with other segments than its spec names`);
        }
        return (reading = physicalReading(built))();
      };
      return {
        get segments() { return actor.fighter?.built.segments ?? unbuilt; },
        attached: (name) => {
          const built = actor.fighter?.built;
          return !built || (on ??= attachment(built))(built.segments.get(name)!);
        },
        life: () => actor.vitality, down: () => actor.fighter?.body.down ?? false, out: () => !actor.alive,
        centre: () => actor.fighter ? read().centre : { x: actor.home.x, y: 0, z: actor.home.z },
      };
    });
    // Each body's readings from the step it is built, so a blow before a look is no flash after it.
    const readers = new Map<string, FighterReader>();
    let looks: readonly BodyLook[] = [];
    let lookedNow = false;
    const sample = (): void => {
      for (const { id, fighter } of run.actors) {
        if (!fighter) continue;
        let reader = readers.get(id);
        if (!reader) readers.set(id, reader = fighterReading(fighter, () => run.blows));
        reader.sample(run.clock, { actions: looks.some((look) => look.id === id) });
      }
    };
    let ended: number | null = null;
    const done = () => aftermathLeft(ended, run.clock) <= 0;
    let explored = 0;
    let visible: ReadonlySet<number> | null = null;
    const lookedEvery = Math.round(run.world.hz / LOOKED_HZ);
    const looked = (): LookedNews[] => looks.flatMap(({ id, menu, mind }) => {
      const fighter = run.actors.find((actor) => actor.id === id)?.fighter;
      const reader = readers.get(id);
      return !fighter || !reader ? [] : [{
        id,
        hud: reader.read(run.clock),
        ...menu ? { menu: fighter.minded.report?.menu() ?? null } : {},
        ...mind ? { inspected: inspectedOf(fighter) } : {},
      }];
    });
    sample();
    const news = (): CryptNews => {
      const cells = run.explored.size === explored ? [] : [...run.explored].slice(explored);
      explored = run.explored.size;
      const seen = run.visible === visible ? null : [...run.visible];
      visible = run.visible;
      const told = lookedNow;
      lookedNow = false;
      return {
        clock: run.clock, status: run.status, ended, done: done(),
        notice: run.notice, leader: run.leader.id, selected: [...run.selected],
        actors: run.actors.map((actor) => {
          const report = run.report(actor);
          return {
            id: actor.id,
            built: actor.fighter !== null,
            alive: actor.alive,
            limp: actor.fighter ? actor.limp : false,
            fixed: actor.fixed,
            lies: actor.lies,
            known: actor.known,
            passable: actor.passable,
            vitality: actor.vitality,
            feet: actor.feet(),
            target: actor.target?.id ?? null,
            task: report.task,
            forced: report.forced,
            told: report.told,
            going: report.going,
            route: actor.navigation?.route.map((point) => ({ x: point.x, z: point.z })) ?? null,
          };
        }),
        doors: run.map.doors.filter((door) => door.open).map((door) => door.id), explored: cells, visible: seen,
        cues: cues.splice(0), air: hearing.airs(),
        ...told || run.world.steps % lookedEvery === 0 ? { looked: looked() } : {},
      };
    };
    return {
      hz: run.world.hz, roster,
      step() {
        run.step();
        if (run.status !== "playing") ended ??= run.clock;
        sample();
      },
      frame: (into) => packFrame(bodies, into ?? new Float64Array(length), run.world.time, run.world.steps),
      news: () => ({ crypt: news(), hits: hits().filter(cue => run.visible.has(cellKey(run.map, { x: cue.point[0], z: cue.point[2] }))) }),
      over: done,
      input(input) {
        if (input.kind === "look") {
          looks = input.bodies;
          lookedNow = true;
          sample();
          return;
        }
        // A run that has ended takes no more: its tape ends where it did.
        if (run.status !== "playing") return;
        tape.push({ step: run.world.steps, input: structuredClone(input) });
        apply(input);
      },
      tape: () => tape,
      dispose: scope.dispose,
    };
  });
}
