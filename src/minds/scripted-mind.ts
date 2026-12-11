import { scoped } from "../core/construction.ts";
import type { Body, BodyCommand, BodyView, LayerOptions } from "../control/body.ts";
import type { BodyControl } from "../core/bodies/body-control.ts";
import type { Clock } from "../core/world/clock.ts";
import type { OwnBody } from "../core/bodies/own-body.ts";
import type { Senses } from "../core/bodies/senses.ts";
import { CommandingMind, commandingHandle, type Commanding } from "./commanding-mind.ts";
import { CommandLayers } from "./motor-layers.ts";
import type { Mind, MindHandle } from "./mind.ts";

/** A computation that can take a body from its host. */
interface SubMind extends Mind {
  wants(senses: Senses): boolean;
  begin(): void;
  holds?(): boolean;
  end(): void;
}

/** A sub-mind may observe completed physics through its host's ordered listeners. */
export type SubMindMaker = (own: OwnBody, view: BodyView, clock: Clock, afterPhysics: Body["afterPhysics"]) => MindHandle<SubMind>;

/**
 * **A driver in two parts**: what it decides on the view as sensed (`decide`), and the command it
 * carries the decision out with on the body as it is (`carry`, null to keep the command). It
 * decides in `think` and carries out the due decision in `act`, on a view whose body is current
 * and whose senses are those the last decision read.
 */
export interface SplitDriver<T> {
  /** All memory carried between decisions, saved under the scripted Mind it is registered with. */
  readonly state: object;
  decide(view: BodyView, dt: number): T;
  carry(view: BodyView, decision: T, dt: number): BodyCommand | null;
}

/** A driver that remembers nothing and decides its command whole: the command for this step, or null to keep the last. */
type CommandDriver = (view: BodyView, dt: number) => BodyCommand | null;

/**
 * What drives a scripted body: given the view and the step, the command for this step, or null to
 * keep the last (after a sub-mind had the body, the last is its posture alone). The body keeps the
 * command's goals in its state, and a load writes into whatever of a state is not frozen. So a
 * command, and whatever it holds, is made for the step, or frozen (`deepFreeze`), or part of a
 * state saved and loaded with the body's, as the skills' is (`Skills.state`).
 * A function driver is stateless and decides its command whole; a driver that remembers between
 * steps is a `SplitDriver` and supplies its `state`.
 */
type BodyDriver = CommandDriver | SplitDriver<unknown>;

/** `decide` as a driver in two parts: it carries out the command it decided, as it decided it. */
function wholeCommandDriver(decide: CommandDriver): SplitDriver<BodyCommand | null> {
  return { state: {}, decide, carry: (_view, command) => command };
}

/**
 * What a driver is told when its work under way is over: a sub-mind took the body, the body was
 * left to nobody, or another driver replaced it.
 */
type Discard = (view: BodyView, reason: "takeover" | "idle" | "replaced") => void;

/** Who has a scripted body where no sub-mind does: its driver, or nobody. A sub-mind is named by its index. */
const HOST = -1;
const NOBODY = -2;

/** What a scripted Mind remembers beside its layers' memory. While anyone but its driver has the body, `idle` is true. */
interface ScriptedState extends Commanding {
  /** The registered driver's memory, its skills' with it. Null while no driver is registered. */
  driver: object | null;
  /** Who has the body: a sub-mind's index, `HOST` or `NOBODY`. */
  has: number;
  /** Each sub-mind's memory, in rank order. */
  readonly subs: readonly object[];
}

/**
 * A Mind whose deciding is a driver registered from outside (`drive`): a test's, a study's or a
 * task's. Its sub-minds, in rank order, may take the body from the driver. A sub-mind takes it
 * between the senses being read and the driver thinking, so this class decides who has the
 * step's turn (`thinkTurn`, `actTurn`): the driver, a sub-mind or nobody.
 */
