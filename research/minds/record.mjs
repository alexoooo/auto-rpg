/**
 * **The fight record**: one row a bout, in one format that each fit reads. The measuring command writes it (`research/minds/measure.mjs`), each bout played on
 * a worker that reads the Mind's decisions as it makes them (`record-worker.mjs`). A row holds:
 *
 * - `key`: the bout, as its protocol, its condition's place and the two entrants by side; the same
 *   key played again is a newer row beside the old (`--again`), the old counting for less (`weightsOf`).
 * - `protocol`, `index`, `condition`: the tournament's protocol, the condition's place and the
 *   condition itself (`TournamentCondition`).
 * - `sides`, for `left` and `right`: the entrant (`mind/body/left,right`), the body as the fitted
 *   value finds it, as numbers (`MeasuredBody`; `sideBody` reads a row written when it was named), the
 *   body's numbers as a struck body's (`struckNumbers`), and the Mind that played it
 *   with a digest of every record it read (`Played`, `research/skills/profile-origin.mjs`).
 * - `commit`, `changed`, `date`: the commit it was played on, whether a build input differed from
 *   it, and when.
 * - `end` and `lives`: the bout's last clock, s, and both lives at each change, `[clock, left,
 *   right]`: what each decision was followed by, dealt and taken.
 * - `options`: the name of each Option the bout's roots name, by its place.
 * - `refusals`: each reason a strike could not begin that the bout's roots name, by its place: its skill, limb, region and
 *   what refused it. Absent, as a root's `refused` is, in a row played before it was kept.
 * - `roots`: each decision state a tree search started from, both sides': its `side` and clock
 *   (`t`, s); the state as the fitted leaf reads it (`reading`, `stateReader`: where both stand and
 *   how they move, their postures and lives, and each Option on offer as its model prices one try,
 *   `OFFERED`, or the place of a line that holds the same as `LINE`'s `kind` to `taken`; `readingOf`
 *   gives it back); each Option the search weighed (`lines`, `LINE`) as
 *   the search's first step prices it, an open one run to the search's horizon, with the runs it
 *   took and its worth; and the Option the selection then took (`ran`, its option and target),
 *   null where it took none new at that decision; where the play explored and drew another in
 *   place of the Mind's pick, `ran` is the one drawn and `chose` the Mind's; and until when that
 *   Option ran (`until`, s): the first decision whose set it was not in, or was begun again in, or
 *   the bout's end. Others may run beside it meanwhile. Absent in a row played before it was kept.
 *   And each strike at the focus that could not begin there (`refused`): its reason, and where it has a window, how far its
 *   target is out of it ahead and across, m (`refusedAt`, `trace.mjs`).
 * - `explore`: the share of decisions its play explored at (`record-worker.mjs`, `hub/play.mjs`), absent where none; each
 *   root that took an Option then holds the chance its play took it (`p`): the Mind's pick unless a draw took another, a
 *   kind's best drawn its kind's share of the draws, one held on 1. The selection may take one the search did not
 *   weigh. Where the foe went and how each body ended are read from the later roots of
 *   either side. What each Option did where the forked record forked a root's state is in its
 *   bank's `runs.jsonl` (`fork-bank.mjs`), found by the row's key, the side and `t`.
 *
 * Rows are kept in `.cache/record/<matchup>/<machine>.jsonl.gz`, outside Git: a matchup's folder is
 * every row of its two entrants, each machine's in its own file, so machines merge by copying. Each
 * row is compressed on its own and appended to the file in one write, so a run stopped by its PID
 * leaves only whole rows, and the file is read back as one stream. A row cut short by a full disk
 * or lost power leaves the file unreadable from there on, as a cut line did when rows were kept
 * plain; the reader then names the file. A file kept uncompressed (`<machine>.jsonl`) is read as
 * well. Once a play's rows are written, this machine's rows that count for less than an eighth
 * are deleted (`keep`), so a matchup keeps its last four plays.
 */
import { appendFileSync, createReadStream, createWriteStream, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync } from "node:fs";
import { once } from "node:events";
import { finished } from "node:stream/promises";
import { pipeline } from "node:stream";
import { createGunzip, createGzip, gzipSync } from "node:zlib";
import { hostname } from "node:os";
import { execFileSync } from "node:child_process";
import { basename, join } from "node:path";
import { fileURLToPath } from "node:url";
import { simulationWorker } from "../../scripts/lanes.mjs";
import { commitOf, uncommittedInputs } from "../../scripts/build-identity.mjs";
import { closureOf, filesAt } from "../../scripts/closure.mjs";
import { ofVersions } from "../../hub/versions.mjs";
import { workerJobs } from "../worker-jobs.mjs";

