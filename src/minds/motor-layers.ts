import type { BodyControl } from "../core/bodies/body-control.ts";
import { checkCommand, COMMAND, type Body, type BodyCommand, type BodyView, type LayerOptions } from "../control/body.ts";
import { BodyViewReader } from "../control/body-view.ts";
import type { Clock } from "../core/world/clock.ts";
import type { OwnBody } from "../core/bodies/own-body.ts";
import type { Senses } from "../core/bodies/senses.ts";
import { effectorFeedback, type EffectorFeedbackReader } from "../control/effector-feedback.ts";
import { carrying, type Carrying } from "../control/motor.ts";
import { DecisionQueue } from "./decision-queue.ts";

/** Told of each physics step once it is completed (`Body.afterPhysics`). */
type StepListener = (step: number, time: number) => void;

/**
 * **The command layers over a body**: its motor, the reader of its view (`BodyViewReader`), and
 * the queue that holds each decision for the command's delay (`DecisionQueue`, `World.delay`) and the Mind's own (`deciding`).
 * They are a tool with steps and decide nothing. The Mind that owns them (`CommandingMind`)
 * calls the steps in order each control step; `D` is what that Mind decides.
 *
 * The body holds its reference pose until a command is applied. The motor is of the maker the
 * options name; what it cannot drive it refuses as it is made (the balance a body without soles),
 * and a command that asks a goal it does not carry (`MotorControl.carries`) is refused as it is
 * given (`checkCommand`). The effectors' touch is read where the options ask for it
 * (`LayerOptions.feedback`), labelled by the body's own contact labels
 * (`OwnBody.contactIdentity`), before each full-level action (`observe`) and so before any
 * observer added after the layers.
 */
export class CommandLayers<D> {
  /** The name the layers hold the body by (`MindHandle.name`). */
  readonly name = COMMAND;
  /** All they remember, saved under the Mind that owns them: the view's, the motor's and the decisions waiting. */
  readonly state: { readonly view: object; readonly motor: object; readonly decisions: object };
  /** The body under them: the one to hand a mind's skills, a skill or a script. */
  readonly body: Body;
  private readonly own: OwnBody;
  private readonly clock: Clock;
  private readonly motor: Carrying<"effectors">;
  private readonly reader: BodyViewReader;
  private readonly queue: DecisionQueue<D>;
  private readonly feedback: EffectorFeedbackReader | null;
  private readonly listeners = new Set<StepListener>();
  // What the body's holder wrote this step, for `Body.readCommand`. It is written again every
  // step before it is read, so it is no memory.
  private current: BodyControl | null = null;

  /** `deciding` is how many steps after it is made a decision of the Mind's takes effect, on top of the command's delay. */
  constructor(own: OwnBody, options: LayerOptions, clock: Clock, deciding = 0) {
    const { built } = own;
    const maker = options.motor;
    const made = maker.make(own, { seconds: options.servoSeconds, posture: {}, balance: options.balance, assist: own.assist });
    const motor = carrying(made, ["effectors"], "the command layers");
    const reaching = new Set(motor.effectors.map((model) => model.segment));
    // An effector's touch is its segment's and that of the segments that hang from it and are no effector's: a head's, its jaw's.
    const hung = (segment: string): string[] => built.spec.joints.flatMap((joint) => {
      return joint.parent === segment && !reaching.has(joint.child) ? [joint.child, ...hung(joint.child)] : [];
    });
    const contacts = options.contacts;
    this.feedback = options.feedback
      ? effectorFeedback(built, [...reaching], own.contactIdentity, (segment) => contacts?.(segment) ?? [], undefined, hung)
      : null;
    this.own = own;
    this.clock = clock;
    this.motor = motor;
    this.reader = new BodyViewReader(own, {
      motor,
      standing: maker.reference?.read(built) ?? null,
      feedback: this.feedback?.state ?? null,
      dt: clock.dt,
    });
    const delay = own.delay + deciding;
    this.queue = new DecisionQueue<D>(delay);
    this.state = { view: this.reader.state, motor: motor.state, decisions: this.queue.state };
    this.body = {
      dt: clock.dt,
      built,
      muscles: own.muscles,
      assist: own.assist,
      view: this.reader.view,
      envelope: maker.envelope(own.spec, options),
      footfalls: maker.footfalls(own.spec, options),
      delay,
      readCommand: (out) => {
        const { current } = this;
        if (!current) {
          out.muscles.activation.fill(0);
          out.muscles.velocity.fill(0);
          out.assist.force.setAll(0);
          out.assist.moment.setAll(0);
          return;
        }
        out.muscles.activation.set(current.muscles.activation);
        out.muscles.velocity.set(current.muscles.velocity);
        out.assist.force.copyFrom(current.assist.force);
        out.assist.moment.copyFrom(current.assist.moment);
      },
      afterPhysics: (listener) => {
        this.listeners.add(listener);
        return () => {
          this.listeners.delete(listener);
        };
      },
      ...(own.contactIdentity ? { contactIdentity: own.contactIdentity } : {}),
    };
  }