export class ScriptedMind extends CommandingMind<unknown> {
  readonly state: ScriptedState;
  private readonly subs: readonly MindHandle<SubMind>[];
  // The driver registered now, and what to tell it when its work is over. A driver is code and is
  // registered again on every build, so it is no memory: what it remembers is `state.driver`.
  private driver: SplitDriver<unknown> | null = null;
  private discard: Discard | undefined = undefined;

  constructor(layers: CommandLayers<unknown>, subs: readonly MindHandle<SubMind>[]) {
    super(layers);
    this.subs = subs;
    this.state = { layers: layers.state, idle: false, driver: null, has: HOST, subs: subs.map((sub) => sub.mind.state) };
  }

  /**
   * Registers what drives the body each control step. Null registers nothing, and the body keeps
   * its command. A driver replaced has its decisions not yet carried out dropped.
   * `discard` is called when the driver's work under way is over (`Discard`).
   */
  drive(next: BodyDriver | null, discard?: Discard): void {
    const split = typeof next === "function" ? wholeCommandDriver(next) : next;
    if (this.driver && split?.decide !== this.driver.decide) {
      this.discard?.(this.layers.view, "replaced");
      this.layers.dropDecisions();
    }
    this.driver = split;
    this.state.driver = split === null ? null : split.state;
    this.discard = discard;
  }

  /** The name of whoever has the body: a sub-mind's, its own while the driver has it, or `"nobody"`. */
  override holder(): string {
    const { has } = this.state;
    if (has === NOBODY) return "nobody";
    if (has === HOST) return this.name;
    return this.subs[has]!.name;
  }

  protected override thinkTurn(senses: Senses): void {
    const { state, subs } = this;
    // A sub-mind that holds the body keeps it while it still wants it; else the first in rank that wants it has it, else the driver.
    const current = state.has >= 0 ? subs[state.has]!.mind : null;
    const holder = current?.holds && current.wants(senses) && current.holds() ? state.has : -1;
    const want = holder >= 0 ? holder : subs.findIndex((sub) => sub.mind.wants(senses));
    if (want !== state.has) {
      this.takeFromHolder("takeover");
      if (want >= 0) subs[want]!.mind.begin();
      state.has = want;
    }
    if (want < 0) this.thinkOwnTurn();
    else subs[want]!.mind.think(senses);
  }

  protected override actTurn(control: BodyControl): void {
    const { layers, state } = this;
    if (state.has === HOST) {
      this.actOwnTurn(control);
    } else if (state.has >= 0) {
      layers.feel();
      this.subs[state.has]!.mind.act(control);
    }
  }

  override interrupt(): void {
    this.takeFromHolder("idle");
    this.state.has = NOBODY;
  }

  /** Shut down, its driver is told its work is over (`"replaced"`) and none is registered. */
  shutDown(): void {
    this.drive(null);
  }

  /** Whoever has the body gives it up: a sub-mind ends, the driver lets go. */
  private takeFromHolder(reason: "idle" | "takeover"): void {
    const { has } = this.state;
    if (has >= 0) this.subs[has]!.mind.end();
    else this.giveUpBody(reason);
  }

  protected decide(view: BodyView, dt: number): unknown {
    return this.driver ? this.driver.decide(view, dt) : null;
  }

  protected carry(view: BodyView, decision: unknown, dt: number): BodyCommand | null {
    return this.driver?.carry(view, decision, dt) ?? null;
  }

  protected released(view: BodyView, reason: "idle" | "takeover"): void {
    this.discard?.(view, reason);
  }
}

/**
 * Makes a scripted Mind over `own`: the command layers `options` describe, the sub-minds `makers`
 * make in rank order, and no driver registered yet (`ScriptedMind.drive`).
 */
export function createScriptedMind(own: OwnBody, options: LayerOptions, clock: Clock,
  makers: readonly SubMindMaker[] = []): MindHandle<ScriptedMind> {
  return scoped((scope) => {
    const layers = scope.own(new CommandLayers<unknown>(own, options, clock));
    const subs = makers.map((make) => scope.own(make(own, layers.view, clock, layers.body.afterPhysics)));
    layers.firstLook();
    return commandingHandle(new ScriptedMind(layers, subs), scope);
  });
}
