import type { ConstructionScope } from "../core/construction.ts";
import type { BodyControl } from "../core/bodies/body-control.ts";
import type { Senses } from "../core/bodies/senses.ts";
import type { Body, BodyCommand, BodyView } from "../control/body.ts";
import type { Mind, MindHandle } from "./mind.ts";
import type { CommandLayers } from "./motor-layers.ts";

/** What every commanding Mind remembers: its command layers' memory, and whether its body is away from it. */
export interface Commanding {
  readonly layers: object;
  idle: boolean;
}

/**
 * A Mind that runs its body through the command layers. Each step it reads the body's senses
 * into the layers and queues what it decides; when a decision comes due, after the command's
 * delay (`World.delay`), it turns the decision into a body command and has the motor carry it out.
 * A subclass says what it decides, how a decision becomes a command, and what it lets go of
 * when its body is taken from it or it is shut down.
 */
export abstract class CommandingMind<D> implements Mind {
  protected readonly layers: CommandLayers<D>;
  abstract readonly state: Commanding;

  /** A subclass's fields are not yet set while this runs, so it calls none of the abstract methods. */
  constructor(layers: CommandLayers<D>) {
    this.layers = layers;
  }

  /** The name it holds its body by (`MindHandle.name`). */
  get name(): string {
    return this.layers.name;
  }

  /** The body under its command layers: the one to hand a skill or a script. */
  get body(): Body {
    return this.layers.body;
  }

  /** The name of whoever has its body (`MindHandle.holder`): its own, or `"nobody"` while its body is away from it. */
  holder(): string {
    return this.state.idle ? "nobody" : this.name;
  }

  /** The step's thinking: the layers show the senses, then whoever has the turn thinks. */
  think(senses: Senses): void {
    this.layers.look(senses);
    this.thinkTurn(senses);
  }

  /** The step's acting: the layers observe the physics just completed, then whoever has the turn acts. */
  act(control: BodyControl): void {
    this.layers.observe(control);
    this.actTurn(control);
  }

  /** The turn to think, the senses already shown: its own, unless a subclass gives the turn to another holder. */
  protected thinkTurn(_senses: Senses): void {
    this.thinkOwnTurn();
  }

  /** The turn to act, the body already observed: its own, unless a subclass gives the turn to another holder. */
  protected actTurn(control: BodyControl): void {
    this.actOwnTurn(control);
  }

  interrupt(): void {
    this.giveUpBody("idle");
  }

  /** Let go of what it holds: once, as the Mind is shut down, before what it was built with is disposed. */
  abstract shutDown(): void;

  /** Its own turn to think, its body's senses already read: it takes its body back where it was away, then queues what it decides. */
  protected thinkOwnTurn(): void {
    const { layers, state } = this;
    if (state.idle) {
      layers.resume();
      state.idle = false;
    }
    if (layers.view.resumed) this.regained(layers.view);
    layers.decided(this.decide(layers.view, layers.body.dt));
  }

  /** Its own turn to act, its body already observed: nothing while its body is away, else it carries out the decision now due. */
  protected actOwnTurn(control: BodyControl): void {
    const { layers } = this;
    if (this.state.idle) return;
    const due = layers.take(control);
    layers.apply(due === null ? null : this.carry(layers.view, due, layers.body.dt), control);
  }

  /** Gives its body up, to nobody (`"idle"`) or to another holder (`"takeover"`). Nothing where its body is already away. */
  protected giveUpBody(reason: "idle" | "takeover"): void {
    if (this.state.idle) return;
    this.released(this.layers.view, reason);
    this.layers.release();
    this.state.idle = true;
  }

  /** Its body is back with it, before it decides again: what carries its decisions out starts from how the body is now. */
  protected regained(_view: BodyView): void {}

  /** What it wants as of this step. Null keeps the command its body already has. */
  protected abstract decide(view: BodyView, dt: number): D | null;

  /** The body command that carries out a decision now due. */
  protected abstract carry(view: BodyView, decision: D, dt: number): BodyCommand | null;

  /** Its body is being taken from it: let go of what it holds. */
  protected abstract released(view: BodyView, reason: "idle" | "takeover"): void;
}

/** A commanding Mind of any kind, whatever it decides. */
type AnyCommandingMind = CommandingMind<unknown>;

/**
 * The handle of a commanding Mind (`MindHandle`), made the same way for every kind.
 * `scope` owns everything the Mind was built with: its command layers, its sub-minds, its skills.
 * Disposed, the handle shuts the Mind down and then disposes the scope.
 */
export function commandingHandle<M extends AnyCommandingMind>(mind: M, scope: ConstructionScope): MindHandle<M> {
  return {
    mind,
    name: mind.name,
    holder: () => mind.holder(),
    dispose() {
      mind.shutDown();
      scope.dispose();
    },
  };
}

/** Whether `handle`'s Mind commands its body through the command layers, and so has a body under them (`CommandingMind.body`). */
export function isCommanding(handle: MindHandle): handle is MindHandle<AnyCommandingMind> {
  return handle.mind instanceof CommandingMind;
}
