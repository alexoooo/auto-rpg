import type { BodyNumbers, Mirror, MirrorChannel, MirrorStatics } from "../mirror.ts";
import type { MindSurface } from "../catalog/controller.ts";
import type { BodyHost } from "../mind.ts";
import type { Orders } from "../orders.ts";
import type { Catalog } from "../catalog/catalog.ts";
import type { Rulebook } from "../../combat/rulebook.ts";
import type { MenuAsk, MenuEntry } from "../../skills/framework/menu.ts";
import type { MindConfig } from "../catalog/config.ts";
import { skillOwners, type SkillOwners } from "../../skills/framework/skills.ts";
import type { Mind, MindHandle } from "../mind.ts";
import type { Experiment } from "../../control/body.ts";
import type { OwnBody } from "../../core/bodies/own-body.ts";
import { mirrorBody } from "./mirror-channel.ts";
import { answer, think } from "../execution.ts";
import type { MindReport } from "../report.ts";
import { deepFreeze } from "../../core/state.ts";

/**
 * **Minds apart from the world.** A fight's mind may run where the world does not: in another
 * thread, on a mirror of its body (`mirrorBody`), its numbers carried each way on its channel
 * (`MirrorChannel`) and everything else as plain data in order, so that a bout is the same, step for
 * step, wherever its minds run. The world holds a seat of each such mind (`Seat`) in a place
 * (`MindPlace`): it asks the seat to make the mind, to step, to go idle, for its menu, and to go
 * (`SeatAsk`), and reads what the mind says of itself as it is made and with each answer, and its
 * menu when asked (`SeatSays`). Where the minds run, the asks are carried out by a host of seats (`seatHost`), the
 * same code wherever it runs (`mindWorkers`, `src/app/node/minds.ts`, in Node's worker threads).
 */

/**
 * **What a mind apart is made from**, as plain data: its config and the catalog that names it, its
 * fight's grants, what its mirror is told once, and the world's step.
 */
export interface MindRecipe {
  /** The catalog its config is read in, by the name the place knows it by. */
  readonly catalog: string;
  readonly config: MindConfig;
  readonly name: string;
  readonly seed: number;
  readonly phase: number;
  readonly rules: Rulebook;
  readonly experiment?: Experiment;
  readonly statics: MirrorStatics;
  /** The world's step, s. */
  readonly dt: number;
}

/** The world's clock when an ask is made: the steps taken and the time. */
export interface At {
  readonly steps: number;
  readonly time: number
}

/**
 * **What the world asks a seat**, in order: to make its mind from its recipe; to step on the numbers
 * the world has just written, with its orders where they have changed since the last step's, its
 * observers of the physics (`CommandLayers.observe`) first shown the completed interval those
 * numbers hold; to go idle (`Mind.interrupt`); for its menu or skill owners; and to go (`MindHandle.dispose`).
 */
export type SeatAsk =
  | { readonly kind: "make"; readonly recipe: MindRecipe; readonly at: At }
  | { readonly kind: "step"; readonly at: At; readonly orders?: Orders | null }
  | { readonly kind: "idle"; readonly at: At }
  | { readonly kind: "menu"; readonly at: At; readonly asked?: MenuAsk }
  | { readonly kind: "owners" }
  | { readonly kind: "dispose" };

/**
 * What a mind apart keeps in place of its memory: a mind's memory is where it runs, so a body under one is neither saved nor forked.
 */
class MemoryApart {}
export const MIND_APART: object = Object.freeze(new MemoryApart());

/** What a mind publishes of itself but its menu, which is asked for (`MindReport`). */
export type ReportNow = Omit<MindReport, "menu">;

/**
 * **What a seat's mind says of itself**: who has its body (`MindHandle.holder`) and its report, as it was
 * made and then with each answer (`answer`), before the step's decision, so that what the world
 * reads of it never waits on a decision. The HUD phase travels with changed fields. The full engagement is fetched on demand.
 */
export interface SeatSays<Report = Omit<ReportNow, "engagement">> {
  readonly holder: string;
  readonly report: Report | null;
}


/** **Where minds run, the world's side** (`World.minds`). */
export interface MindPlace {
  /** Numbers a channel keeps here and where the minds run alike: memory the two share, or this thread's own. */
  readonly allocate: (length: number) => Float64Array;
  /**
   * A seat for the mind of `recipe` (its catalog given as the catalog itself), on `channel`, whose
   * statics and first numbers the world has written; it is asked to make the mind at `at`.
   */
  seat(catalog: Catalog, recipe: Omit<MindRecipe, "catalog">, channel: MirrorChannel, at: At): Seat;
  /**
   * Make a mind of `recipe` on `channel`, step it once on the numbers there, and let it go,
   * everywhere a seat may run, without waiting: what a mind derives from its spec and config alone,
   * as it is made and as it first thinks, is derived there before a fight needs it.
   */
  warm(catalog: Catalog, recipe: Omit<MindRecipe, "catalog">, channel: MirrorChannel, at: At): void;
  /** Send what has been asked and not yet sent: the world calls it after its preparing hooks (`MindsApart`, `src/core/world/world.ts`). */
  dispatch(): void;
  /** Release this fight's seats and their transport. */
  dispose(): void;
}

