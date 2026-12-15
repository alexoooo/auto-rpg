/**
 * **A fault sized in the stored bouts** (`POST /sizes`, `hub/server.mjs`): how often a row of a
 * kind a bout's lapses keep comes, of those a condition holds for, and the falls with nothing
 * touching that follow one against any other second: whether a fault is behind the falls before a
 * mend is built for it. Falls kept from bouts and replayed show a fault and over-draw it (the long
 * double support, mended twice on 20 kept falls, came before 4 in a hundred of them).
 *
 * A row is read by its fields' names, read from its tuple type's declaration (`ROWS`), so a field
 * added or moved there moves here; a name its type repeats is read the second time with a 2. The
 * condition is data and nothing posted runs: clauses each `{ field, op, value }`, `field` the row's
 * (`r.<name>`) or the row before it of its kind in the bout (`p.<name>`; a clause on `p` fails for
 * the first, so under `none` it passes), all of `where` to hold, of `any`'s lists of clauses one to
 * hold wholly, and of `none`'s none. Beside the type's names, each row has two the hub works out
 * (`DERIVED`). A count this cannot say is read by hand once and then decided on.
 */
import { readFileSync } from "node:fs";

const FEET = "src/evaluation/feet.ts", FACTS = "src/app/hub/facts.ts";
/**
 * The kinds of row read, each where a side's lapses keep it, its tuple type, the field it begins at
 * and the one its length or end is in (none, it is an instant).
 */
export const ROWS = {
  lifts: { file: FEET, type: "Lift", start: "time", length: "took" },
  landings: { file: FEET, type: "Slid", start: "time", length: "seconds", of: (side) => side.landings?.[1] },
  starts: { file: FEET, type: "Start", start: "time", length: "seconds" },
  stops: { file: FEET, type: "Stop", start: "time", length: "seconds" },
  unheld: { file: FEET, type: "Unheld", start: "from", end: "to" },
  walks: { file: FEET, type: "Walk", start: "from", length: "seconds" },
  falls: { file: FACTS, type: "Fall", start: "time" },
  ends: { file: FACTS, type: "StrikeEnd", start: "began" },
};
/**
 * The values the hub works out of a row: `since`, the seconds from the end of the row before it of
 * its kind to its start (a lift's, the double support before it: this lift less the last landing;
 * null, the first); and of a lift, `wayOff`, the way its sole was asked to go off the way the pelvis
 * faced, deg, either side alike (0 ahead, 90 aside, 180 back). A lift keeps the facing, not the way
 * the body went.
 */
const DERIVED = { since: () => true, wayOff: (kind) => kind === "lifts" };
/** The clauses' operators. */
const OPS = {
  "=": (x, v) => x === v, "!=": (x, v) => x !== v,
  "<": (x, v) => x !== null && x < v, "<=": (x, v) => x !== null && x <= v, ">": (x, v) => x !== null && x > v, ">=": (x, v) => x !== null && x >= v,
  starts: (x, v) => typeof x === "string" && x.startsWith(v), in: (x, v) => v.includes(x),
};

/** The field names, in order, of `type <name> = readonly [ ... ]` in `file` (repository-relative), a repeated name with its count. */
export function fieldsOf(root, file, name) {
  const text = readFileSync(new URL(file, root), "utf8"), at = text.search(new RegExp(`type ${name} = readonly \\[`));
  if (at < 0) throw new Error(`no tuple type ${name} in ${file}`);
  const parts = [];
  let depth = 0, part = "";
  for (let i = text.indexOf("[", at) + 1; i < text.length; i++) {
    const c = text[i];
    if (depth === 0 && (c === "]" || c === ",")) { parts.push(part); part = ""; if (c === "]") break; continue; }
    if ("[(<".includes(c)) depth++;
    if ("])>".includes(c)) depth--;
    part += c;
  }
  const seen = new Map();
  return parts.map((p) => p.trim()).filter(Boolean).map((p) => {
    const field = p.match(/^(\w+)\??\s*:/)?.[1];
    if (!field) throw new Error(`${name}: an unnamed field, ${p}`);
    const n = (seen.get(field) ?? 0) + 1;
    seen.set(field, n);
    return n === 1 ? field : `${field}${n}`;
  });
}

/** Each kind's field names (`fieldsOf`) as the code at `root` (a file URL of the repository, ending in /) declares them. */
export const rowNames = (root) => Object.fromEntries(Object.entries(ROWS).map(([kind, { file, type }]) => [kind, fieldsOf(root, file, type)]));