const ROOT = fileURLToPath(new URL("../..", import.meta.url));

/**
 * What each of a root's `lines` holds, in order: its Option by its place in the row's `options`, and
 * the rest: where its likeliest end leaves the body (`x`, `z`; null where it says none, and absent
 * from a row played before they were kept), a walk's spot. A row the hub played (`hub/play.mjs`) has `runs` and `worth` null: no fit reads them. A row of
 * before the Option life correction went holds two more, which nothing reads.
 */
export const LINE = Object.freeze(["option", "target", "kind", "open", "seconds", "dealt", "taken", "price", "runs", "worth", "x", "z"]);

/**
 * What each Option on offer in a root's `reading` holds, in order (`Offered`): the same as `LINE`'s
 * `kind` to `taken`, so one that a line of the root holds is kept as that line's place (`trace.mjs`).
 */
export const OFFERED = Object.freeze(["kind", "open", "duration", "dealt", "taken"]);

/** Where an Option on offer begins in a line (`LINE`), its `kind`. */
const OFFERED_AT = LINE.indexOf("kind");

/**
 * A kept reading of a body's state with its front foot: a row that names none was played before one could be chosen, when every
 * body kept its left foot ahead.
 */
export const withFront = (reading) => ({ front: "left", ...reading });

/** A root as the fitted leaf reads it (`Reading`). Older records called the same carriage triple stance. */
export const readingOf = ({ reading, lines }) => ({
  ...withFront(reading),
  carriage: reading.carriage ?? reading.stance,
  foeCarriage: reading.foeCarriage ?? reading.foeStance,
  offered: reading.offered.map((one) => typeof one === "number" ? lines[one].slice(OFFERED_AT, OFFERED_AT + OFFERED.length) : one)
    .map(([kind, open, duration, dealt, taken]) => ({ kind, open: open === 1, duration, dealt, taken })),
});

/** A bout's key: its protocol, its condition (its place in the tournament's, the hub's gap, m) and its entrants by side. */
export const keyOf = (protocol, index, left, right, explore = 0) => `${protocol}/${index}/${left} v ${right}${explore > 0 ? ` exploring ${explore}` : ""}`;

/** A matchup's name as a folder's: its two entrants in order, as a file name may hold them. */
const matchupOf = (entrants) => [...entrants].sort().join(" v ").replace(/[^\w.-]+/g, "_");

/** Where the record keeps its matchups' folders, and how many bytes they may hold: past it the hub deletes the oldest (`pruneRecord`), and a play by hand warns. */
export const RECORD = join(ROOT, ".cache/record"), RECORD_BUDGET = 1 << 30;

/**
 * Where the forked record's banks are kept, a folder a matchup and in it a folder a commit; and how
 * many bytes their saves may hold before the oldest bank's are deleted (`pruneBanks`).
 */
export const BANKS = join(ROOT, ".cache/bank"), BANK_BUDGET = 5 * 2 ** 30;

/** The folder a matchup's rows are kept in. */
export const folderOf = (entrants) => join(RECORD, matchupOf(entrants));

/** The folder the forked record's bank of a matchup keeps its states in at `commit` (`bank.mjs`), with the forks of them (`fork-bank.mjs`). */
export const bankOf = (entrants, commit) => join(BANKS, matchupOf(entrants), commit);

/** Each bank of every matchup (a folder with a `bank.jsonl`), the newest first by when its index was last written. */
export const banksIn = (folder = BANKS) => readdirSync(folder, { withFileTypes: true }).filter((entry) => entry.isDirectory())
  .flatMap((entry) => { const path = join(folder, entry.name); return existsSync(join(path, "bank.jsonl")) ? [path] : banksIn(path); })
  .sort((a, b) => statSync(join(b, "bank.jsonl")).mtimeMs - statSync(join(a, "bank.jsonl")).mtimeMs);

/**
 * **The bank of a matchup that is forked and read** (`fork-bank.mjs`, `runs.mjs`): the one made at
 * `commit` where it is named, else the newest. A save is a fight's state, so a bank is forked on
 * whatever game is in hand, each run naming the game it was forked on (`gameCommit`); a save the
 * game in hand no longer starts on its poses is refused where it is forked.
 */
