/**
 * **Whom the work is on** (`hub/focus.json`), the owner's to change: `fighters`, each a body and what
 * it holds, none meaning everyone; and `cases`, the fingerprint's cases played where `--only` names none
 * (`scripts/fingerprint.mjs`). The hub refuses a request that names any other fighter (`outside`), and
 * draws no other as an opponent. The Crypt's own foes are named by no request, and stay. Read each time
 * it is asked, so a change of it needs no restart.
 */
import { readFileSync } from "node:fs";
import { lacksFile } from "../src/app/hub/facts.ts";
import { isBodyModel } from "../src/core/bodies/models.ts";

const FILE = new URL("./focus.json", import.meta.url);
export const readFocus = () => JSON.parse(readFileSync(FILE, "utf8"));

/** Whether the work is on `fighter`, `{ body, loadout }`; one with no loadout named is told by its body alone. */
export const inFocus = ({ body, loadout }, { fighters } = readFocus()) => !fighters.length
  || fighters.some((one) => one.body === body && (loadout === undefined || one.loadout.join() === loadout.join()));

/** Whether the hub may draw the fighter of configuration `c` as an opponent: the work is on it, and its AI's file, where it plays one, is here. */
export const drawable = (c) => inFocus(c) && !lacksFile(c);

/**
 * What the fighters worked on hold on `body`, by its name, an empty hand only where both are; null where the work is on everyone. A
 * measurement of a body with each thing it may hold plays these alone.
 */
export const itemsOf = (body, { fighters } = readFocus()) => !fighters.length ? null
  : [...new Set(fighters.filter((one) => one.body === body).flatMap(({ loadout }) => {
    const items = loadout.filter((item) => item !== "empty");
    return items.length ? items : ["empty"];
  }))];

/** A fighter as an entrant names it, `mind/body/left,right`, before any `+skill/variation`. */
const ENTRANT = /^[^/]+\/([^/]+)\/([^/,+]+),([^/,+]+)(?:\+|$)/;

/** The fighter `value` is: a configuration's, an entrant's, or that of an id among `known`; null for anything else. */
function fighterIn(value, known) {
  if (typeof value === "string") {
    const [, body, left, right] = ENTRANT.exec(value) ?? [];
    return known.get(value) ?? (body && isBodyModel(body) ? { body, loadout: [left, right] } : null);
  }
  return isBodyModel(value.body) ? { body: value.body, loadout: Array.isArray(value.loadout) ? value.loadout : undefined } : null;
}

/** The first fighter anywhere in `asked` the work is not on, said in words, or null; `known` gives the record's by id. */
export function outside(asked, known, focus = readFocus()) {
  if (asked === null || typeof asked !== "object" && typeof asked !== "string") return null;
  const fighter = fighterIn(asked, known);
  if (fighter && !inFocus(fighter, focus)) return `${fighter.body}${fighter.loadout ? ` holding ${fighter.loadout.join(" and ")}` : ""}`;
  if (typeof asked === "string") return null;
  for (const value of Object.values(asked)) {
    const found = outside(value, known, focus);
    if (found) return found;
  }
  return null;
}
