import { engagementSnapshot } from "../../minds/engagement.ts";
import { SAID_FIELDS, saidNow, seatHost, type ReportNow, type SaidReport, type SeatAsk } from "../../minds/seat/apart.ts";
import type { MirrorChannel } from "../../minds/seat/mirror-channel.ts";
import type { BodySpec } from "../../core/bodies/spec/body.ts";
import { MIND_CATALOGS } from "./catalogs.ts";
import { loadBatchData } from "./load-data.ts";
import { ANSWERED, DONE, FAILED, type AskCrossing, type Batch, type Reply, type Said, type SpecNumber, type ToldCrossing } from "./wire.ts";
import { deriveSensed } from "../../skills/perception/openings.ts";
import { sensedSpec } from "../../core/bodies/senses.ts";

/** What a minds' thread says of a value thrown: its stack, where it has one. */
const thrownText = (error: unknown): string => error instanceof Error && error.stack !== undefined ? error.stack : String(error);

/** What `mindBatches` is given. */
interface MindBatchesOptions {
  /** The counters the thread shares with the world. */
  readonly control: Int32Array;
  /** Sends an answer to the world. */
  send(reply: Reply): void;
}

/**
 * What a seat last said, as its thread keeps it: its report's fields, who has its body, its phase
 * and its engagement's snapshot.
 */
interface Sent {
  said: SaidReport | null;
  holder: string | null;
  phase: string | null;
  engagement: ReportNow["engagement"];
}

/**
 * **A minds' thread answering its batches, whatever carries them** (Node's worker threads,
 * `src/app/node/mind-worker.ts`; the browser's workers, `src/app/browser/worker/mind.worker.ts`):
 * each batch's new minds' data loaded (`loadBatchData`), the batch carried out (`mindThread`), each
 * step ask counted answered on `control` (`ANSWERED`) as it is, then the batch answered by `send`
 * and counted done (`DONE`). Once a batch fails, each later one is answered with its error, its
 * step asks counted. What each seat says crosses by copy: an answer `send` cannot carry is
 * answered again with that error.
 */
export function mindBatches({ control, send }: MindBatchesOptions): (batch: Batch) => Promise<void> {
  const count = (index: number, value: number) => {
    Atomics.store(control, index, value);
    Atomics.notify(control, index);
  };
  const thread = mindThread(steps => count(ANSWERED, steps));
  let failed: string | null = null;
  let answered = 0;
  return async (batch) => {
    answered += batch.asks.filter(({ ask }) => ask.kind === "step").length;
    let reply: Reply;
    try {
      if (failed === null) {
        await loadBatchData(batch);
        reply = thread.handle(batch);
      }
      else reply = { seq: batch.seq, said: [], error: failed };
    } catch (error) { reply = { seq: batch.seq, said: [], error: thrownText(error) }; }
    if (reply.error !== undefined) failed = reply.error;
    try { if (reply.said.length || reply.error !== undefined) send(reply); }
    catch (error) {
      failed = thrownText(error);
      send({ seq: batch.seq, said: [], error: failed });
    }
    if (failed !== null) Atomics.store(control, FAILED, 1);
    count(ANSWERED, answered);
    count(DONE, batch.seq);
    if (batch.decideAfterReply && failed === null) {
      try { thread.decide(); }
      catch (error) {
        failed = thrownText(error);
        Atomics.store(control, FAILED, 1);
        send({ seq: batch.seq, said: [], error: failed });
      }
    }
  };
}

/**
 * **A minds' thread's batches carried out** (`mindThreads`, `src/app/apart/host.ts`): a host of
 * seats (`seatHost`) that carries out each batch's asks in order on the channels' shared numbers.
 * After writing the command into shared memory, it signals `answered`, then gathers the changed
 * report fields. Decisions run after a sole seat replies, when the world dispatches, or before the
 * seat's next ask. Inspection reads the retained snapshot without advancing a decision.
 * Sensed shapes are derived once as each spec arrives (`deriveSensed`).
 */