/** **A seat**: one mind apart, as the world asks it and hears it. */
export interface Seat {
  /** Ask it `ask`, after every ask before it. */
  ask(ask: SeatAsk): void;
  /**
   * Wait until its last step ask is answered (`answer`), while its mind may still decide.
   */
  answer(): void;
  /** The report for its last applied command, or its initial report before the first command. */
  said(): SeatSays;
  /** Ask it for its menu at `at`, all of it or the choices `asked` asks for, and wait for it. */
  menu(at: At, asked?: MenuAsk): readonly MenuEntry[] | null;
  engagement(): MindReport["engagement"];
  owners(): SkillOwners | null;
}

/**
 * One mind seated where it runs: its mirror, its clock, its orders, its observers, the mind, what
 * its maker made (`made`) and what its controller gives the fight (`surface`).
 */
interface Seated {
  readonly recipe: MindRecipe;
  readonly mirror: Mirror;
  readonly clock: { dt: number; steps: number; time: number };
  readonly orders: { now: Orders | null };
  readonly mind: Mind;
  readonly made: MindHandle;
  readonly surface: MindSurface;
  menu?: readonly MenuEntry[] | null;
  /** Whether its last step's decision is still to come (`think`). */
  deciding: boolean;
}

/**
 * **The host of seats where minds run**: what carries out the world's asks on each mind (`SeatAsk`) and reads what it says (`SeatSays`).
 */
interface SeatHost {
  /**
   * Carry out `ask` for seat `seat`, whose numbers are `channel`'s: a step at a delay as far as its
   * answer (`answer`), its decision left to come before anything else asked of the seat
   * (`decide`).
   */
  handle(seat: number, ask: SeatAsk, channel: MirrorChannel): void;
  /** Carry out seat `seat`'s last step's decision, where it is still to come, under `orders` where they are given only now. */
  decide(seat: number, orders?: Orders | null): void;
  /** What seat `seat`'s mind says as it stands, its menu aside: as it is made, and as each answer leaves it (`SeatSays`). */
  says(seat: number): SeatSays<ReportNow>;
  /** Seat `seat`'s menu as its last ask for it found it, its last step's decision carried out first. */
  menu(seat: number): readonly MenuEntry[] | null;
  owners(seat: number): SkillOwners | null;
}

/** Set `seated`'s clock to `at`. */
const tick = (seated: Seated, at: At) => {
  seated.clock.steps = at.steps;
  seated.clock.time = at.time;
};

/**
 * **A host of seats**, its minds made from the catalogs it is given by name: each made as a fight
 * makes it (`createMind`), but on a mirror of its body read from its channel, its orders those the
 * world sent last, its observers run when the world asks, and its contact labels those its numbers
 * carry.
 */
