import { standReady, tumbling, type GroundReading } from "../../../control/ground-reading.ts";
import type { Sight } from "../../decider.ts";
import type { PartLookup } from "../../../parts/lookup.ts";
import type { PartConfig } from "../../../parts/parts.ts";
import type { OptionRecord } from "../contract/context.ts";
import { handSet } from "../../../core/hand-set.ts";

/** A body standing ready this long (`standReady`) with no try under way has risen, s: its rise is over. */
const READY_HOLD = handSet({
  name: "READY_HOLD", sort: "own",
  says: "How long a body must read as standing ready, s, before the Mind takes its rise as over.",
  value: .1,
});

/**
 * How upright a body on its feet holds its trunk (`GroundReading.upright`, the cosine of its lean):
 * a squat or a climb holds it above, a body lying on its back with its feet planted below, however
 * its supports read on a step its trunk does not bear: on its feet means the trunk within 60
 * degrees of upright.
 */
const TRUNK_UP = handSet({
  name: "TRUNK_UP", sort: "own",
  says: "How upright a body on its feet holds its trunk, as the cosine of its lean: within 60 degrees of upright.",
  value: .5,
});

/**
 * **On its feet**: read standing or crouched, or its feet bearing it (`GroundReading.onFeet`) while
 * its position is read between, its trunk up (`TRUNK_UP`).
 */
export const onFeet = (g: GroundReading): boolean =>
  (g.onFeet || g.position === "standing" || g.position === "crouch") && g.upright >= TRUNK_UP;

/**
 * **The memory of a body's rise** (`riseMemory`): whether its rise runs (`rising`); the seconds
 * it has stood ready (`ready`) and been braced tumbling off its feet (`tumbled`); the version of its
 * record's tries it last read (`noted`); and the world's time it last read, s (`at`), null before
 * the first.
 */
interface RiseState {
  rising: boolean;
  ready: number;
  tumbled: number;
  noted: number;
  at: number | null;
}

/** **A body's rise memory** (`riseMemory`): its memory, and the reading that keeps it, once a decision. */
export interface RiseMemory {
  readonly state: RiseState;
  read(sight: Sight): void;
}

/**
 * **What a body's reader keeps of its rise**, read once a decision, each count the seconds since
 * the decision before (the world's time, `BodyView.time`): whether its rise runs, from the
 * decision the body is down until it has stood ready (`standReady`, `READY_HOLD`) with no try
 * under way, an action neither ended nor a brace (`TechniquePart.braces`); and the seconds it has
 * been braced tumbling off its feet (`tumbling`) since the rise began or a try in `record` last
 * ended.
 */
export function riseMemory(record: OptionRecord, parts: PartLookup, techniques: readonly PartConfig[]): RiseMemory {
  const braces = new Set(techniques.filter((config) => parts.of("technique", config).braces).map((config) => config.kind));
  const state: RiseState = { rising: false, ready: 0, tumbled: 0, noted: record.state.version, at: null };
  return {
    state,
    read(sight: Sight): void {
      const view = sight.view;
      const g = view.ground;
      const dt = state.at === null ? 0 : view.time - state.at;
      state.at = view.time;
      if (state.noted !== record.state.version) {
        state.noted = record.state.version;
        state.tumbled = 0;
      }
      if (!state.rising && view.down) {
        state.rising = true;
        state.ready = 0;
        state.tumbled = 0;
      }
      if (!state.rising) return;
      let trying = false;
      let bracing = false;
      for (const action of sight.report.actions) {
        if (braces.has(action.action)) bracing = true;
        else trying ||= !action.stage.startsWith("ended:");
      }
      if (bracing && g && !onFeet(g) && tumbling(g)) state.tumbled += dt;
      state.ready = !trying && standReady(view) ? state.ready + dt : 0;
      if (state.ready >= READY_HOLD) state.rising = false;
    },
  };
}
