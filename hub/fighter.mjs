/**
 * **A fighter's name in the hub's record** (`fighterId`): its mind, a preset's id or the kind of a
 * mind of its own, and the hash of its whole configuration, its own mind's every setting with it.
 */
import { createHash } from "node:crypto";
import { canonicalText } from "../src/app/hub/facts.ts";

/** A fighter's name: its mind's preset or kind, and the hash of its whole configuration (`canonicalText`). */
export const fighterId = (c) => `${typeof c.mind === "string" ? c.mind : c.mind.kind}-${createHash("sha1").update(canonicalText(c)).digest("hex").slice(0, 6)}`;
