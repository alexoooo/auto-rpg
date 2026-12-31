import type { ReadBody } from "../core/bodies/read-body.ts";
import type { ContactIdentity, ContactTarget } from "../core/bodies/contact-identity.ts";
import type { MuscleReading } from "../core/bodies/muscle/driver.ts";
import type { AssistReading } from "../core/bodies/assist.ts";
import type { BodyControl } from "../core/bodies/body-control.ts";
import type { SensedSpec, Senses } from "../core/bodies/senses.ts";
import type { BodySpec } from "../core/bodies/spec/body.ts";
import type { Vector3 } from "../core/math/vector.ts";
import type { ObjectSense, SolidSense } from "../core/bodies/object-senses.ts";
import type { Vec3 } from "../core/quantity.ts";

/** **The mind's side of a body's mirror**: the body it reads, and what refreshes it and sends its command back. */
export interface Mirror {
  readonly read: ReadBody;
  /** How its fight labels what it touches, as the numbers last read tell it, where it labels any (`MirrorStatics.labelled`). */
  readonly contactIdentity?: ContactIdentity;
  readonly muscles: MuscleReading;
  readonly assist: AssistReading;
  readonly control: BodyControl;
  readonly senses: Senses;
  /** The steps and time of the numbers last read. */
  readonly steps: number;
  readonly time: number;
  /**
   * Read the body from the channel's inbound numbers; with `dynamics`, read the body's dynamics
   * from them as its muscles do before their mind steps. What it senses is read apart (`sense`).
   */
  refresh(options: { readonly dynamics: boolean }): void;
  /**
   * Read what its body senses from the numbers the last refresh read into what its senses show
   * (`seen`), and show it (`senses`) until the next.
   */
  sense(): void;
  /**
   * **What its senses show**, plain data its bout saves (`MirrorSeen`): what its mind last decided
   * on, which its motor part still reads at a delay (`SplitDriver`).
   */
  readonly seen: MirrorSeen;
  /** Show what its senses show (`seen`) as its senses, as after a load: each body it shows that its numbers have told it of. */
  recall(): void;
  /** Write what its mind asked into the channel's outbound numbers, and forget configuration requests sent. */
  answer(): void;
  /**
   * **What its mind has asked and not yet answered**, plain data its bout saves (`MirrorCommand`):
   * kept from step to step as its body keeps it, read by none but the answer.
   */
  readonly command: MirrorCommand;
  /** Its body has left `full`: what its mind asked is dropped, as its body drops the command it holds. */
  idle(): void;
}

/** What a mirror's mind has asked: its muscles' command, assist and segment/configuration pairs in request order. */
export interface MirrorCommand {
  readonly activation: Float64Array;
  readonly velocity: Float64Array;
  readonly asked: { readonly force: Vector3; readonly moment: Vector3 };
  readonly configurations: number[];
}

/**
 * What a mirror's senses show, as it last read them: the time, whether its body is out, its life,
 * each other body by its id and its numbers, and the objects.
 */
export interface MirrorSeen {
  time: number;
  out: boolean;
  life: number;
  readonly others: { readonly id: string; readonly numbers: Float64Array }[];
  objects: readonly ObjectSense[] | undefined;
}

/** What a body's mirror is told once, plain data the world sends with its first numbers. */
export interface MirrorStatics {
  readonly spec: BodySpec;
  readonly gravity: Vec3;
  /** Each segment by name, its engine body's identity and its pose's name, in the order built. */
  readonly segments: readonly { readonly name: string; readonly id: number; readonly poseName: string }[];
  /** Each joint's name, in the order built: the muscles' channels' order. */
  readonly joints: readonly string[];
  /** Whether its fight labels what it touches (`OwnBody.contactIdentity`): the numbers then carry each label its contacts need. */
  readonly labelled: boolean;
  /** The world's command delay, steps (`World.delay`): at one or more, its mind decides once its motor part has answered (`embody`). */
  readonly delay: number;
}

/** What the mirror learns as the world meets it: another body's name in a contact, a body or an object its senses show. */
export type Told =
  | {
    readonly kind: "senses";
    readonly side: string;
    readonly begins: number | undefined;
    readonly ends: number | undefined;
    readonly reaction: number | undefined;
    readonly solids: readonly SolidSense[] | undefined;
  }
  | { readonly kind: "body"; readonly id: number; readonly name: string }
  | { readonly kind: "other"; readonly key: number; readonly id: string; readonly side: string; readonly spec: SensedSpec }
  | {
    readonly kind: "object";
    readonly key: number;
    readonly id: string;
    readonly owner: string | null;
    readonly points: Readonly<Record<string, Vec3>>;
  }
  | { readonly kind: "label"; readonly code: number; readonly target: ContactTarget };

/**
 * **What carries one body's numbers between the world and its mirror**: what the world writes
 * (`inbound`) and the fixed space for the mind's command (`outbound`), and what the world has told
 * the mirror once, in order (`told`), of which the mirror has heard the first `heard`.
 */
export interface MirrorChannel {
  inbound: Float64Array;
  readonly outbound: Float64Array;
  readonly told: Told[];
  heard: number;
}

/**
 * **A body's numbers, for a mind that reads them itself** (`BodyHost.take`): what its mirror is told once, and the channel the world
 * writes. The seat reads the channel too, and its mirror moves `heard`: such a mind counts what it has heard of `told` for itself.
 */
export interface BodyNumbers {
  readonly statics: MirrorStatics;
  readonly channel: Readonly<Omit<MirrorChannel, "heard">>;
}
