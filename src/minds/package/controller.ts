import { loadedData } from "../../core/data/store.ts";
import type { BodySpec } from "../../core/bodies/spec/body.ts";
import type { BodyControl } from "../../core/bodies/body-control.ts";
import { isRefused } from "../../core/refusal.ts";
import { controller, NO_POSTURE, type Controller, type MindSurface } from "../catalog/controller.ts";
import type { MindConfig } from "../catalog/config.ts";
import type { BodyHost, Mind, MindHandle } from "../mind.ts";
import type { BodyNumbers } from "../mirror.ts";
import type { MindReport } from "../report.ts";
import { MIND_APART, type At } from "../seat/apart.ts";
import { commandReader, type CommandReader } from "../seat/mirror-channel.ts";
import { described, describedRules } from "./described.ts";
import {
  type Met, type PackageCheck, type Package, type PackageFighter, type PackageProgram, type PackageSays, type PackageSetting,
  type PackageSettings,
} from "./format.ts";
import { heldSettings } from "./settings.ts";

declare module "../../core/data/store.ts" {
  interface DataOf {
    /** Each AI's file, by its name: `package@<file>`. */
    readonly package: Package;
  }
}

/** **A Mind that is a file** (`PackageProgram`): `file` its name, and `settings` what a player set of it. */
export interface PackageConfig {
  readonly kind: "package";
  /** The first 16 digits of the SHA-256 of the file's bytes: one name is one AI for good. */
  readonly file: string;
  readonly settings: PackageSettings;
}

/** The kind of a Mind that is a file. */
export const PACKAGE = "package";

/** Whether `mind` is an AI from a file. */
export const isPackage = (mind: MindConfig): mind is PackageConfig => mind.kind === PACKAGE;

/** The data key of the AI's file called `file`. */
export const packageKey = (file: string): `package@${string}` => `package@${file}`;

/** The AI whose file is called `file`, where it is loaded; null where it is not. */
export const packageOf = (file: string): Package | null => loadedData<"package">(packageKey(file));

/** What `program` lets a player set for a body of `spec`. */
const offeredBy = (program: PackageProgram, spec: BodySpec): readonly PackageSetting[] => program.settings?.(described(spec)) ?? [];

/** What a player may set of the AI `config` names, for a body of `spec`; nothing where its file is not loaded. */
export function packageSettings(spec: BodySpec, { file }: PackageConfig): readonly PackageSetting[] {
  const found = packageOf(file);
  return found ? offeredBy(found.program, spec) : [];
}

/** Whether the AI `config` names can play a body of `spec`, as the AI says (`PackageProgram.check`), or why there is nothing to ask. */
export function packageCheck(spec: BodySpec, { file, settings }: PackageConfig): PackageCheck {
  if (file === "") return { refused: "no AI is chosen" };
  const found = packageOf(file);
  if (!found) return { refused: `the AI ${file} is not here: add its file` };
  return found.program.check(described(spec), heldSettings(offeredBy(found.program, spec), settings));
}

/** What `says` leaves out is what a Mind that says nothing of it reports. */
const reportOf = (says: () => PackageSays): MindReport => ({
  get phase() { return says().doing ?? null; },
  get focus() { return says().focus ?? null; },
  engagement: null,
  prospects: null,
  get heading() { return says().heading ?? null; },
  get gaits() { return says().gaits ?? null; },
  get navigation() { return says().navigation ?? null; },
  running: null,
  kit: null,
  actions: null,
  ended: null,
  menu: () => null,
});

/**
 * **One body's Mind whose thinking is a file's**: it hands each call on, and copies the command the file wrote into its body's
 * control. The file's memory is its own, so a body under one is neither saved nor forked (`MIND_APART`).
 */
class PackageMind implements Mind {
  readonly state = MIND_APART;
  private readonly host: BodyHost;
  private readonly channel: BodyNumbers["channel"];
  private readonly fighter: PackageFighter;
  /** The file's own command, and how it is read. */
  private readonly outbound: Float64Array;
  private readonly read: CommandReader;
  /** How much of what the world has told the file has heard. The seat's own count is moved before the file is asked. */
  private heard = 0;
  /** What the file said as its Mind was made, and then with each command. */
  said: PackageSays;

