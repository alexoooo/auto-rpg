import type { Entrant } from "../../minds/index.ts";
import { NOOP_MIND, NOOP_PRESETS } from "./mind.ts";

/** **No-op**: a mind that does nothing, the least a mind can cost. */
export const NOOP: Entrant = Object.freeze({ name: "noop", minds: [NOOP_MIND], presets: NOOP_PRESETS });