export function mindThread(answered: (steps: number) => void): { handle(batch: Batch): Reply; decide(): void } {
  const host = seatHost(MIND_CATALOGS);
  const channels = new Map<number, MirrorChannel>();
  // The specs the world has sent, by their numbers.
  const specs = new Map<SpecNumber, BodySpec>();
  const specOf = (number: SpecNumber): BodySpec => {
    const spec = specs.get(number);
    if (!spec) throw new Error(`no spec ${number} was sent`);
    return spec;
  };
  const asked = (ask: Exclude<AskCrossing, { kind: "engagement" }>): SeatAsk => {
    if (ask.kind !== "make") return ask;
    return { ...ask, recipe: { ...ask.recipe, statics: { ...ask.recipe.statics, spec: specOf(ask.recipe.statics.spec) } } };
  };
  const told = (entry: ToldCrossing): MirrorChannel["told"][number] => {
    if (entry.kind !== "other") return entry;
    return { ...entry, spec: sensedSpec(specOf(entry.spec)) };
  };
  // The detailed engagement stays here until read. Its top-level getters can change on the same object.
  const sent = new Map<number, Sent>();
  // The step asks carried out, ever: every one of a batch once it is answered, failed or not.
  let steps = 0;
  // The seats whose step is answered and whose decision waits, in the order asked.
  const deciding: number[] = [];
  const decide = (seat: number) => {
    deciding.splice(deciding.indexOf(seat), 1);
    host.decide(seat);
  };
  const saying = (seat: number, replies: Said[]) => {
    const { holder, report } = host.says(seat);
    const last = sent.get(seat)!;
    const said = report ? saidNow(report, last.said) : null;
    const phase = report?.phase ?? null;
    const engagement = engagementSnapshot(report?.engagement ?? null, last.engagement);
    const changed = engagement !== last.engagement;
    if (said === last.said && holder === last.holder && phase === last.phase && !changed) return;
    const fields: Record<string, unknown> = {};
    if (said) {
      if (!last.said || last.phase !== phase) fields.phase = phase;
      for (const key of SAID_FIELDS) if (!last.said || said[key] !== last.said[key]) fields[key] = said[key];
    }
    replies.push({ seat, holder, report: said ? fields : null, ...(changed ? { engagementChanged: true } : {}) });
    last.said = said;
    last.holder = holder;
    last.phase = phase;
    if (changed) last.engagement = engagement;
  };
  const finishDecisions = () => { while (deciding.length > 0) decide(deciding[0]!); };
  return {
    decide: finishDecisions,
    handle(batch) {
      let end = steps;
      for (const { ask } of batch.asks) if (ask.kind === "step") end += 1;
      // What each seat says crosses by copy: a value that cannot be copied fails the batch, said as its error.
      try {
        const said: Said[] = [];
        for (const [number, spec] of batch.specs ?? []) {
          specs.set(number, spec);
          deriveSensed(spec);
        }
        for (const { seat, ask: crossing, told: tells, inbound, outbound } of batch.asks) {
          if (crossing.kind === "engagement") {
            said.push({ seat, engagement: sent.get(seat)!.engagement });
            continue;
          }
          const ask = asked(crossing);
          let channel = channels.get(seat);
          if (!channel) {
            if (ask.kind !== "make" || !inbound || !outbound) throw new Error(`seat ${seat} is asked before it is made`);
            channel = { inbound, outbound, told: [], heard: 0 };
            channels.set(seat, channel);
            sent.set(seat, { said: null, phase: null, engagement: null, holder: null });
          }
          if (deciding.includes(seat)) decide(seat);
          if (tells) for (const entry of tells) channel.told.push(told(entry));
          if (inbound) channel.inbound = inbound;
          host.handle(seat, ask, channel);
          switch (ask.kind) {
            case "make":
              saying(seat, said);
              break;
            case "step":
              steps += 1;
              answered(steps);
              saying(seat, said);
              deciding.push(seat);
              break;
            case "menu":
              said.push({ seat, menu: host.menu(seat) });
              break;
            case "owners":
              said.push({ seat, owners: host.owners(seat) });
              break;
            case "dispose":
              channels.delete(seat);
              sent.delete(seat);
              break;
            case "idle": break;
            default: {
              const never: never = ask;
              throw new Error(`no ask ${JSON.stringify(never)}`);
            }
          }
        }
        if (batch.decide) finishDecisions();
        return { seq: batch.seq, said };
      } catch (error) {
        return { seq: batch.seq, said: [], error: thrownText(error) };
      } finally {
        steps = end;
      }
    },
  };
}
