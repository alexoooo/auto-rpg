import type { MindMade, MindWiring } from "../catalog/controller.ts";
import { constructionScope } from "../../core/construction.ts";
import type { BuiltBody } from "../../core/bodies/build/build-body.ts";
import { poseAngles } from "../../control/kinematics.ts";
import type { BodySpec } from "../../core/bodies/spec/body.ts";
import type { World } from "../../core/world/world.ts";
import type { MindConfig } from "../catalog/config.ts";
import type { MindReport } from "../report.ts";
import type { Catalog } from "../catalog/catalog.ts";
import { bodyHost } from "./host.ts";
import { mirrorDriven, type Embodying } from "./embodiment.ts";
import { isMindPlace, saidNow, type At, type MindPlace, type MindRecipe, type SaidReport, type Seat } from "./apart.ts";
import { physicalBody, type BodyMemory, type HeldReading, type PhysicalBody } from "./physical-body.ts";
import type { Orders } from "../orders.ts";
import type { Senses } from "../../core/bodies/senses.ts";
import type { SheetLog } from "./sheets.ts";
import { skillOwners, type SkillOwners } from "../../skills/framework/skills.ts";


/**
 * **A body under a mind.** A fight holds one and reads what every kind gives, the body and the
 * memory, and never which kind it is: `kind` is its config's (`MindConfig.kind`), or `replay`
 * for a body played from its order sheets with no mind (`replayedBody`), for a screen to name.
 */
export interface Minded extends MindMade {
  readonly kind: string;
  readonly body: PhysicalBody;
  /** Read the live skill owners for an inspector. */
  readonly owners?: () => SkillOwners | null;
}

/** The posture a body of `spec` is built in under the mind `config` names in `catalog` (`Controller.builtIn`), as a placement's angles (`poseAngles`). */
export function builtAngles(catalog: Catalog, spec: BodySpec, config: MindConfig): Record<string, number[]> {
  return poseAngles(spec, catalog.controllerOf(config).builtIn(spec, config, catalog.partLookup));
}

/**
 * `built` under the mind `config` names, wired to its fight; a config with a fault anywhere in its
 * tree (`treeFaults`) is refused. Given a `log`, its order sheets are written in it (`SheetLog`).
 * The mind is made in one of two places: on its body, in the world's own thread (`mindHere`), or,
 * where the world runs its minds apart (`World.minds`), there (`mindApart`). Either way what it
 * reports (`Minded.report`) is what it said as it was made and then with each answer, before the
 * step's decision, and its menu as it stands.
 */
export function createMind(catalog: Catalog, built: BuiltBody, world: World, config: MindConfig, wiring: MindWiring, log?: SheetLog): Minded {
  const fault = catalog.treeFaults(config)[0];
  if (fault) throw new Error(fault);
  return world.minds ? mindApart(catalog, built, world, world.minds, config, wiring, log) : mindHere(catalog, built, world, config, wiring, log);
}

/** **The memory of a mind that reports**, as its fight saves it: the mind's own (`MindMade.state`), and what it last said, so that a saved or forked body says the same. */
interface SaidState {
  mind: object | null;
  said: SaidReport | null;
}

/**
 * **A mind made on its body**: by its controller in `catalog` (`Controller.create`), through a
 * host of the body (`bodyHost`) that finds only the parts its tree names (`treeLookup`). What it
 * makes is passed on as it is (`MindMade`), with its kind and the body as the fight holds it
 * (`PhysicalBody`).
 * Where it reports, the fight reads what it last said (`saidReport`), and its memory holds that
 * beside the mind's own (`SaidState`).
 */
function mindHere(catalog: Catalog, built: BuiltBody, world: World, config: MindConfig, wiring: MindWiring, log?: SheetLog): Minded {
  const kept: SaidState = { mind: null, said: null };
  let report: MindReport | undefined;
  const { host, taken, dispose } = bodyHost(built, world, wiring, catalog.treeLookup(config), { log, answered: () => { if (report) kept.said = saidNow(report, kept.said); } });
  try {
    const made = catalog.controllerOf(config).create(host, config);
    report = made.report;
    kept.mind = made.state;
    kept.said = report ? saidNow(report, null) : null;
    const said = report ? { state: kept, report: saidReport(() => kept.said!, report) } : {};
    return { ...made, ...said, owners: () => skillOwners(made.skills), kind: config.kind, body: taken() };
  } catch (error) {
    dispose();
    throw error;
  }
}

/**
 * **A mind made apart from the world**, in `place`, on a mirror of its body (`embodyApart`): it
 * has no skills to read here, and its memory is where it runs (`MIND_APART`).
 */
function mindApart(catalog: Catalog, built: BuiltBody, world: World, place: NonNullable<World["minds"]>, config: MindConfig, wiring: MindWiring, log?: SheetLog): Minded {
  if (!isMindPlace(place)) throw new Error("the world's minds run in a place no mind can be seated in");
  const recipe = { config, name: wiring.name, seed: wiring.seed ?? 0, phase: wiring.phase ?? 0, rules: wiring.rules, ...(wiring.experiment ? { experiment: wiring.experiment } : {}) };
  const apart = embodyApart(built, world, place, catalog, recipe, wiring.orders, { senses: wiring.senses, assist: wiring.assist, contactIdentity: wiring.contactIdentity, log });
  return { state: MIND_APART, get report() { return apart.report; }, owners: apart.owners, kind: config.kind,
    body: physicalBody(built, apart.held, world, apart.has, apart.state, apart.dispose) };
}

