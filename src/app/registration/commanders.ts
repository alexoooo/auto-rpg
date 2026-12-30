import { CLEARER } from "../../minds/command/clearer.ts";
import { FOLLOW_LEADER } from "../../minds/command/follow-leader.ts";
import { INDEPENDENT } from "../../minds/command/independent.ts";
import { MOB } from "../../minds/command/mob.ts";
import { WATCH } from "../../minds/command/watch.ts";

/**
 * **Every Commander, by its kind** (`CommanderEntry`, its defaults' `kind`), in the order a picker
 * offers them: a line here registers one.
 */
export const COMMANDERS = {
  mob: MOB,
  watch: WATCH,
  independent: INDEPENDENT,
  "follow-leader": FOLLOW_LEADER,
  clearer: CLEARER,
};