export const bankFor = (entrants, commit) => {
  if (commit) return bankOf(entrants, commit);
  const matchup = join(BANKS, matchupOf(entrants)), found = existsSync(matchup) ? banksIn(matchup) : [];
  if (!found.length) throw new Error("no bank of this matchup: node research/minds/bank.mjs first");
  return found[0];
};

/**
 * Delete the saves of the banks past `budget` bytes, the newest banks' kept first and the newest's always, whatever it holds; a
 * bank's rows stay. It gives each bank whose saves go, with how many and their bytes; `dry`, it deletes nothing.
 */
export function pruneBanks({ folder = BANKS, budget = BANK_BUDGET, dry = false } = {}) {
  let held = 0;
  return (existsSync(folder) ? banksIn(folder) : []).flatMap((bank, k) => {
    const saves = readdirSync(bank).filter((name) => name.endsWith(".v8.gz")), bytes = saves.reduce((sum, name) => sum + bytesIn(join(bank, name)), 0);
    held += bytes;
    if (k === 0 || held <= budget || !saves.length) return [];
    if (!dry) for (const name of saves) rmSync(join(bank, name));
    return [{ bank, saves: saves.length, bytes }];
  });
}

/** How many bytes `path` holds, everything under it counted. */
export const bytesIn = (path) => { const own = statSync(path); return own.isDirectory() ? readdirSync(path).reduce((sum, name) => sum + bytesIn(join(path, name)), 0) : own.size; };

/** Where the game lies: what of a run's files is the game, not research. A row's play reads all of it (`gameCommitAt`). */
const GAME = Object.freeze(["src", "assets", "vendor/rapier", "tests/harness", "package.json", "package-lock.json"]);
/** The runs that play a bank's bouts and its forks: what they read of `GAME` is what a bank is of. */
const BANK_RUNS = Object.freeze(["research/minds/bank.mjs", "research/minds/fork-bank.mjs"]);
const git = (...args) => execFileSync("git", args, { cwd: ROOT, encoding: "utf8", maxBuffer: 1 << 28 });
const inGame = (file) => GAME.some((root) => file === root || file.startsWith(`${root}/`));

let gameFiles = null;
/**
 * **The files of the game a bank's runs read**: of `GAME`, their closure's (`closureOf`: the
 * modules, data and workers they load, followed from `BANK_RUNS`) and the solver and packages every
 * run plays, as the working tree stands. A page of the game, the hub's record or a module no bout
 * loads is none of them, nor a data version (`ofVersions`), which only a fighter that names it
 * plays. Read once a process.
 */
const gameFilesNow = () => gameFiles ??= new Set([...closureOf(BANK_RUNS, filesAt(ROOT)),
  ...git("ls-files", "--", "vendor/rapier", "package.json", "package-lock.json").split("\n").filter(Boolean)].filter((file) => inGame(file) && !ofVersions(file)));

/** The last commit that changed what the game computes (`gameFilesNow`) as of `at`, along the first parents, a merge as what it brought; none, the empty string. */
const lastGameChange = (at) => {
  const files = gameFilesNow();
  for (let skip = 0; ; skip += 200) {
    const page = git("log", at, "--first-parent", "--diff-merges=first-parent", "--format=%x00%H", "--name-only", "-n", "200", "--skip", String(skip), "--", ...GAME);
    if (!page.trim()) return "";
    for (const [commit, ...names] of page.split("\0").filter(Boolean).map((entry) => entry.trim().split("\n").filter(Boolean)))
      if (names.some((name) => files.has(name))) return commit;
  }
};

/** How many commits that changed the game's folders `gameCommit` reads back through, from the last that changed the game, for an older one of the same game. */
const GAME_BACK = 200;

/**
 * **The commit the game is named by**: a bank is made at it and a fork names it. It is the last
 * commit that changed what the game computes (`gameFilesNow`), whatever commits came after that did
 * not; or, where an older commit left every one of those files as that one does (a change taken
 * back: a revert is the game it restores, not a new one), the oldest such among the `GAME_BACK`
 * before it, so what was forked on a game is read again when the game comes back to it. Read along
 * the first parents, a merge as what it brought, from the newest back; from `at` where it is given,
 * as of that commit (what the game computes from now, read back from there).
 */
