import type { BuiltBody } from "../../core/bodies/build/build-body.ts";
import type { Assist } from "../../core/bodies/assist.ts";
import type { Senses } from "../../core/bodies/senses.ts";
import type { BodyLevel, MuscleDriver } from "../../core/bodies/muscle/driver.ts";
import type { Hook } from "../../core/bodies/step-host.ts";
import type { Body } from "../../control/body.ts";
import { observeBody, physicalReading, type BodyObservation, type PhysicalReading } from "../../control/observation.ts";
import type { World } from "../../core/world/world.ts";

/** The trusted body-side readings, independent of the mind's construction view. */
export interface TrustedReading {
  readonly muscles: MuscleDriver;
  readonly assist: Assist;
  readonly senses: () => Senses;
}

/** A body under a mind, as a fight or a screen holds it, whatever its mind is. Physics handles stay on the trusted side. */
export interface PhysicalBody {
  readonly built: BuiltBody;
  readonly muscles: MuscleDriver;
  readonly assist: Assist;
  readonly physical: PhysicalReading;

  /**
   * The body under its mind's command layers (`CommandingMind.body`): the one to hand a skill or
   * a script, with the layers' view of it. Null where its mind commands it some other way, or runs
   * apart from the world.
   */
  readonly commanded: Body | null;

  /**
   * Whether the body is down, by the fight's one rule for every body: its spec's (`DownSpec`) read
   * from the body alone at the step's first look (`physicalReading`), whatever its mind asks of it.
   */
  readonly down: boolean;

  /** The name of whoever is controlling the body right now (`MindHandle.holder`), or `"nobody"` while its muscles are not fully driven. */
  readonly holder: string;
  readonly level: BodyLevel;

  /** Its memory (`Embodied.state`) and what it reads of itself. */
  readonly state: BodyMemory;
  observe(): BodyObservation;
  setLevel(level: BodyLevel): void;

  /** Releases control; the builder owns physical-body disposal. */
  dispose(): void;
}

/** **A body's memory under a mind** (`Embodied.state`): its mind's own under `mind`, beside its muscles', its assist's and the rest. */
export interface BodyMemory {
  readonly mind: object;
  readonly [part: string]: unknown;
}

/** What a seated body is made from: a built body, and what seating a mind on it gave back (`embody`). */
export interface SeatedBodyParts<C extends Body | null> {
  readonly built: BuiltBody;
  readonly trusted: TrustedReading;
  readonly world: World;

  /** The name of whoever its mind says is controlling it (`MindHandle.holder`). */
  readonly holder: () => string;
  readonly commanded: C;
  readonly memory: BodyMemory;

  /** Unseats the mind and frees what seating it made. */
  readonly dispose: () => void;
}

/**
 * A built body with a mind seated on it (`PhysicalBody`). It reads the body on its own senses
 * and builds no balance, skill or motion controller. `C` says whether it is known to be commanded.
 */
export class SeatedBody<C extends Body | null = Body | null> implements PhysicalBody {
  readonly built: BuiltBody;
  readonly muscles: MuscleDriver;
  readonly assist: Assist;
  readonly physical: PhysicalReading;
  readonly commanded: C;
  readonly state: BodyMemory;
  readonly observe: () => BodyObservation;
  private readonly mindHolder: () => string;
  private readonly reading: Hook;
  private readonly unseat: () => void;

  constructor(parts: SeatedBodyParts<C>) {
    const { built, trusted, world } = parts;
    const read = physicalReading(built);
    this.built = built;
    this.muscles = trusted.muscles;
    this.assist = trusted.assist;
    this.physical = read();
    this.commanded = parts.commanded;
    this.state = { ...parts.memory, physical: this.physical };
    this.observe = observeBody(built, trusted.muscles, world, trusted.senses, { level: () => trusted.muscles.level });
    this.mindHolder = parts.holder;
    // The body is read at each step's first look, while its muscles are fully driven.
    this.reading = world.beforeStep(() => {
      if (trusted.muscles.level === "full") read();
    });
    this.unseat = parts.dispose;
  }

  get down(): boolean {
    return this.physical.down;
  }

  get holder(): string {
    return this.muscles.level === "full" ? this.mindHolder() : "nobody";
  }

  get level(): BodyLevel {
    return this.muscles.level;
  }

  setLevel(level: BodyLevel): void {
    this.muscles.setLevel(level);
  }

  dispose(): void {
    this.reading.dispose();
    this.unseat();
  }
}
