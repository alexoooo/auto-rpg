/**
 * **A plain fault mended, carried to its end** (`POST /tasks { workflow: "fix" }`). It is opened with what is broken, the commit on main
 * that mends it as a setting, off by default, and the test that fails without it. Its one check is the hub's, the same for every fix, and
 * no request names a mark of its own: `STARTS` runs of the Crypt, the setting on in half of them, not surely worse in any of `MARKS`.
 * The hub plays them before all else that waits. It then says "refused", and by which mark, or "apply": while a fix stands there the
 * hub starts nothing (`standing`), until a commit on main makes the mend the only code.
 *
 * The Crypt alone and no bouts: it is what the Warrior is worked on for, its fights are many falls and walks each, and its half hour
 * is all a fix is to wait. A fault that shows only against another fighter is not seen by it.
 */

/** How many starts a fix is read from: about half an hour's. */
export const STARTS = 144;

/** The first start a fix is played on: past every set of the Crypt's, each fix taking the next `STARTS`, so none is read on starts played. */
const FIRST = 10000;

/** What a fix must not be surely worse in, each by the way it is worse: 1 where more is worse. */
const MARKS = { won: -1, seconds: 1, falls: 1 };

const HOUR = 3600e3;

/** The marks the change `read` (`readMixed`'s) is surely worse in: its whole 95 in 100 interval on the worse side of none. */
export const harmed = (read) => Object.entries(MARKS).filter(([mark, worse]) => (worse > 0 ? read[mark].from : -read[mark].to) > 0).map(([mark]) => mark);

/** Every fix of `facts`, newest first: how it was opened, its reading, and its `step`: "play", "apply", "applied" or "refused". */
export function fixes(facts) {
  return facts.filter(({ type }) => type === "fix").reverse().map((opened) => {
    const crypt = facts.find((e) => e.type === "crypt" && e.fix === opened.id), read = crypt?.read.changes[0] ?? null;
    const applied = facts.find((e) => e.type === "applied" && e.fix === opened.id) ?? null, worse = read && harmed(read);
    return { ...opened, read, readAt: crypt?.at ?? null, worse, applied, step: !read ? "play" : worse.length ? "refused" : applied ? "applied" : "apply" };
  });
}

/** The fix that stands to be applied, or null. */
export const standing = (facts) => fixes(facts).find(({ step }) => step === "apply") ?? null;

/**
 * The fixes of the hub whose record is `facts`, on `repo` (`repository`). `ask(asked)` has a set of the Crypt played, before all
 * that waits, and answers as its route does; `playing()` is the names of the fixes asked and not ended; `resume()` starts what a fix held.
 */
export function fixWorkflow({ facts, record, repo, now, ask, playing, resume }) {
  const refuse = (status, error) => ({ status, body: { error } });
  const played = ({ id, by, mind, skills, party, change, first }) =>
    ask({ by, set: Array.from({ length: STARTS }, (_, k) => first + k).join(","), mind, skills, party, changes: [change], fix: id });
  const said = {
    play: (fix) => playing().includes(fix.id) ? { who: "hub", say: `the hub plays its ${STARTS} starts before all else that waits` }
      : { who: "you", say: "its set stopped before its end, as its log says: have it played again, what ended is kept", call: `POST /tasks/${fix.id}/play { by }` },
    apply: (fix) => ({ who: "you", say: `NOT APPLIED. It harms nothing: commit on main the mend as the only code, its setting and the old code out. The hub plays nothing else until then`,
      call: `POST /tasks/${fix.id}/applied { by, commit }` }),
    refused: ({ worse }) => ({ who: null, say: `REFUSED: surely worse in ${worse.join(", ")}. It stays out: take its setting out` }),
    applied: ({ applied }) => ({ who: null, say: `applied by ${applied.commit.slice(0, 9)}` }),
  };
  /** The commit `sha` names, whole, where it is on main; or null. */
  const onMain = (sha) => {
    if (typeof sha !== "string" || !/^[0-9a-f]{7,40}$/.test(sha) || !repo.isAncestor(sha, "main")) return null;
    return repo.git(["rev-parse", sha]);
  };
  const shown = ({ type: _, mind: __, skills: ___, party: ____, ...fix }) => {
    const end = fix.applied?.at ?? (fix.step === "refused" ? fix.readAt : null) ?? now();
    return { workflow: "fix", holder: null, ...fix, hours: +((Date.parse(end) - Date.parse(fix.at)) / HOUR).toFixed(1), next: said[fix.step](fix) };
  };
  const all = () => fixes(facts());
  const one = (id) => all().find((fix) => fix.id === id);

  return {
    has: (id) => one(id) !== undefined,
    /** Every fix, those not ended first. */
    list: () => all().sort((a, b) => ["applied", "refused"].includes(a.step) - ["applied", "refused"].includes(b.step)).map(shown),
    get: (id) => ({ status: 200, body: shown(one(id)) }),
    open({ by, broken, commit, test, mind, skills, party, change, ...more }) {
      const strange = Object.keys(more).filter((key) => key !== "workflow");
      if (strange.length) return refuse(400, `${strange.join(", ")}: a fix is opened with { by, broken, commit, test, mind, skills, party, change } and no mark of its own`);
      if (typeof broken !== "string" || !broken.trim()) return refuse(400, "broken: what is broken, in a sentence");
      const sha = onMain(commit);
      if (!sha || !repo.isAncestor(sha, "HEAD")) return refuse(400, "commit: the commit on main, and in the code this hub plays, that mends it as a setting");
      if (typeof test !== "string" || !test.startsWith("tests/") || !repo.git(["ls-tree", "--name-only", sha, "--", test])) return refuse(400, `test: the file under tests/, in ${sha.slice(0, 9)}, that fails without it`);
      const fix = { type: "fix", id: `fix-${Date.now().toString(36)}`, at: now(), by, broken, commit: sha, test, mind, skills, party, change, first: FIRST + all().length * STARTS };
      const asked = played(fix);
      if (asked.status !== 202) return asked;
      record(fix);
      return this.get(fix.id);
    },
    /** Have fix `id`'s set played again, where it stopped before its end. */
    play(id) {
      const fix = one(id);
      if (fix.step !== "play" || playing().includes(id)) return refuse(409, `it is at ${fix.step}, its set ${fix.step === "play" ? "asked" : "read"}`);
      const asked = played(fix);
      return asked.status === 202 ? this.get(id) : asked;
    },
    /** Say that `commit` made fix `id`'s mend the only code. */
    applied(id, { by, commit }) {
      const fix = one(id), sha = onMain(commit);
      if (fix.step !== "apply") return refuse(409, `it is at ${fix.step}`);
      if (!sha || sha === fix.commit || !repo.isAncestor(fix.commit, sha) || !repo.moved(fix.commit, sha).length)
        return refuse(400, `commit: a commit on main after ${fix.commit.slice(0, 9)} that changes the game's code`);
      record({ type: "applied", at: now(), by, fix: id, commit: sha });
      resume();
      return this.get(id);
    },
  };
}