export const gameCommit = (at = "HEAD") => {
  const last = lastGameChange(at), files = gameFilesNow();
  if (!last) return "";
  // Each commit's changes to the game's files, newest first: its path, the blob before and the blob after.
  const commits = git("log", last, "--first-parent", "--diff-merges=first-parent", "--no-renames", "--raw", "--no-abbrev", "--format=%x00%H", "-n", String(GAME_BACK), "--", ...GAME)
    .split("\0").filter(Boolean).map((entry) => entry.trim().split("\n").filter(Boolean))
    .map(([commit, ...rows]) => ({ commit, changes: rows.map((row) => { const [meta, path] = row.split("\t"), [, , before, after] = meta.split(" "); return [path, before, after]; }).filter(([path]) => files.has(path)) }))
    .filter(({ changes }) => changes.length);
  // Stepping back past each commit, the files that differ from the last's: none, and the commit before it is the same game.
  const newest = new Map(), differs = new Set();
  let named = last;
  commits.forEach(({ changes }, k) => {
    for (const [path, before, after] of changes) {
      if (!newest.has(path)) newest.set(path, after);
      if (before === newest.get(path)) differs.delete(path); else differs.add(path);
    }
    if (differs.size === 0 && commits[k + 1]) named = commits[k + 1].commit;
  });
  return named;
};

/** The game a line of a bank's runs (`fork-bank.mjs`) was forked on: its own, or, before lines named it, the bank's (`commit`), the only one forked then. */
export const gameOf = (line, commit) => line.game ?? commit;

/** The last commit that changed what the game computes as of each commit a row names; the commit itself where Git does not know it. */
const gameAt = new Map();
const gameCommitAt = (commit) => {
  if (!gameAt.has(commit)) {
    let at = commit;
    try { at = execFileSync("git", ["log", "-1", "--format=%H", commit, "--", ...GAME], { cwd: ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim() || commit; } catch { /* a commit this clone does not have */ }
    gameAt.set(commit, at);
  }
  return gameAt.get(commit);
};

/**
 * A row's play: the game it was played on and the two Minds that played it, whichever side each
 * was on, so both side orders of a matchup's run are one play. The game is the last commit that
 * changed what the game computes as of the row's commit, so a commit that changes nothing the game
 * computes starts no new play. Where any build input differed from the commit (`changed`, which
 * counts the research code too), the game is not known: every such row at a commit is one play.
 */
export const playOf = (row) => JSON.stringify([row.changed ? `${row.commit} changed` : gameCommitAt(row.commit), ...[row.sides.left.played, row.sides.right.played].map((played) => JSON.stringify(played)).sort(),
  ...(row.explore ? [`exploring ${row.explore}`] : [])]);

/** The least a row may count for and be kept (`keep`). */
export const LEAST = 1 / 8;

/**
 * **What each row counts for**, of a matchup's rows each given as `{ key, date, play }` (`playOf`):
 * half for each newer play of the matchup, whatever bouts that play was, and half again for each
 * newer row of its own bout in its own play. A play is as new as its newest row, so a play taken up
 * again after another is the newer. Deleting what counts for less than an eighth never moves the
 * rest: a play's newest row counts for no less than its others.
 */
export function weightsOf(rows) {
  const last = new Map(), dates = new Map();
  for (const { key, date, play } of rows) {
    if (!(last.get(play) >= date)) last.set(play, date);
    const bout = `${key}\n${play}`;
    (dates.get(bout) ?? dates.set(bout, []).get(bout)).push(date);
  }
  const ends = [...last.values()];
  return rows.map(({ key, date, play }) => 0.5 ** (ends.filter((end) => end > last.get(play)).length + dates.get(`${key}\n${play}`).filter((other) => other > date).length));
}

/** What the game computes from (`gameFilesNow`) that differs from `gameCommit` or is untracked, each as `git status` names it. */
export const gameChanged = () => git("status", "--porcelain", "--untracked-files=all", "--", ...GAME).split("\n")
  .filter((line) => line.length > 3 && gameFilesNow().has(line.slice(3).split(" -> ").at(-1).replace(/^"|"$/g, "")));

/**
 * **Each line of the plain `file` parsed**, its empty lines passed over, decoded a line at a time from its bytes: a
 * bank's forks (`fights.jsonl`) grew past the longest string a script holds (0x1fffffe8
 * characters, some 512 MB), and each reading of them failed, "Cannot create a string longer".
 */
export function* jsonLinesOf(file) {
  const bytes = readFileSync(file);
  for (let from = 0; from < bytes.length;) {
    const end = bytes.indexOf(10, from), to = end < 0 ? bytes.length : end;
    if (to > from) yield JSON.parse(bytes.toString("utf8", from, to));
    from = to + 1;
  }
}

/** Every file of rows in `folder`, compressed (`.jsonl.gz`) or not (`.jsonl`), by name. */
export const filesIn = (folder) => existsSync(folder) ? readdirSync(folder).filter((name) => /\.jsonl(\.gz)?$/.test(name)).sort().map((name) => join(folder, name)) : [];

/** How often a file of rows that cannot be read through is read again, and how long after, ms: a row may be being appended to it (`appendRow`). */
const REREADS = Object.freeze({ times: 8, after: 250 });

/**
 * **Each line of `file`, as it is read**: a compressed file's members one stream. A file is only
 * ever appended to, a member a row (`appendRow`), so one that cannot be read through is read again
 * a little after, from the line it had reached, where a bout's row was being appended to it as it
 * was read (the fits read the record while the hub plays); one still not read through then fails
 * naming it.
 */
async function* linesOf(file) {
  let read = 0;
  for (let time = 0; ; time++) {
    const input = file.endsWith(".gz") ? pipeline(createReadStream(file), createGunzip(), () => {}) : createReadStream(file);
    input.setEncoding("utf8");
    let rest = "", line = 0;
    try {
      for await (const chunk of input) {
        const lines = (rest + chunk).split("\n");
        rest = lines.pop();
        for (const text of lines) if (line++ >= read) { read++; yield text.replace(/\r$/, ""); }
      }
      if (rest && line >= read) yield rest.replace(/\r$/, "");
      return;
    } catch (error) {
      input.destroy();
      if (time >= REREADS.times) throw new Error(`the record's ${file} cannot be read through (${error.message}): a row was cut short`);
      await new Promise((done) => setTimeout(done, REREADS.after));
    }
  }
}

/** A row's key, read from the start of its line, where it is written first (`rowText`). */
const KEY = /^\{"key":"((?:[^"\\]|\\.)*)"/;

