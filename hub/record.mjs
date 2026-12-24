/**
 * **The hub's record** (`openRecord`): the facts the hub and its skill workflow write
 * (`src/app/hub/facts.ts`), in a SQLite file Git does not keep (`RECORD`), a row each in the order
 * written. They are read once, when it is opened, and held, frozen; a fact appended joins them, so a
 * reader asks for them as often as it likes and parses nothing. A fact's bouts (a `tried`'s, a
 * `lapses`') are read by few: they are kept apart, a row of `bouts` named by their fact, and read
 * only when asked for (`boutsOf`). Each keeps how it ended for good. Its lapses, every lift and
 * touch of it, are megabytes a play and read of the newest alone: they are kept packed, a row of
 * `lapses`, for the `DETAILED` newest plays. It is one file on one disk, so the hub
 * copies it beside itself (`copy`), the newest `COPIES` kept. A fact written before a Mind's
 * settings were renamed is read under today's names (`renamedRecord`), its fighters' ids and its
 * bouts' with it; the file keeps it as written.
 */
import { mkdirSync, readdirSync, rmSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { backup, DatabaseSync } from "node:sqlite";
import { zstdCompressSync, zstdDecompressSync } from "node:zlib";
import { renamedIds, renamedRecord } from "../src/app/hub/facts.ts";
import { fighterId } from "./fighter.mjs";

/** Where the hub keeps its record, from the repository's root. */
export const RECORD = ".cache/hub/record.sqlite";

/** How many copies of the record are kept, the newest, each as large as it; and how often the hub makes one, ms. */
export const COPIES = 1, COPY_EVERY = 24 * 60 * 60 * 1000;

/** How many plays, the newest, keep their bouts' lapses. */
export const DETAILED = 20;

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
 * as written (their opponents under today's ids), their lapses with them on the `DETAILED` newest plays, or null where it kept none; `copy()`, a copy of it as it stands (SQLite's own
 * backup) in `copies/` beside it, named by when, the older past `COPIES` deleted: its path.
 */
export function openRecord(path) {
  mkdirSync(dirname(resolve(path)), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec(`PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS facts (seq INTEGER PRIMARY KEY, at TEXT, type TEXT NOT NULL, task TEXT, fighter TEXT, fact TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS bouts (fact INTEGER PRIMARY KEY REFERENCES facts (seq), bouts TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS lapses (fact INTEGER PRIMARY KEY REFERENCES facts (seq), lapses BLOB NOT NULL);`);
  const addFact = db.prepare("INSERT INTO facts (at, type, task, fighter, fact) VALUES (?, ?, ?, ?, ?)");
  const addBouts = db.prepare("INSERT INTO bouts (fact, bouts) VALUES (?, ?)");
  const readBouts = db.prepare("SELECT bouts FROM bouts WHERE fact = ?");
  const addLapses = db.prepare("INSERT INTO lapses (fact, lapses) VALUES (?, ?)"), readLapses = db.prepare("SELECT lapses FROM lapses WHERE fact = ?");
  const dropLapses = db.prepare("DELETE FROM lapses WHERE fact NOT IN (SELECT fact FROM lapses ORDER BY fact DESC LIMIT ?)");
  /** Keep a fact's `bouts` under its row `seq`: how each ended, and their lapses apart where any kept them. */
  const keepBouts = (seq, bouts) => {
    addBouts.run(seq, JSON.stringify(bouts.map(({ lapses: _, ...bout }) => bout)));
    if (!bouts.some((bout) => bout.lapses)) return;
    addLapses.run(seq, zstdCompressSync(JSON.stringify(bouts.map((bout) => bout.lapses ?? null))));
    dropLapses.run(DETAILED);
  };
  /** The bouts kept under the row `seq`, each with its lapses where they are kept still. */
  const keptBouts = (seq) => {
    const bouts = JSON.parse(readBouts.get(seq).bouts), row = readLapses.get(seq);
    if (!row) return bouts;
    const lapses = JSON.parse(zstdDecompressSync(row.lapses).toString("utf8"));
    return bouts.map((bout, k) => lapses[k] ? { ...bout, lapses: lapses[k] } : bout);
  };
  /** Each fact held, by its row, and whether it kept bouts. */
  const rowOf = new WeakMap(), withBouts = new Set();
  const held = [];
  const hold = (seq, fact, kept) => {
    rowOf.set(frozen(fact), seq);
    if (kept) withBouts.add(seq);
    held.push(fact);
  };
  const kept = new Set(db.prepare("SELECT fact FROM bouts").all().map(({ fact }) => fact));
  const rows = db.prepare("SELECT seq, fact FROM facts ORDER BY seq").all();
  const { value: written, ids } = renamedRecord(rows.map(({ fact }) => JSON.parse(fact)), fighterId);
  rows.forEach(({ seq }, k) => hold(seq, written[k], kept.has(seq)));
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
          if (apart) keepBouts(lastInsertRowid, bouts);
          added.push([Number(lastInsertRowid), structuredClone(stored), apart]);
        }
        db.exec("COMMIT");
      } catch (error) { db.exec("ROLLBACK"); throw error; }
      for (const one of added) hold(...one);
      facts = Object.freeze([...held]);
    },
    boutsOf(fact) {
      const seq = rowOf.get(fact);
      return seq !== undefined && withBouts.has(seq) ? renamedIds(keptBouts(seq), ids) : null;
    },
    async copy() {
      const dir = join(dirname(resolve(path)), "copies"), name = basename(path, ".sqlite");
      mkdirSync(dir, { recursive: true });
      const to = join(dir, `${name}-${new Date().toISOString().replace(/[:.]/g, "-")}.sqlite`);
      await backup(db, to);
      const kept = readdirSync(dir).filter((file) => file.startsWith(`${name}-`) && file.endsWith(".sqlite")).sort();
      for (const old of kept.slice(0, -COPIES)) rmSync(join(dir, old));
      return to;
    },
    close: () => db.close(),
  };
}