  /** The view as the last step left it, or as built before the first. */
  get view(): BodyView {
    return this.reader.view;
  }

  /**
   * Reads the body as it stands, once, before the first step: the view its Mind first finds. Called
   * after whatever is made over the view, which so finds it as built.
   */
  firstLook(): void {
    this.feedback?.read(this.clock.steps);
    this.reader.show(this.own.first);
  }

  /** Shows `senses` in the view, and reads the body too unless `take` or `feel` read it this step. */
  look(senses: Senses): void {
    this.reader.show(senses);
  }

  /** Samples the effectors' touch and tells the listeners of the physics just completed, before any holder acts. */
  observe(control: BodyControl): void {
    const { clock } = this;
    this.current = control;
    this.reader.moved();
    this.feedback?.read(clock.steps);
    for (const listener of this.listeners) listener(clock.steps, clock.time);
  }

  /** Reads the body for this step while another holder acts on it. */
  feel(): void {
    this.reader.read(this.clock.time);
  }

  /** Queues what was decided this step, to be carried out once its delay has passed (`Body.delay`). A null keeps the body's command. */
  decided(decision: D | null): void {
    this.queue.push(decision);
    this.reader.decided();
  }

  /** Reads the body for this step and hands back the decision now due. Null where none is due yet, or the one due keeps the command. */
  take(control: BodyControl): D | null {
    const time = this.clock.time;
    this.current = control;
    this.reader.read(time);
    const due = this.queue.takeDue();
    // At a delay the body is born on the first step a decision is carried out.
    if (due !== null) this.reader.bornAt(time);
    return due;
  }

  /** Obeys `command` where there is one, then has the motor write the muscles for this step. */
  apply(command: BodyCommand | null, control: BodyControl): void {
    if (command) {
      checkCommand(command, this.motor, this.own.spec);
      this.takeOwn(command, control);
    }
    this.motor.step(command, control, this.clock.dt);
    this.reader.moved();
  }

  /** Drops the decisions queued and not yet carried out. The motor keeps its goals. */
  dropDecisions(): void {
    this.queue.clear();
  }

  /** Lets the body go, to another holder or to nobody: the queue is dropped and the motor's goals are cleared. */
  release(): void {
    this.reader.givenAway();
    this.queue.clear();
    this.motor.reset();
  }

  /** Takes the body back. The view says so until the next decision is queued (`BodyView.resumed`). */
  resume(): void {
    this.reader.takenBack();
  }

  dispose(): void {
    this.listeners.clear();
  }

  /** Takes what of a checked `command` is the layers' own and no motor's: its assist, its contact configurations and its held height. */
  private takeOwn(command: BodyCommand, control: BodyControl): void {
    if (command.assist) {
      control.assist.force.copyFrom(command.assist.force);
      control.assist.moment.copyFrom(command.assist.moment);
    }
    if (command.configurations) {
      for (const segment in command.configurations) control.configurations.request(segment, command.configurations[segment]!);
    }
    this.reader.holdLow(command.balance || command.support ? null : command.held ?? null);
  }
}