/** The key of the first row `folder` keeps; none where it keeps none. */
async function firstKey(folder) {
  const [file] = filesIn(folder);
  if (file) for await (const line of linesOf(file)) return KEY.exec(line)?.[1];
  return undefined;
}

/** How many rows `folder` keeps of each key, read from the start of each line alone. */
export async function keysIn(folder) {
  const keys = new Map();
  for (const file of filesIn(folder)) for await (const line of linesOf(file)) {
    const key = KEY.exec(line)?.[1];
    if (key !== undefined) keys.set(key, (keys.get(key) ?? 0) + 1);
  }
  return keys;
}

/**
 * **The matchups the record keeps whose two entrants each play a Mind of `minds`** (a Mind's id,
 * an entrant's first part): each its entrants' `ids`, as its first row names them, its folder's
 * `name` and how it is `said`. A fit reads them all, so a new body's matchups add to what the
 * Mind's assets know.
 */
export const matchupsIn = (minds) => matchupsWhere((ids) => ids.every((id) => minds.has(id.split("/")[0])));

/**
 * **The matchups the record keeps that `take(ids, protocol)` takes**, given each one's entrants'
 * ids and protocol as its first row's key names them: each its `ids`, its folder's `name` and how it
 * is `said`.
 */
export async function matchupsWhere(take) {
  const found = [];
  for (const name of existsSync(RECORD) ? readdirSync(RECORD).sort() : []) {
    const key = await firstKey(join(RECORD, name));
    if (key === undefined) continue;
    const ids = key.split("/").slice(2).join("/").replace(/ exploring .*$/, "").split(" v ");
    if (ids.length === 2 && take(ids, key.split("/")[0]))
      found.push({ ids, name, said: ids[0] === ids[1] ? `${ids[0]}'s mirror` : `${ids[0]} against ${ids[1]}` });
  }
  return found;
}

/**
 * Every row `folder` keeps, one at a time: of each file, those past the first `skip` gives it (by
 * its name), each counted in `counts` by its file's name as it is read.
 */
export async function* rowsIn(folder, { skip = {}, counts = {} } = {}) {
  for (const file of filesIn(folder)) {
    const name = basename(file), past = skip[name] ?? 0;
    let seen = 0;
    for await (const line of linesOf(file)) {
      if (!line || ++seen <= past) continue;
      counts[name] = (counts[name] ?? 0) + 1;
      yield JSON.parse(line);
    }
  }
}