/** A mind's report read from what it last said (`said`, `saidNow`), and what it shows a person and its menu from `live`, which only a page reads. */
function saidReport(said: () => SaidReport, live: MindReport): MindReport {
  return {
    get engagement() { return live.engagement; }, get prospects() { return said().prospects; }, get heading() { return said().heading; },
    get gaits() { return said().gaits; }, get navigation() { return said().navigation; }, get running() { return said().running; }, get kit() { return said().kit; },
    get actions() { return said().actions; }, get ended() { return said().ended; }, get menu() { return live.menu; },
  };
}

/** What a mind apart keeps in place of its memory: a mind's memory is where it runs, so a body under one is neither saved nor forked. */
class MemoryApart {}
const MIND_APART: object = Object.freeze(new MemoryApart());

/** **A body under a mind apart** (`embodyApart`): the body as its fight holds it, and what its mind last said of itself. */
interface EmbodiedApart {
  owners(): SkillOwners | null;
  readonly held: HeldReading;
  /** Who has the body, as its mind last said (`MindConstruction.has`). */
  has(): string;
  /** What its mind publishes, as it said it with its last answer, its menu asked for when read (`MindReport`). */
  readonly report?: MindReport;
  /** The body's memory: what is kept here, the mind's kept where it runs. */
  readonly state: BodyMemory;
  dispose(): void;
}

/**
 * **Give `built` a mind apart from `world`**, made in `place` from `recipe` read in `catalog`: the
 * world's side of a mind on its mirror (`embody`) whose mind runs where `place`
 * runs it (`MindPlace`). As each step is prepared the body is written to its channel and the mind
 * asked to step, with `orders` as its fight gives them now where they have changed; its command is
 * carried out on the body as the step's controls run, once the mind has made it, and what it says
 * of itself is what it said with that answer (`Seat.said`). Its observers of the physics see each
 * completed interval as the next step's numbers hold it. What it is given and does is the same as
 * on its body, step for step.
 */
function embodyApart(built: BuiltBody, world: World, place: MindPlace, catalog: Catalog, recipe: Omit<MindRecipe, "catalog" | "statics" | "dt">,
  orders: (senses: Senses) => Orders | null, given: Embodying = {}): EmbodiedApart {
  const at = (): At => ({ steps: world.steps, time: world.time });
  // `shown`: what it shows a person was read since its last step was asked, so the next answer says it.
  let seat: Seat | null = null, sent: string | undefined, shown = false;
  const { muscles, help, posed, writer, statics, senses: sense } = mirrorDriven(built, world, place.allocate, { answered: () => seat!.answer(), idle: () => seat!.ask({ kind: "idle", at: at() }) }, given);
  const scope = constructionScope(); scope.own(muscles); let complete = false;
  let thinking: ReturnType<World["prepare"]> | null = null;
  scope.own({ dispose() { try { seat?.ask({ kind: "dispose" }); } finally { thinking?.dispose(); } } });
  try {
  seat = place.seat(catalog, { ...recipe, statics, dt: world.dt }, writer.channel, at());
  thinking = world.prepare(() => {
    if (muscles.level !== "full") return;
    // Its last step answered, what its mind may still decide on is the array of numbers it was asked with, not the one written now (`MirrorWriter.write`).
    seat!.answer();
    writer.write();
    const now = orders(sense()), key = JSON.stringify(now);
    seat!.ask({ kind: "step", at: at(), ...(key === sent ? {} : { orders: now }), ...(shown ? { shown } : {}) });
    sent = key; shown = false;
  });
  const said = () => seat!.said().report;
  const report: MindReport = {
    get engagement() { shown = true; return said()?.engagement ?? null; }, get prospects() { return said()?.prospects ?? null; }, get heading() { return said()?.heading ?? null; },
    get gaits() { return said()?.gaits ?? null; }, get navigation() { return said()?.navigation ?? null; }, get running() { return said()?.running ?? null; }, get kit() { return said()?.kit ?? null; },
    get actions() { return said()?.actions ?? null; }, get ended() { return said()?.ended ?? null; },
    get menu() { return seat!.menu(at()); },
  };
  complete = true;
  return {
    held: { muscles, assist: help.assist, senses: sense }, get report() { return said() ? report : undefined; },
    has: () => seat!.said().has, owners: () => seat!.owners(),
    state: { muscles: muscles.state, assist: help.state, configurations: built.configurations.state, posed, toes: built.toes, strength: built.strength, mind: MIND_APART },
    dispose: scope.dispose,
  };
  } finally { if (!complete) scope.dispose(); }
}

/**
 * Derive in the place `world` runs its minds in (`MindPlace.warm`) what a mind of `config` on
 * `built` derives from its spec and config alone, made as `createMind` would make it there and
 * stepped once on `built` as it stands, waiting for
 * nothing: a fight that builds bodies as it goes warms each kind before it plays. `world` is one
 * of the warming's own.
 */
export function warmApart(catalog: Catalog, built: BuiltBody, world: World, config: MindConfig, wiring: MindWiring): void {
  if (!world.minds || !isMindPlace(world.minds)) throw new Error("a mind is warmed where the world runs its minds apart");
  const place = world.minds, at: At = { steps: world.steps, time: world.time };
  const { muscles, writer, statics } = mirrorDriven(built, world, place.allocate, { answered: () => {}, idle: () => {} },
    { senses: wiring.senses, assist: wiring.assist, contactIdentity: wiring.contactIdentity });
  try { place.warm(catalog, { config, name: wiring.name, seed: wiring.seed ?? 0, phase: wiring.phase ?? 0, rules: wiring.rules, statics, dt: world.dt }, writer.channel, at); }
  finally { muscles.dispose(); }
}