/** What is wrong with asking `kind` where `where` and `any` hold (each clause against `names`), or null. */
export function sizeFaults(names, { rows: kind, where = [], any = [], none = [], within }) {
  if (!ROWS[kind]) return `rows: one of ${Object.keys(ROWS).join(", ")}`;
  if (!(Number.isFinite(within) && within > 0 && within <= 10)) return "within: the seconds after a row a fall follows it in, above 0 and at most 10";
  if (!Array.isArray(where) || ![any, none].every((lists) => Array.isArray(lists) && lists.every(Array.isArray))) return "where: a list of clauses; any and none: lists of lists of clauses";
  const known = [...names[kind], ...Object.keys(DERIVED).filter((one) => DERIVED[one](kind))];
  for (const clause of [...where, ...any.flat(), ...none.flat()]) {
    const { field, op, value } = clause ?? {}, [side, name] = String(field).split(".");
    if (!(side === "r" || side === "p") || !known.includes(name)) return `field: r.<name> (the row) or p.<name> (the row before it of its kind), its name of ${kind}'s: ${known.join(", ")}`;
    if (!OPS[op]) return `op: one of ${Object.keys(OPS).join(", ")}`;
    const need = op === "in" ? "a list" : op === "starts" ? "a string" : op === "=" || op === "!=" ? "a value" : "a number";
    const fits = need === "a list" ? Array.isArray(value) : need === "a string" ? typeof value === "string" : need === "a number" ? Number.isFinite(value) : value !== undefined;
    if (!fits) return `value: ${need} for ${field} ${op}`;
  }
  return null;
}

/** A side's rows of `kind`, each by its field names with the hub's own (`DERIVED`). */
function rowsOf(side, kind, names) {
  const { start, length, end, of } = ROWS[kind], kept = (of ? of(side) : side[kind]) ?? [];
  const objects = kept.map((row) => Object.fromEntries(names.map((name, k) => [name, row[k] ?? null])));
  const endOf = (o) => end ? o[end] ?? o[start] : o[start] + (o[length] ?? 0);
  objects.forEach((o, k) => {
    o.since = k ? o[start] - endOf(objects[k - 1]) : null;
    if (kind === "lifts") { const way = ((o.way % 360) + 360) % 360; o.wayOff = way > 180 ? 360 - way : way; }
  });
  return objects;
}

const holds = (clauses, r, p) => clauses.every(({ field, op, value }) => {
  const [side, name] = field.split("."), row = side === "r" ? r : p;
  return row !== null && OPS[op](row[name] ?? null, value);
});

/** Mean and its error over bouts of one value a bout. */
function perBout(values) {
  const n = values.length, mean = values.reduce((a, b) => a + b, 0) / n;
  const se = n > 1 ? Math.sqrt(values.reduce((a, b) => a + (b - mean) ** 2, 0) / (n - 1) / n) : null;
  return { mean: round(mean), se: se === null ? null : round(se) };
}
const round = (x) => Math.round(x * 10000) / 10000;

/**
 * Asked `kind` where `where`, `any` and `none` hold, over `bouts` (each its side's lapses first): the bouts
 * read; its rows a bout and those that hold; the share of those followed within `within` s by a
 * fall with nothing touching, against the share of all the bouts' seconds that lie within
 * `within` s before one (a row that came at random seconds follows one as often); and of those
 * falls, the share one came before.
 */
export function sized(bouts, names, { rows: kind, where = [], any = [], none = [], within }) {
  let held = 0, followed = 0, seconds = 0, before = 0, falls = 0, after = 0;
  const all = [], counted = [];
  for (const bout of bouts) {
    const side = bout.lapses[0], rows = rowsOf(side, kind, names[kind]), start = ROWS[kind].start;
    const untouched = side.falls.filter(([, touched]) => !touched).map(([time]) => time);
    const matched = rows.filter((r, k) => { const p = rows[k - 1] ?? null;
      return holds(where, r, p) && (!any.length || any.some((one) => holds(one, r, p))) && !none.some((one) => holds(one, r, p)); });
    all.push(rows.length); counted.push(matched.length); held += matched.length;
    followed += matched.filter((r) => untouched.some((t) => t > r[start] && t <= r[start] + within)).length;
    falls += untouched.length;
    after += untouched.filter((t) => matched.some((r) => t > r[start] && t <= r[start] + within)).length;
    seconds += bout.time;
    let reach = 0;
    for (const t of untouched) { const from = Math.max(0, t - within, reach); if (t > from) before += t - from; reach = Math.max(reach, t); }
  }
  return {
    bouts: bouts.length, rows: perBout(all), held: perBout(counted),
    followed: held ? round(followed / held) : null, anySecond: seconds ? round(before / seconds) : null,
    untouched: perBout(bouts.map((b) => b.lapses[0].falls.filter(([, touched]) => !touched).length)),
    fallsAfter: falls ? round(after / falls) : null, counts: { held, followed, falls, after },
    reads: `a fall follows a row within ${within} s after its ${ROWS[kind].start}; a clause on p fails where no row is before, so under none it passes; `
      + "since is from the end of the row before to this one's start",
  };
}