/**
 * **Keep this machine's rows of `folder` that count for `LEAST` or more** (`weightsOf`, over every
 * machine's rows), the rest deleted, and its file compressed: its uncompressed file and its
 * compressed one become one compressed file. Another machine's file is its own to prune, so a copy
 * of it is never one with rows missing. The file is written beside itself and then moved into
 * place, so a run stopped meanwhile leaves the rows as they were; where a file grew meanwhile (a
 * play of the matchup appending), nothing is moved and the rows wait for the next play. One stopped
 * between the move and deleting the plain file leaves those rows twice: a row of the same bout and
 * time as one before it is deleted as its copy. It gives how many of its rows it kept and deleted.
 */
export async function keep(folder) {
  const rows = [], at = (file, line) => `${file}\n${line}`, sizes = new Map(), mine = join(folder, hostname());
  for (const file of filesIn(folder)) {
    let line = 0;
    sizes.set(file, statSync(file).size);
    for await (const text of linesOf(file)) if (text) { const row = JSON.parse(text); rows.push({ file, line: line++, key: row.key, date: row.date, play: playOf(row) }); }
  }
  const weights = weightsOf(rows), seen = new Set(), files = filesIn(folder).filter((file) => file.replace(/\.jsonl(\.gz)?$/, "") === mine);
  const copy = ({ key, date }) => seen.has(at(key, date)) || !seen.add(at(key, date));
  const deleted = new Set(rows.filter((row, i) => copy(row) || weights[i] < LEAST).map(({ file, line }) => at(file, line)));
  const own = rows.filter(({ file }) => files.includes(file)), gone = own.filter(({ file, line }) => deleted.has(at(file, line))).length;
  if (files.every((file) => file.endsWith(".gz")) && gone === 0) return { kept: own.length, deleted: 0 };
  const to = `${mine}.jsonl.gz`, part = `${to}.part`, gzip = createGzip(), out = createWriteStream(part);
  gzip.pipe(out);
  for (const file of files) {
    let line = 0;
    for await (const text of linesOf(file)) if (text && !deleted.has(at(file, line++)) && !gzip.write(text + "\n")) await once(gzip, "drain");
  }
  gzip.end();
  await finished(out);
  if (files.some((file) => statSync(file).size !== sizes.get(file))) { rmSync(part); return { kept: own.length, deleted: 0 }; }
  renameSync(part, to);
  for (const file of files) if (file !== to) rmSync(file);
  return { kept: own.length - gone, deleted: gone };
}

/** How many bytes the matchups of one group a play prunes may hold (`pruneRecord`): the hub's rows of a body and loadout. */
export const GROUP_BUDGET = 512 * 2 ** 20;

/**
 * **Whether the hub's rating bouts record their rows into the fight record** (`hub/play.mjs`'s
 * `trace`), as `value` (`AUTO_RPG_HUB_TRACE`) says: they do unless it is `0`, so the predictors
 * always have the newest bouts to read; an error where it is neither `0` nor `1`.
 */
export function hubTraces(value) {
  if (value !== undefined && value !== "0" && value !== "1") throw new Error(`AUTO_RPG_HUB_TRACE is 1 or 0, not ${value}`);
  return value !== "0";
}

/**
 * **Prune the matchups whose rows a play of `protocol` wrote** (the hub's, `hub/play.mjs`), each
 * group of them to `budget` bytes: a matchup's group is `groupOf(ids)`, its entrants' ids as its
 * first row's key names them (none where it gives null: a fighter not known, or renamed since). Of a
 * group past its budget, the matchups `doomed(ids)` (a fighter the game refuses on this code) are deleted
 * first, then the oldest by their newest file, until it is within it. Then **the whole record to `whole`
 * bytes**, whoever wrote its rows: those of no group first, then the oldest. It gives each matchup deleted.
 * It prunes the fight record unless given another folder of matchups (`record`).
 */
