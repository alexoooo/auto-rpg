import { catalogName, type MindPlace, type ReportNow, type Seat, type SeatSays } from "../../minds/seat/apart.ts";
import type { MenuEntry } from "../../skills/framework/menu.ts";
import type { SkillOwners } from "../../skills/framework/skills.ts";
import type { MirrorChannel, MirrorStatics } from "../../minds/mirror.ts";
import type { BodySpec } from "../../core/bodies/spec/body.ts";
import { MIND_CATALOGS } from "./catalogs.ts";
import {
  SHARED_NUMBERS, type AskCrossing, type Batch, type Carried, type Reply, type SpecNumber, type ThreadAsk, type ToldCrossing,
} from "./wire.ts";

/**
 * **One minds' thread as the world reaches it**, whatever carries the batches (Node's worker
 * threads, `src/app/node/minds.ts`; the browser's workers, `src/app/browser/worker/minds.ts`).
 */
export interface ThreadLink {
  /** Post `batch` to the thread, after every batch before it. */
  post(batch: Batch): void;
  /** Wait until the thread has answered the batch counted `seq` and every one before it. */
  wait(seq: number): void;
  /** Wait until the thread has answered `steps` step asks as far as their commands (`ANSWERED`); false on a posted fault. */
  answered(steps: number): boolean;
  /** The answers the thread has made since last asked, in order. */
  replies(): Iterable<Reply>;
  /** Let the thread go, once the batch that tells it to stop is posted. */
  stop(): void;
}

/**
 * One minds' thread as the world holds it: its link, the asks not yet sent and whose they are, the
 * batches posted, the step asks queued, and whether it was asked a step since the last dispatch.
 */
interface Thread {
  readonly link: ThreadLink;
  readonly queue: Carried[];
  readonly asking: HostedSeat[];
  posted: number;
  steps: number;
  stepping: boolean;
}

/**
 * One seat as the world holds it: its thread, its channel, what of the channel its thread has, the
 * batch its last ask went in or that it waits to be sent, its last step ask's count on its thread,
 * what its mind last said, each field as it last said it, and the engagement, menu and owners last
 * fetched for it. `at` is the world's step it was last asked to step at, and `fresh` how to make its mind
 * again, until that first happens (`place`).
 */
interface HostedSeat {
  thread: Thread;
  at: number;
  fresh: { readonly make: Queued; readonly since: ThreadAsk[] } | null;
  readonly channel: MirrorChannel;
  told: number;
  sent: number;
  stepped: number;
  queued: boolean;
  inbound: Float64Array;
  says: SeatSays;
  engagement?: ReportNow["engagement"];
  menu: readonly MenuEntry[] | null;
  owners?: SkillOwners | null;
}

/** An ask the world queues for a seat's thread, with what of the seat's channel goes with it, each spec still itself. */
interface Queued {
  readonly seat: number;
  readonly ask: ThreadAsk;
  readonly told?: readonly MirrorChannel["told"][number][];
  readonly inbound?: Float64Array;
  readonly outbound?: Float64Array;
}

/**
 * **Minds apart on `links`** (`MindPlace`, `src/minds/seat/apart.ts`): each link a host of seats
 * (`mindThread`, `src/app/apart/thread.ts`), the seats dealt to them in turn as they are made, and dealt again as
 * each first steps, by how many step on each thread (`place`): most of a level's foes are made long before they fight, and
 * some never do. Which bodies share a thread changes nothing of a bout. The channels' numbers are memory the threads
 * share. Every ask goes at once, so a thread moves each body as the world writes it; as the world
 * dispatches, a thread with several seats is told their asks are in (`Batch.decide`). A thread
 * with one seat starts its decision as soon as its motor reply is available. A body's command
 * and what its mind says with it wait for its step's answer alone (`Seat.answer`, `Seat.said`), so
 * the world carries the commands out and reads the minds while they decide; otherwise the world
 * waits on a seat only for the batch that carries its last ask. A spec goes to every thread the
 * first time any ask names it, in a batch of its own ahead of that ask, so a thread has every spec
 * a fight has named before a mind of it senses a body of it, and derives what it needs of it as it
 * arrives.
 */
