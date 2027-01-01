import type { BodySpec } from "../../core/bodies/spec/body.ts";
import type { Loadout } from "../../core/bodies/items/carried.ts";
import type { Pose } from "../../core/bodies/spec/pose.ts";
import type { Refused } from "../../core/refusal.ts";
import type { Rulebook } from "../../combat/rulebook.ts";
import type { GaitLimits } from "../../skills/framework/locomotion-part.ts";
import type { NavigationReport } from "../../skills/framework/navigation.ts";
import type { MirrorStatics, Told } from "../mirror.ts";
import type { Orders } from "../orders.ts";
import type { At } from "../seat/apart.ts";

/**
 * **An AI as a file**: the calls the game makes of one, and what goes in and comes out. Everything is plain data or arrays of
 * numbers, and the numbers are the ones a body's mirror is read from, in their order (`src/minds/seat/mirror-channel.ts`). The game
 * never learns what skills an AI has: whatever it says of itself is text to show, or what a Commander reads of any fighter.
 */

/**
 * **The format's number**, which a file says it was made for. It goes up where a number moves or a key goes: a file made for
 * another number is refused. A key more in what a file is given changes nothing for it, and leaves the number as it is.
 */
export const FORMAT = 1;

/** **A body as a file is given it** (`described`): its spec without its skills, which are the AI's own affair. */
export type PackageBody = Omit<BodySpec, "skills">;

/** What a player set of an AI, by each setting's id: only what differs from what the AI starts at. */
export type PackageSettings = Readonly<Record<string, boolean | number | string>>;

/**
 * **One thing a player may set of an AI**, which the game draws by its name under its group, and never learns the meaning of. Its
 * `id` is the same in every version of the AI; `start` is what it is where nothing is set.
 */
export type PackageSetting = { readonly id: string; readonly name: string; readonly group: string } & (
  | { readonly kind: "switch"; readonly start: boolean }
  | {
    readonly kind: "number";
    readonly start: number;
    readonly least: number;
    readonly most: number;
    readonly step: number;
    readonly unit: string;
  }
  | { readonly kind: "choice"; readonly start: string; readonly options: readonly { readonly value: string; readonly name: string }[] });

/** **What a file says it is**, in its first line, so that a list of files runs none of them. */
export interface PackageAbout {
  readonly format: number;
  readonly name: string;
  /** The day it was made: its year, month and day in figures, a dash between. */
  readonly made: string;
  /** The commit it was made from, and whether anything it was made of was not committed. */
  readonly commit: string;
  readonly changed: boolean;
  /** Each body it was made for, with what its hands hold. */
  readonly bodies: readonly { readonly model: string; readonly loadout: Loadout }[];
  /** Whether it takes orders. */
  readonly obeys: boolean;
}

/** **Whether an AI can play a body**: the posture its body is built in, with a note to show where it has one; or why it cannot. */
export type PackageCheck = { readonly posture: Pose; readonly note: string | null } | Refused;

/** What an AI is told once, as the world meets it (`Told`), another body by its description. */
export type Met = Exclude<Told, { readonly kind: "other" }>
  | Omit<Extract<Told, { readonly kind: "other" }>, "spec"> & { readonly spec: PackageBody };

/** **What one fighter's AI is made from.** */
export interface PackageStart {
  readonly body: PackageBody;
  readonly settings: PackageSettings;
  /** The seed of its chances, and where in each period its periodic work falls (`BodyHost`). */
  readonly seed: number;
  readonly phase: number;
  readonly rules: Rulebook;
  /** The world's step, s. */
  readonly dt: number;
  readonly statics: Omit<MirrorStatics, "spec">;
  readonly at: At;
  /** Everything the world has told of what it has met so far. */
  readonly met: readonly Met[];
  readonly inbound: Float64Array;
  /** Where it writes its command, at each `act`. */
  readonly outbound: Float64Array;
}

/** **What an AI says of itself**: each may be missing. */
export interface PackageSays {
  /** Who has its body: itself by its name, or nobody. */
  readonly holder?: string;
  /** A few words for what it is doing. */
  readonly doing?: string | null;
  /** The body it fights, by its id. */
  readonly focus?: string | null;
  /** The way it faces, rad. */
  readonly heading?: number | null;
  /** The limits of each way it walks, by which a led party keeps together. */
  readonly gaits?: readonly GaitLimits[] | null;
  readonly navigation?: NavigationReport | null;
}

/** **One fighter's AI.** At each step the game calls `act` and then `think`. */
export interface PackageFighter {
  /** Read the clock, the new numbers and what is newly met, and write the command it chose last. */
  act(at: At, inbound: Float64Array, met: readonly Met[]): void;
  /** Choose the next command, under the orders it now has. */
  think(orders: Orders | null): void;
  /** Its body is not driven any more, until the next `act`: drop what it was doing. */
  idle(at: At): void;
  /** Let go of everything. Nothing is asked of it after. */
  end(): void;
  says(): PackageSays;
}

/** **An AI, as its file's script gives it.** */
export interface PackageProgram {
  /** What a player may set of it for a body, in order; an AI that has no such call offers nothing. */
  settings?(body: PackageBody): readonly PackageSetting[];
  /** `settings` is only what the AI offers for `body`, each value one that it may hold (`heldSettings`), here and at `start`. */
  check(body: PackageBody, settings: PackageSettings): PackageCheck;
  start(given: PackageStart): PackageFighter;
}

/** **An AI's file, read**: what it says it is, and its script's answers. */
export interface Package {
  readonly about: PackageAbout;
  readonly program: PackageProgram;
}
