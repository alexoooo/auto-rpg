import type { BuiltBody } from "./build/build-body.ts";
import { checkConfiguration } from "./build/configurations.ts";
import type { ConfigurationName } from "./spec/body.ts";
import { rootSegment } from "./read-body.ts";
import { createAssist, type AssistCeiling, type BodyAssist } from "./assist.ts";
import type { CommandRing } from "./command-delay.ts";

/** **A body's assist and configuration requests on their way to it**, through its command ring (`commandPipeline`). */
export interface CommandPipeline {
  /** The body's assist, which gives what was asked the ring's delay ago. */
  readonly help: BodyAssist;
  /** Its memory: the configuration requests asked this step and not yet sent, two numbers each (`CommandSlot.requests`). */
  readonly posed: { readonly asked: number[] };
  /** Asks that `segment` take `configuration`, with this step's command. */
  request(segment: string, configuration: ConfigurationName): void;
  /**
   * Sends the step's ask of the assist and its configuration requests, and applies those sent
   * the ring's delay ago. Called once a step at `full`, before the driver sends the muscles'
   * command and advances the ring.
   */
  settle(): void;
  /** Drops what was asked this step. Called as the body leaves `full`, where the driver empties the ring. */
  reset(): void;
}

/** The assist of `built` under `ceiling` and its configuration requests, each waiting in `ring` for its command's step. */
export function commandPipeline(built: BuiltBody, ring: CommandRing, ceiling: AssistCeiling): CommandPipeline {
  const help = createAssist(built, rootSegment(built), ceiling, ring);
  const posed = { asked: [] as number[] };
  const model = built.configurations.model;
  return {
    help,
    posed,
    request(segment, configuration) {
      const code = checkConfiguration(model, segment, configuration);
      posed.asked.push(code, model[code]!.configurations.indexOf(configuration));
    },
    settle() {
      help.apply();
      const sent = ring.written().requests;
      sent.length = 0;
      for (let i = 0; i < posed.asked.length; i++) sent.push(posed.asked[i]!);
      posed.asked.length = 0;
      const due = ring.applied();
      if (due === null) return;
      const requests = due.requests;
      for (let i = 0; i < requests.length; i += 2) {
        const entry = model[requests[i]!]!;
        built.configurations.requestOne(entry.segment, entry.configurations[requests[i + 1]!]!);
      }
      requests.length = 0;
    },
    reset() {
      posed.asked.length = 0;
    },
  };
}
