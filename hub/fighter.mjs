/** **A fighter's name in the hub's record** (`fighterId`): its mind and the hash of its whole configuration. */
import { createHash } from "node:crypto";

/** A key's text for a value: its JSON with every object's keys sorted. */
const canonical = (value) => JSON.stringify(value, (_, v) => v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, v[k]])) : v);

/** A fighter's name: its mind and the hash of its whole configuration. */
export const fighterId = (c) => `${c.mind}-${createHash("sha1").update(canonical(c)).digest("hex").slice(0, 6)}`;
