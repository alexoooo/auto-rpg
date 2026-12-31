import type { BodyControl } from "../core/bodies/body-control.ts";
import type { Senses } from "../core/bodies/senses.ts";
import type { Experiment } from "../control/body.ts";
import type { Rulebook } from "../combat/rulebook.ts";
import type { BodySpec } from "../core/bodies/spec/body.ts";
import type { Clock } from "../core/world/clock.ts";
import type { PartLookup } from "../parts/lookup.ts";
import type { OwnBody } from "../core/bodies/own-body.ts";
import type { BodyNumbers } from "./mirror.ts";
import type { Orders } from "./orders.ts";

/** Plain saved memory: all values a mind carries from one step to the next. */
export type MindState = object;


/**
 * What decides for one body. On each control step the body calls `act` and then `think`
 * (`execution.ts`), so a command decided on one step is sent on the next.
 */
export interface Mind {
  /** Everything the mind remembers between steps, as plain data.
   * A save copies it and a load puts it back. */
  readonly state: MindState;

  /** Called first on each step. Writes the command the last `think` decided into `control`.
   * It decides nothing new. */
  act(control: BodyControl): void;

  /** Called second on each step, with the senses just read.
   * Decides the next command and keeps it for the next `act`. */
  think(senses: Senses): void;

  /** Called when the body stops being driven (it goes limp or is held).
   * The mind drops what it was doing, so nothing stale is sent when it is driven again. */
  interrupt(): void;
}


/**
 * A mind, wrapped together with what the code that runs it needs.
 *
 * A `Mind` on its own only decides (`act` and `think`).
 * The code that puts a mind on a body needs three more things, and they are here:
 * the mind's name, a way to ask who is controlling the body right now, and a way to shut the mind down.
 *
 * The function that builds a mind returns one of these (`BodyHost.take`).
 */
export interface MindHandle<M extends Mind = Mind> {
  /** The mind itself. The body calls its `act` and then its `think` on each step. */
  readonly mind: M;

  /** This mind's name, such as `"bare"`.
   * It is what `holder()` answers while this mind itself is controlling the body. */
  readonly name: string;

  /** The name of whoever is controlling the body right now.
   * Usually that is this mind, so the answer is `name`.
   * A sub-mind can take the body over (to get up after a fall, for example), and then the answer is the sub-mind's name.
   * While nothing is controlling the body, the answer is `"nobody"`. */
  holder(): string;

  /** Shuts the mind down and frees everything that was built with it, such as its command layers and sub-minds.
   * Called when the body stops using this mind. */
  dispose(): void;
}

/**
 * The handle of a mind that built nothing to free and never gives its body to a sub-mind.
 * Its `holder()` always answers `name`, and its `dispose` does nothing.
 */
export function plainHandle<M extends Mind>(name: string, mind: M): MindHandle<M> {
  return { mind, name, holder: () => name, dispose() {} };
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
   * senses, assist and contact labels), with the numbers it is read from (`BodyNumbers`), and
   * returns the mind it makes on it, which `take` hands back. A maker calls this exactly once; a
   * second call throws. Whatever the mind builds on its body (command layers, sub-minds, a policy)
   * belongs to the mind.
   */
  take<M extends MindHandle>(make: (own: OwnBody, numbers: BodyNumbers) => M): M;
}