export function mindThreads(links: readonly ThreadLink[]): MindPlace {
  if (links.length === 0) throw new Error("minds run apart on one thread or more");
  const pool: Thread[] = links.map((link) => ({ link, queue: [], asking: [], posted: 0, steps: 0, stepping: false }));
  const seats = new Map<number, HostedSeat>();
  const specs = new Map<BodySpec, SpecNumber>();
  let next = 0;
  let warming = -1;
  let disposed = false;
  const send = (thread: Thread, batch: Omit<Batch, "seq">) => {
    thread.posted += 1;
    thread.link.post({ ...batch, seq: thread.posted });
  };
  const flush = (thread: Thread, decideAfterReply = false) => {
    if (thread.queue.length === 0) return;
    send(thread, { asks: thread.queue.splice(0), ...(decideAfterReply ? { decideAfterReply: true } : {}) });
    for (const seated of thread.asking.splice(0)) {
      seated.sent = thread.posted;
      seated.queued = false;
    }
  };
  // `seated`'s last ask answered, and what the minds of its thread have said since heard.
  const join = (seated: HostedSeat) => {
    const { thread } = seated;
    if (seated.queued) flush(thread);
    thread.link.wait(seated.sent);
    hear(thread);
  };
  // What the minds of `thread` have said since heard.
  const hear = (thread: Thread) => {
    for (const reply of thread.link.replies()) {
      if (reply.error) throw new Error(`a mind apart failed: ${reply.error}`);
      for (const said of reply.said) {
        const one = seats.get(said.seat);
        if (!one) continue;
        if ("menu" in said) {
          one.menu = said.menu;
          continue;
        }
        if ("owners" in said) {
          one.owners = said.owners;
          continue;
        }
        if ("engagement" in said) {
          one.engagement = said.engagement;
          continue;
        }
        if (said.engagementChanged) delete one.engagement;
        // What crossed is what changed since it last said: the rest stands as it was.
        const report = said.report ? { ...one.says.report, ...said.report } as NonNullable<SeatSays["report"]> : null;
        one.says = { holder: said.holder, report };
      }
    }
  };
  // `spec`'s number, sent to every thread first where no ask has named it before.
  const numbered = (spec: BodySpec): SpecNumber => {
    let number = specs.get(spec);
    if (number === undefined) {
      specs.set(spec, number = specs.size);
      for (const thread of pool) send(thread, { asks: [], specs: [[number, spec]] });
    }
    return number;
  };
  // Asks queued for `thread`, each spec they name by its number.
  const queue = (thread: Thread, asks: readonly Queued[]) => {
    const statics = (of: MirrorStatics) => ({ ...of, spec: numbered(of.spec) });
    for (const { seat, ask, told, inbound, outbound } of asks) {
      if (ask.kind === "step") thread.steps += 1;
      const crossing: AskCrossing = ask.kind === "make" ? { ...ask, recipe: { ...ask.recipe, statics: statics(ask.recipe.statics) } } : ask;
      const tells = told?.map((entry): ToldCrossing => entry.kind === "other" ? { ...entry, spec: numbered(entry.spec) } : entry);
      thread.queue.push({ seat, ask: crossing, ...(tells ? { told: tells } : {}),
        ...(inbound ? { inbound } : {}), ...(outbound ? { outbound } : {}) });
    }
  };
  // How many of `thread`'s seats step now: at the world's step `at` or the one before it.
  const busy = (thread: Thread, at: number): number => {
    let count = 0;
    for (const seated of seats.values()) if (seated.thread === thread && seated.at >= at - 1) count++;
    return count;
  };
  // Sends what makes a seat's mind to its thread, at once: the thread makes it while the world goes on.
  const make = (seated: HostedSeat, made: Queued) => {
    queue(seated.thread, [made]);
    seated.queued = true;
    seated.thread.asking.push(seated);
    flush(seated.thread);
  };
  // As `seated` first steps, at the world's step `at`: where others step on its thread its mind is made again on the one with the
  // fewest, the last of them, as the first is the party's. The numbers it was made on stand until its second step, so it is the same mind.
  const place = (seat: number, seated: HostedSeat, at: number) => {
    const { make: made, since } = seated.fresh!;
    seated.fresh = null;
    if (busy(seated.thread, at) === 0) return;
    const to = pool.reduce((best, thread) => busy(thread, at) <= busy(best, at) ? thread : best);
    if (to === seated.thread) return;
    queue(seated.thread, [{ seat, ask: { kind: "dispose" } }]);
    flush(seated.thread);
    seated.thread = to;
    make(seated, { ...made, told: seated.channel.told.slice(0, seated.told) });
    for (const ask of since) carry(seat, seated, ask);
  };
  const carry = (seat: number, seated: HostedSeat, ask: ThreadAsk) => {
    const { channel } = seated;
    const told = channel.told.length > seated.told ? channel.told.slice(seated.told) : undefined;
    seated.told = channel.told.length;
    const inbound = channel.inbound !== seated.inbound ? (seated.inbound = channel.inbound) : undefined;
    queue(seated.thread, [{ seat, ask, ...(told ? { told } : {}), ...(inbound ? { inbound } : {}) }]);
    // One that steps alone on its thread has no other motor to answer before it can start thinking.
    const alone = ask.kind === "step" && !seated.thread.stepping && busy(seated.thread, ask.at.steps) === 1;
    if (ask.kind === "step") {
      seated.stepped = seated.thread.steps;
      seated.thread.stepping = !alone;
    }
    if (!seated.queued) {
      seated.queued = true;
      seated.thread.asking.push(seated);
    }
    flush(seated.thread, alone);
  };
  return {
    allocate: SHARED_NUMBERS,
    seat(catalog, recipe, channel, at) {
      if (disposed) throw new Error("the minds' threads were stopped");
      const seat = next++;
      const made: Queued = {
        seat,
        ask: { kind: "make", recipe: { ...recipe, catalog: catalogName(MIND_CATALOGS, catalog) }, at },
        told: channel.told.slice(),
        inbound: channel.inbound,
        outbound: channel.outbound,
      };
      const seated: HostedSeat = {
        thread: pool[seat % pool.length]!,
        at: -Infinity,
        fresh: { make: made, since: [] },
        channel,
        told: channel.told.length,
        sent: 0,
        stepped: 0,
        queued: true,
        inbound: channel.inbound,
        says: { holder: recipe.name, report: null },
        engagement: null,
        menu: null,
      };
      seats.set(seat, seated);
      make(seated, made);
      // Applying a command only waits for the motor. Its report is consumed on first read,
      // or before the next step replaces it. Each ordinary step has its own batch.
      let pendingReport = seated.sent;
      let stepBatch = 0;
      let applied = 0;
      const readReport = () => {
        if (!pendingReport) return;
        seated.thread.link.wait(pendingReport);
        hear(seated.thread);
        pendingReport = 0;
      };
      const handle: Seat = {
        ask(ask) {
          if (ask.kind === "step") {
            readReport();
            if (seated.fresh) place(seat, seated, ask.at.steps);
            seated.at = ask.at.steps;
          }
          else if (ask.kind === "idle") seated.fresh?.since.push(ask);
          carry(seat, seated, ask);
          if (ask.kind === "step") stepBatch = seated.sent;
          if (ask.kind === "dispose") seats.delete(seat);
        },
        answer() {
          if (applied === stepBatch) return;
          if (!seated.thread.link.answered(seated.stepped)) hear(seated.thread);
          pendingReport = applied = stepBatch;
        },
        said() {
          readReport();
          return seated.says;
        },
        engagement() {
          readReport();
          if (seated.engagement === undefined) {
            carry(seat, seated, { kind: "engagement" });
            join(seated);
          }
          return seated.engagement ?? null;
        },
        menu(now, asked) {
          carry(seat, seated, { kind: "menu", at: now, ...(asked ? { asked } : {}) });
          join(seated);
          return seated.menu;
        },
        owners() {
          carry(seat, seated, { kind: "owners" });
          join(seated);
          return seated.owners ?? null;
        },
      };
      return handle;
    },
    warm(catalog, recipe, channel, at) {
      if (disposed) throw new Error("the minds' threads were stopped");
      const made = { ...recipe, catalog: catalogName(MIND_CATALOGS, catalog) };
      for (const thread of pool) {
        // A seat of its own, below every fight's, made, stepped once and let go in one batch that nothing waits on.
        const seat = warming--;
        queue(thread, [
          {
            seat,
            ask: { kind: "make", recipe: made, at },
            told: channel.told.slice(),
            inbound: channel.inbound,
            outbound: new Float64Array(channel.outbound.length),
          },
          { seat, ask: { kind: "step", at } },
          { seat, ask: { kind: "dispose" } },
        ]);
        flush(thread);
      }
    },
    dispatch() {
      for (const thread of pool) {
        flush(thread);
        if (thread.stepping) send(thread, { asks: [], decide: true });
        thread.stepping = false;
      }
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      let failed = false;
      let failure: unknown;
      for (const thread of pool) {
        try {
          flush(thread);
          send(thread, { asks: [], stop: true });
        }
        catch (error) { if (!failed) {
          failed = true;
          failure = error;
        } }
        finally {
          try { thread.link.stop(); }
          catch (error) { if (!failed) {
            failed = true;
            failure = error;
          } }
        }
      }
      seats.clear();
      if (failed) throw failure;
    },
  };
}
