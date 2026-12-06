import type { BodyControl } from "../core/bodies/body-control.ts";
import type { Senses } from "../core/bodies/senses.ts";
import type { Experiment } from "../control/body.ts";
import type { Rulebook } from "../combat/rulebook.ts";
import type { BodySpec } from "../core/bodies/spec/body.ts";
import type { Clock } from "../core/world/clock.ts";
import type { PartLookup } from "../parts/lookup.ts";
import type { OwnBody } from "../core/bodies/own-body.ts";
import type { Orders } from "./orders.ts";

/** Plain saved memory: all values a mind carries from one step to the next. */
export type MindState = object;

/**
 * What decides for one body. On each control step the body calls `act` and then `think`
 * (`execution.ts`), so a command decided on one step is sent on the next.
 */
export interface Mind {
  /** Everything the mind remembers between steps, as plain data. A save copies it and a load puts it back. */
  readonly state: MindState;
  /** Called first on each step. Writes the command the last `think` decided into `control`. It decides nothing new. */
  act(control: BodyControl): void;
  /** Called second on each step, with the senses just read. Decides the next command and keeps it for the next `act`. */
  think(senses: Senses): void;
  /** Called when the body stops being driven (it goes limp or is held). The mind drops what it was doing, so nothing stale is sent when it is driven again. */
  interrupt(): void;
}

/**
 * A mind together with what was built around it. A mind's maker returns one of these when it
 * takes its body (`BodyHost.take`). The `Mind` only decides. The rest is here: its name, who has
 * the body now, and how to let go of it all.
 */
export interface MindConstruction<M extends Mind = Mind> {
  /** The mind itself, which the body steps (`act`, then `think`). */
  readonly mind: M;
  /** This mind's label as the owner of its body's commands, such as `"bare"` or the command layers' name. */
  readonly name: string;
  /** The name of whoever has the body right now. It is `name`, unless the mind has handed the body to a sub-mind or to nobody. */
  has(): string;
  /** Lets go of everything built with the mind, such as its command layers and sub-minds. Called when the body is no longer driven by this mind. */
  dispose(): void;
}

/**
 * Everything a mind's maker is given (`Controller.create`). The maker never sees the world or
 * the built body. It reads what it needs from here, and it gets the body by calling `take`.
 */
export interface BodyHost {
  /** The body's description. */
  readonly spec: BodySpec;
  /** The world's clock. */
  readonly clock: Clock;
  /** Where the parts its config names are looked up. */
  readonly parts: PartLookup;
  /**
   * The seed for this mind's random choices: a 32-bit number the fight gives this body (`seedOf`),
   * or 0 when it gives none. A mind draws its chances from this alone (`randomStream`), and keeps
   * where its stream has got to in its `state`.
   */
  readonly seed: number;
  /**
   * Where in each period this mind's periodic work falls, as a fraction from 0 up to but not
   * including 1. The fight gives each body its own (`phaseOf`), or it is 0. A decision made every
   * so many steps is made on the steps its phase picks (`Pace`), so bodies built together do not
   * all decide on the same step.
   */
  readonly phase: number;
  /** The rules the fight is played by (`Rulebook`). A mind uses their arithmetic to price a blow. */
  readonly rules: Rulebook;
  /** Its orders this step, from a person or its Commander, or null when it is left to itself. `senses` are its own, from this step. */
  orders(senses: Senses): Orders | null;
  /** An experiment's settings for the command layers a mind builds on its body. Absent unless an experiment gives them. */
  readonly experiment?: Experiment;
  /**
   * Takes the body. `make` is given the body as the fight grants it (`OwnBody`: its readings,
   * senses, assist and contact labels) and returns the mind it makes on it, which `take` hands
   * back. A maker calls this exactly once; a second call throws. Whatever the mind builds on its
   * body (command layers, sub-minds, a policy) belongs to the mind.
   */
  take<M extends MindConstruction>(make: (own: OwnBody) => M): M;
}
