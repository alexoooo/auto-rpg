/**
 * **The hub's record** (`openRecord`): the facts the hub and its skill workflow write
 * (`src/app/hub/facts.ts`), in a SQLite file Git does not keep (`RECORD`), a row each in the order
 * written. They are read once, when it is opened, and held, frozen; a fact appended joins them, so a
 * reader asks for them as often as it likes and parses nothing. A fact's bouts (a `tried`'s, a
 * `lapses`') are megabytes a reading and read by few: they are kept apart, a row of `bouts` named
 * by their fact, and read only when asked for (`boutsOf`).
 */
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";

/** Where the hub keeps its record, from the repository's root. */
export const RECORD = ".cache/hub/record.sqlite";

/** `value` and everything in it frozen. */
const frozen = (value) => {
  if (value && typeof value === "object" && !Object.isFrozen(value)) {
    for (const inner of Object.values(value)) frozen(inner);
    Object.freeze(value);
  }
  return value;
};

/**
 * The record at `path` (`RECORD` under the repository's root, or a test's own), made where there
 * is none: `facts()`, every fact in the order written, the same frozen array until one is appended;
 * `record(...facts)`, append them, each fact's `bouts` kept apart; `boutsOf(fact)`, a fact's bouts
 * as written, or null where it kept none.
 */
export function openRecord(path) {
  mkdirSync(dirname(resolve(path)), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec(`PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS facts (seq INTEGER PRIMARY KEY, at TEXT, type TEXT NOT NULL, task TEXT, fighter TEXT, fact TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS bouts (fact INTEGER PRIMARY KEY REFERENCES facts (seq), bouts TEXT NOT NULL);`);
  const addFact = db.prepare("INSERT INTO facts (at, type, task, fighter, fact) VALUES (?, ?, ?, ?, ?)");
  const addBouts = db.prepare("INSERT INTO bouts (fact, bouts) VALUES (?, ?)");
  const readBouts = db.prepare("SELECT bouts FROM bouts WHERE fact = ?");
  /** Each fact held, by its row, and whether it kept bouts. */
  const rowOf = new WeakMap(), withBouts = new Set();
  const held = [];
  const hold = (seq, fact, kept) => {
    rowOf.set(frozen(fact), seq);
    if (kept) withBouts.add(seq);
    held.push(fact);
  };
  const kept = new Set(db.prepare("SELECT fact FROM bouts").all().map(({ fact }) => fact));
  for (const { seq, fact } of db.prepare("SELECT seq, fact FROM facts ORDER BY seq").all()) hold(seq, JSON.parse(fact), kept.has(seq));
  let facts = Object.freeze([...held]);
  return {
    facts: () => facts,
    record(...written) {
      const added = [];
      db.exec("BEGIN");
      try {
        for (const fact of written) {
          const { bouts, ...rest } = fact, apart = Array.isArray(bouts), stored = apart ? rest : fact;
          const { lastInsertRowid } = addFact.run(stored.at ?? null, stored.type, stored.task ?? null, stored.fighter ?? null, JSON.stringify(stored));
          if (apart) addBouts.run(lastInsertRowid, JSON.stringify(bouts));
          added.push([Number(lastInsertRowid), structuredClone(stored), apart]);
        }
        db.exec("COMMIT");
      } catch (error) { db.exec("ROLLBACK"); throw error; }
      for (const one of added) hold(...one);
      facts = Object.freeze([...held]);
    },
    boutsOf(fact) {
      const seq = rowOf.get(fact);
      return seq !== undefined && withBouts.has(seq) ? JSON.parse(readBouts.get(seq).bouts) : null;
    },
    close: () => db.close(),
  };
}
