import type { At, ReportNow, SeatAsk } from "../../minds/seat/apart.ts";
import type { MirrorChannel, MirrorStatics } from "../../minds/seat/mirror-channel.ts";
import type { BodySpec } from "../../core/bodies/spec/body.ts";
import type { MenuEntry } from "../../skills/framework/menu.ts";
import type { SkillOwners } from "../../skills/framework/skills.ts";

/**
 * **What crosses between the world's thread and a minds' thread**: each side's numbers in memory
 * both share (`SHARED_NUMBERS`), and in order a batch of asks one way and what each seat's mind
 * says the other (by message in Node, `src/app/node/minds.ts`; in reply boxes both ways in the browser,
 * `src/app/browser/worker/minds.ts`). Two counters both threads share pace them (`POSTED`, `DONE`):
 * the world counts each batch it posts, the minds' thread each it has answered; a third
 * (`ANSWERED`) counts the step asks whose motor part it has carried out, so the world goes on with
 * a body's command while its mind still decides.
 */

/** Where in a minds' thread's counters the batches the world has posted are counted. */
export const POSTED = 0;
/** Where the batches the minds' thread has answered are counted. */
export const DONE = 1;
/** Where the step asks are counted whose motor part and answer the minds' thread has carried out (`Seat.answer`). */
export const ANSWERED = 2;

/** A failed command wakes its reader to take the error posted before this flag. */
export const FAILED = 3;

/** The counters a minds' thread and the world share. */
export const COUNTERS = 4;

/**
 * What stands for a batch that crosses by message where the rest cross as text
 * (`src/app/browser/worker/minds.ts`): no batch's text is empty.
 */
export const BY_MESSAGE = "";

/** Numbers both threads share. */
export const SHARED_NUMBERS = (length: number): Float64Array => new Float64Array(new SharedArrayBuffer(8 * length));

/**
 * A body's spec as it crosses: its number in the threads' table of specs. A spec is millions of
 * characters with its provenance, dear to copy, and a fight's bodies share a few: each crosses to
 * every thread once, the first time an ask names it (`Batch.specs`), and is named by its number after.
 */
export type SpecNumber = number;

/** Each kind of `T` as it crosses: one that has a spec has it by its number. */
type SpecByNumber<T> = T extends { readonly spec: BodySpec } ? Omit<T, "spec"> & { readonly spec: SpecNumber } : T;

/** What the world tells a mirror, as it crosses: a spec by its number. */
export type ToldCrossing = SpecByNumber<MirrorChannel["told"][number]>;

/** A request to a mind or for the engagement retained by its worker. */
export type ThreadAsk = SeatAsk | { readonly kind: "engagement" };

/** The recipe a mind is made from, as the world asks for it. */
type MakeRecipe = Extract<SeatAsk, { readonly kind: "make" }>["recipe"];

/** A recipe as it crosses: its statics' spec by its number. */
type RecipeCrossing = Omit<MakeRecipe, "statics"> & { readonly statics: Omit<MirrorStatics, "spec"> & { readonly spec: SpecNumber } };

/** An ask as it crosses: a recipe's spec by its number. */
export type AskCrossing = Exclude<ThreadAsk, { readonly kind: "make" }>
  | { readonly kind: "make"; readonly recipe: RecipeCrossing; readonly at: At };

/**
 * What of its channel goes with an ask: the specs the thread has not had, the told entries since
 * the last ask, and its numbers where they were made anew.
 */
export interface Carried {
  readonly seat: number;
  readonly ask: AskCrossing;
  readonly told?: readonly ToldCrossing[];
  readonly inbound?: Float64Array;
  readonly outbound?: Float64Array;
}

/**
 * **A batch** of asks to one minds' thread, its count, and the specs it is sent, by their numbers,
 * before its asks. A thread with one seat can decide as soon as it publishes its reply
 * (`decideAfterReply`). With several seats, `decide` comes after their motor asks. `stop` ends the thread.
 */
export interface Batch {
  readonly seq: number;
  readonly asks: readonly Carried[];
  readonly specs?: readonly (readonly [SpecNumber, BodySpec])[];
  readonly decide?: true;
  readonly decideAfterReply?: true;
  readonly stop?: true
}

/**
 * What a seat's mind says as it crosses: as it is made or answers, who has its body and the fields
 * of its report it has replaced since it last said them (`saidNow`), all of them as it is made.
 * The detailed engagement, menu and skill owners cross when a reader requests them.
 */
export type Said =
  | {
    readonly seat: number;
    readonly holder: string;
    readonly report: Partial<Omit<ReportNow, "engagement">> | null;
    readonly engagementChanged?: true;
  }
  | { readonly seat: number; readonly engagement: ReportNow["engagement"] }
  | { readonly seat: number; readonly menu: readonly MenuEntry[] | null }
  | { readonly seat: number; readonly owners: SkillOwners | null };

/**
 * **A minds' thread's answer**: what a seat says with a step's answer, or a batch's, each seat it
 * made and each menu it was asked for; or the error that stopped it.
 */
export interface Reply {
  readonly seq: number;
  readonly said: readonly Said[];
  readonly error?: string
}

/**
 * How the world waits on a minds' thread, ms: spinning `spin` first, about a step, since it has
 * nothing else to do and a mind's answer comes within it, then sleeping; a thread silent past
 * `timeout`, far beyond any step's thinking, is a defect.
 */
export const WORLD_WAITING = Object.freeze({ spin: 8, timeout: 120_000 });

/** How `waitPast` waits, ms. */
interface Waiting {
  /** How long it spins before it sleeps. */
  readonly spin: number;
  /** How long the thread may take to answer. */
  readonly timeout: number;
  /** What the waiter does between looks, where it has something to take in meanwhile. */
  readonly drain?: () => void;
}

/**
 * Wait until `control[index]` is past `was`: spinning up to `spin` ms first, then sleeping until
 * notified; a thread that does not answer in `timeout` ms is a defect.
 */
export function waitPast(control: Int32Array, index: number, was: number, { spin, timeout, drain }: Waiting): void {
  if (Atomics.load(control, index) > was) return;
  const until = performance.now() + spin;
  while (performance.now() < until) {
    drain?.();
    if (Atomics.load(control, index) > was) return;
  }
  const deadline = performance.now() + timeout;
  for (let now = Atomics.load(control, index); now <= was; now = Atomics.load(control, index)) {
    const left = deadline - performance.now();
    drain?.();
    if (Atomics.load(control, index) > was) return;
    if (left <= 0) throw new Error(`a minds' thread did not answer in ${timeout} ms`);
    Atomics.wait(control, index, now, drain ? Math.min(left, 5) : left);
  }
}