  constructor(host: BodyHost, { statics, channel }: BodyNumbers, program: PackageProgram, settings: PackageSettings) {
    this.host = host;
    this.channel = channel;
    this.outbound = new Float64Array(channel.outbound.length);
    this.read = commandReader(statics);
    const { spec, ...told } = statics;
    this.fighter = program.start({
      body: described(spec), settings: heldSettings(offeredBy(program, spec), settings),
      seed: host.seed, phase: host.phase, rules: describedRules(host.rules),
      dt: host.clock.dt, statics: told, at: this.now(), met: this.met(), inbound: channel.inbound, outbound: this.outbound,
    });
    this.said = this.fighter.says();
  }

  act(control: BodyControl): void {
    this.fighter.act(this.now(), this.channel.inbound, this.met());
    this.read(this.outbound, control);
    this.said = this.fighter.says();
  }

  /** The orders are asked for here, once the senses are fresh. */
  think(senses: Parameters<Mind["think"]>[0]): void {
    this.fighter.think(this.host.orders(senses));
  }

  interrupt(): void {
    this.fighter.idle(this.now());
    this.said = this.fighter.says();
  }

  end(): void {
    this.fighter.end();
  }

  private now(): At {
    const { steps, time } = this.host.clock;
    return { steps, time };
  }

  /** What the world has met since the file was last told. */
  private met(): readonly Met[] {
    const { told } = this.channel;
    if (this.heard === told.length) return [];
    const met = told.slice(this.heard).map((one): Met => one.kind === "other" ? { ...one, spec: described(one.spec) } : one);
    this.heard = told.length;
    return met;
  }
}

/** Every part of `spec` it could strike with, and every part that holds something. */
const limbsOf = (spec: BodySpec): readonly string[] =>
  [...(spec.effectors ?? []).map(({ segment }) => segment), ...(spec.held ?? []).map(({ segment }) => segment)];

/**
 * **The kind of Mind that is a file**: everything the game asks of a Mind is asked of the file. Whether it can attack, and has a use
 * for what its body holds, is the file's to answer in its one yes: the game cannot see what it strikes with.
 */
export const PACKAGE_MIND: Controller = controller<PackageConfig>({
  role: "mind", label: "AI from a file", fields: [], slots: [], offered: false,
  defaults: Object.freeze({ kind: PACKAGE, file: "", settings: Object.freeze({}) }),
  keys: { kind: true, file: true, settings: true },
  reads: ({ file }) => file === "" ? [] : [packageKey(file)],
  fits(spec, config) {
    const check = packageCheck(spec, config);
    return isRefused(check) ? check.refused : null;
  },
  faults: ({ file, settings }) => {
    if (typeof file !== "string") return ["file: the name of an AI's file is text"];
    const plain = settings !== null && typeof settings === "object" && !Array.isArray(settings)
      && Object.values(settings).every((value) => ["boolean", "number", "string"].includes(typeof value));
    return plain ? [] : ["settings: each is yes or no, a number or text"];
  },
  strikes: limbsOf,
  builtIn(spec, config) {
    const check = packageCheck(spec, config);
    return isRefused(check) ? NO_POSTURE : check.posture;
  },
  obeys: ({ file }) => packageOf(file)?.about.obeys ?? false,
  create(host, { file, settings }): MindSurface {
    const found = packageOf(file);
    if (!found) throw new Error(`the AI ${file} is not loaded`);
    if (host.experiment) throw new Error("an experiment sets a Mind's command layers, and an AI from a file has its own");
    const { mind } = host.take((_own, numbers): MindHandle<PackageMind> => {
      const made = new PackageMind(host, numbers, found.program, settings);
      return { mind: made, name: PACKAGE, holder: () => made.said.holder ?? PACKAGE, dispose: () => made.end() };
    });
    return { state: MIND_APART, report: reportOf(() => mind.said) };
  },
});