export async function pruneRecord({ protocol, groupOf, doomed, budget = GROUP_BUDGET, whole = RECORD_BUDGET, record = RECORD }) {
  const groups = new Map(), every = [];
  for (const name of existsSync(record) ? readdirSync(record) : []) {
    const folder = join(record, name), key = await firstKey(folder), own = key?.startsWith(`${protocol}/`) ?? false;
    const ids = own ? key.split("/").slice(2).join("/").split(" v ") : [], group = own ? groupOf(ids) : null;
    const one = { name, folder, bytes: bytesIn(folder), doomed: own && (group === null || doomed(ids)), at: Math.max(0, ...filesIn(folder).map((file) => statSync(file).mtimeMs)) };
    every.push(one);
    if (group !== null) (groups.get(group) ?? groups.set(group, []).get(group)).push(one);
  }
  const deleted = new Set();
  const prune = (matchups, most) => {
    let bytes = matchups.reduce((sum, one) => sum + one.bytes, 0);
    for (const one of matchups.sort((a, b) => Number(b.doomed) - Number(a.doomed) || a.at - b.at)) {
      if (bytes <= most) break;
      rmSync(one.folder, { recursive: true, force: true });
      bytes -= one.bytes;
      deleted.add(one);
    }
  };
  for (const matchups of groups.values()) prune(matchups, budget);
  prune(every.filter((one) => !deleted.has(one)), whole);
  return [...deleted].map((one) => one.name);
}

/** A row as written: its numbers to `places` places, four unless given, so a row is about half as long, and its key first. */
export const rowText = (row, places = 4) => JSON.stringify(row, (_, v) => typeof v === "number" && !Number.isInteger(v) ? Math.round(v * 10 ** places) / 10 ** places : v);

/**
 * Append `row` to this machine's file of the matchup kept in `folder`, dated now, its numbers to
 * `places` places (`rowText`): compressed on its own and written in one write, so a play stopped by
 * its PID leaves only whole rows.
 */
export function appendRow(folder, row, places = 4) {
  mkdirSync(folder, { recursive: true });
  appendFileSync(join(folder, `${hostname()}.jsonl.gz`), gzipSync(rowText({ ...row, date: new Date().toISOString() }, places) + "\n"));
}

/**
 * **Play `jobs`, bouts for the record**, on `lanes` workers of `record-worker.mjs`, each row
 * appended compressed to `folder`'s file for this machine as it comes, with the commit it was played on;
 * the price said from the first chunk. `each(result, job, commit)` sees each worker's answer first
 * and gives the bout's row of it (a worker may answer more than the row, as the bank's saves). Then
 * the rows that count for too little are deleted (`keep`), and it warns where the record holds more
 * than `RECORD_BUDGET`.
 */
export async function playRecord(jobs, { folder, lanes, each = (result) => result }) {
  const commit = commitOf(), changed = (commit ? uncommittedInputs() : []).length > 0;
  const chunk = Math.min(lanes, jobs.length), from = performance.now();
  let done = 0;
  mkdirSync(folder, { recursive: true });
  console.log(`playing on ${lanes} workers at ${commit ?? "no commit"}${changed ? " with build inputs changed" : ""}; stop it by its PID (${process.pid}) and run it again to go on`);
  await workerJobs(jobs, { lanes, create: (signal) => simulationWorker(new URL("./record-worker.mjs", import.meta.url), { signal }),
    result: ({ result }, job) => {
      const row = each(result, job, commit);
      appendRow(folder, { key: job.key, ...row, commit, changed });
      done++;
      const seconds = (performance.now() - from) / 1000;
      console.log(`${job.key}: ${row.roots.length} roots, ${row.end.toFixed(1)} s (${done} of ${jobs.length})`);
      if (done === chunk && jobs.length > chunk) {
        const each = seconds / chunk * lanes, rest = (jobs.length - done) * each / lanes;
        console.log(`the price, from the first ${chunk}: ${(each).toFixed(0)} worker-seconds a bout, so about ${(rest / 60).toFixed(0)} min more for the other ${jobs.length - done}`);
      }
      return null;
    } });
  console.log(`played ${jobs.length} bouts in ${((performance.now() - from) / 60000).toFixed(1)} min`);
  const { kept, deleted } = await keep(folder), bytes = bytesIn(RECORD);
  console.log(`this machine keeps ${kept} rows of the matchup${deleted ? `, ${deleted} deleted as counting for less than ${LEAST}` : ""}; the record holds ${(bytes / 2 ** 20).toFixed(0)} MiB`);
  if (bytes > RECORD_BUDGET) console.log(`warning: the record holds more than its budget of ${(RECORD_BUDGET / 2 ** 20).toFixed(0)} MiB (npm run clean lists it by matchup)`);
}