export function seatHost(catalogs: Readonly<Record<string, Catalog>>): SeatHost {
  const seats = new Map<number, Seated>();
  const seatOf = (seat: number): Seated => {
    const seated = seats.get(seat);
    if (!seated) throw new Error(`no mind is seated at ${seat}`);
    return seated;
  };
  const make = (recipe: MindRecipe, channel: MirrorChannel, at: At): Seated => {
    const catalog = catalogs[recipe.catalog];
    if (!catalog) throw new Error(`no catalog is named ${JSON.stringify(recipe.catalog)} here`);
    const { config, statics } = recipe;
    const spec = statics.spec;
    const mirror = mirrorBody(statics, channel);
    const clock = { dt: recipe.dt, steps: at.steps, time: at.time };
    const orders = { now: null as Orders | null };
    const taking: { made: MindHandle | null } = { made: null };
    const own: OwnBody = {
      spec, dt: recipe.dt, delay: statics.delay, built: mirror.read, muscles: mirror.muscles, assist: mirror.assist,
      first: mirror.senses,
      ...(mirror.contactIdentity ? { contactIdentity: mirror.contactIdentity } : {}),
    };
    const host: BodyHost = Object.freeze({
      spec, parts: catalog.treeLookup(config), seed: recipe.seed, phase: recipe.phase, rules: recipe.rules,
      orders: () => orders.now, ...(recipe.experiment ? { experiment: recipe.experiment } : {}),
      clock: Object.freeze({ dt: clock.dt, get steps() { return clock.steps; }, get time() { return clock.time; } }),
      take<M extends MindHandle>(maker: (body: OwnBody, numbers: BodyNumbers) => M): M {
        if (taking.made) throw new Error("a mind takes its body once");
        const taken = maker(own, { statics, channel });
        taking.made = taken;
        return taken;
      },
    });
    let complete = false;
    try {
      const surface = catalog.controllerOf(config).create(host, config);
      if (!taking.made) throw new Error("the mind took no body");
      complete = true;
      return { recipe, mirror, clock, orders, mind: taking.made.mind, made: taking.made, surface, deciding: false };
    } finally { if (!complete) taking.made?.dispose(); }
  };
  const decide = (seated: Seated | undefined): void => {
    if (!seated?.deciding) return;
    seated.deciding = false;
    think(seated.mind, seated.mirror);
  };
  return {
    decide(seat, orders) {
      const seated = seats.get(seat);
      if (seated && orders !== undefined) seated.orders.now = orders;
      decide(seated);
    },
    handle(seat, ask, channel) {
      decide(seats.get(seat));
      switch (ask.kind) {
        case "make":
          if (seats.has(seat)) throw new Error(`a mind is already seated at ${seat}`);
          seats.set(seat, make(ask.recipe, channel, ask.at));
          return;
        case "step": {
          const seated = seatOf(seat);
          tick(seated, ask.at);
          if (ask.orders !== undefined) seated.orders.now = ask.orders;
          answer(seated.mind, seated.mirror);
          seated.deciding = true;
          return;
        }
        case "idle": {
          const seated = seatOf(seat);
          tick(seated, ask.at);
          seated.mind.interrupt();
          seated.mirror.idle();
          return;
        }
        case "menu": {
          const seated = seatOf(seat);
          tick(seated, ask.at);
          seated.menu = seated.surface.report?.menu(ask.asked) ?? null;
          return;
        }
        case "owners": return;
        case "dispose":
          seatOf(seat).made.dispose();
          seats.delete(seat);
          return;
        default: {
          const never: never = ask;
          throw new Error(`no ask ${JSON.stringify(never)}`);
        }
      }
    },
    says(seat) {
      const { made, surface } = seatOf(seat);
      const report = surface.report;
      return { holder: made.holder(), report: report ? reportNow(report) : null };
    },
    owners: (seat) => skillOwners(seatOf(seat).surface.skills),
    menu(seat) {
      const seated = seatOf(seat);
      decide(seated);
      const menu = seated.menu ?? null;
      delete seated.menu;
      return menu;
    },
  };
}

/** What a mind says of itself with each answer: its report but its menu and what it shows a person (`MindReport.engagement`). */
export type SaidReport = Omit<ReportNow, "engagement" | "phase">;

/** The fields of what a mind says (`SaidReport`), in `reportNow`'s order. */
export const SAID_FIELDS: readonly (keyof SaidReport)[] =
  Object.freeze(["focus", "prospects", "heading", "gaits", "navigation", "running", "kit", "actions", "ended"]);

/**
 * **What `report` says now**, beside what it said last, `previous`: each field whose value is not
 * the one `previous` holds, deep-frozen as it is taken (`deepFreeze`), and the rest as they were;
 * `previous` itself where no field is new. A report's owners replace a value as it changes and
 * never write into one (`MindReport`), so a field compared by identity is compared whole, and an
 * owner that wrote into a value said would throw where it wrote. A loaded state's values are new
 * objects (`loadState`), taken and frozen again as they are next said.
 */
export function saidNow(report: SaidReport, previous: SaidReport | null): SaidReport {
  let said: Record<string, unknown> | null = previous ? null : {};
  for (let i = 0; i < SAID_FIELDS.length; i++) {
    const key = SAID_FIELDS[i]!;
    const value = report[key];
    if (previous && Object.is(value, previous[key])) continue;
    said ??= { ...previous };
    said[key] = deepFreeze(value);
  }
  return (said ?? previous) as SaidReport;
}

/** What `report` says now, its menu aside (`ReportNow`), each field read once. */
export const reportNow = (report: MindReport): ReportNow => ({
  phase: report.phase,
  engagement: report.engagement,
  focus: report.focus,
  prospects: report.prospects,
  heading: report.heading,
  gaits: report.gaits,
  navigation: report.navigation,
  running: report.running,
  kit: report.kit,
  actions: report.actions,
  ended: report.ended,
});

/** The name `catalogs` knows `catalog` by. */
export function catalogName(catalogs: Readonly<Record<string, Catalog>>, catalog: Catalog): string {
  for (const [name, one] of Object.entries(catalogs)) if (one === catalog) return name;
  throw new Error("a mind apart is made from a catalog its place knows by name");
}

/** Whether the place a world's minds run in (`World.minds`) is one this core seats minds in. */
export const isMindPlace = (minds: { dispatch(): void }): minds is MindPlace => typeof (minds as Partial<MindPlace>).seat === "function";
