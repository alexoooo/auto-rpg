/**
 * **A plain fault mended, carried to its end** (`POST /tasks { workflow: "fix" }`). It is opened with what is broken, the commit on main
 * that mends it as a setting, off by default, the test that fails without it, and its `checks`, one a kind of play or more: each a play
 * of the hub's that reads a fighter with it beside one without, given as that play's own request. What was declared is then fixed: the
 * hub has those checks played, before all else that waits, and takes no other in their place. A mind changed since closes it as "not
 * done", which stays on the record.
 *
 * What counts as surely worse is said where each kind of play is read (`plays`), never here and never by whoever opens a fix. Of their
 * readings the hub says "refused" at the first that is, and by which figures, or "apply" once all are in: while a fix stands there the
 * hub starts nothing (`standing`), until the setting is out and the mend the only code.
 */

const HOUR = 3600e3;

/** The steps a fix has ended at. */
const ENDED = ["applied", "refused", "not done"];

/**
 * Every fix of `facts`, newest first: how it was opened, the kinds of play `read` for it, the figures they read surely `worse`, null
 * until that is settled, and its `step`: "play", "apply" or one of `ENDED`. One opened with a single `check` has that for its `checks`.
 */
export function fixes(facts) {
  return facts.filter(({ type }) => type === "fix").reverse().map(({ check, checks = [check], ...opened }) => {
    const of = facts.filter((e) => e.fix === opened.id), reads = of.filter((e) => e.worse), end = of.find(({ type }) => type === "applied" || type === "dropped");
    const read = [...new Set(reads.map(({ type }) => type))], bad = reads.find(({ worse }) => worse.length), worse = bad?.worse ?? (read.length === checks.length ? [] : null);
    return { ...opened, checks, read, worse, endedAt: end?.at ?? bad?.at ?? null, ...(end?.commit ? { applied: end.commit } : {}), ...(end?.why ? { why: end.why } : {}),
      step: end ? { applied: "applied", dropped: "not done" }[end.type] : !worse ? "play" : worse.length ? "refused" : "apply" };
  });
}

/** The fix that stands to be applied, or null. */
export const standing = (facts) => fixes(facts).find(({ step }) => step === "apply") ?? null;

/**
 * The fixes of the hub whose record is `facts`, on `repo` (`repository`). `plays` is what may be a check, by its route: `ask(asked, fix)`
 * is the route's refusal, or `start`, which has it played for the fix `fix`, before all that waits, and answers as its route does; and
 * `tried(asked)` is, of each fighter it plays with the change, why the game does not take it, or null. The fact a play records is of its
 * `type` and names its fix and what it read surely `worse`.
 * `playing(id)` is whether a check of fix `id` is asked and not ended; `resume()` starts what a fix held.
 */
export function fixWorkflow({ facts, record, repo, now, plays, playing, resume }) {
  const refuse = (status, error) => ({ status, body: { error } });
  /** Have the checks of a fix not read yet played, once none is refused: null, or the first refusal. */
  const played = ({ id, by, checks, read = [] }) => {
    const asked = checks.filter(({ play }) => !read.includes(plays[play].type)).map(({ play, ...one }) => plays[play].ask({ ...one, by }, id));
    const refused = asked.find(({ start }) => !start);
    if (refused) return refused;
    for (const { start } of asked) start();
    return null;
  };
  const said = {
    play: (fix) => playing(fix.id) ? { who: "hub", say: "the hub plays its checks before all else that waits" }
      : { who: "you", say: "a check of its stopped before its end: have it played again", call: `POST /tasks/${fix.id}/play { by }` },
    apply: (fix) => ({ who: "you", say: "NOT APPLIED. It harms nothing: commit on main the mend as the only code, its setting and the old code out, and start the hub on it. Nothing else is played until then",
      call: `POST /tasks/${fix.id}/applied { by, commit }` }),
    refused: ({ worse }) => ({ who: null, say: `REFUSED: surely worse, ${worse.join("; ")}. It stays out: take its setting out` }),
    applied: ({ applied }) => ({ who: null, say: `applied by ${applied.slice(0, 9)}` }),
    "not done": ({ why }) => ({ who: null, say: `not done: ${why}` }),
  };
  /** The commit `sha` names, whole, where it is on main and in the code this hub plays; or null. */
  const landed = (sha) => typeof sha === "string" && /^[0-9a-f]{7,40}$/.test(sha) && repo.isAncestor(sha, "main") && repo.isAncestor(sha, "HEAD") ? repo.git(["rev-parse", sha]) : null;
  const shown = ({ type: _, ...fix }) =>
    ({ workflow: "fix", holder: null, ...fix, hours: +((Date.parse(fix.endedAt ?? now()) - Date.parse(fix.at)) / HOUR).toFixed(1), next: said[fix.step](fix) });
  const all = () => fixes(facts()), one = (id) => all().find((fix) => fix.id === id);

  return {
    has: (id) => one(id) !== undefined,
    /** Every fix, those not ended first. */
    list: () => all().sort((a, b) => ENDED.includes(a.step) - ENDED.includes(b.step)).map(shown),
    get: (id) => ({ status: 200, body: shown(one(id)) }),
    open({ workflow: _, by, broken, commit, test, checks, ...more }) {
      const strange = Object.keys(more);
      if (strange.length) return refuse(400, `${strange.join(", ")}: a fix is opened with { by, broken, commit, test, checks } and no more`);
      if (typeof broken !== "string" || !broken.trim()) return refuse(400, "broken: what is broken, in a sentence");
      const sha = landed(commit);
      if (!sha) return refuse(400, "commit: the commit on main, and in the code this hub plays, that mends it as a setting");
      if (typeof test !== "string" || !test.startsWith("tests/") || !repo.git(["ls-tree", "--name-only", sha, "--", test])) return refuse(400, `test: the file under tests/, in ${sha.slice(0, 9)}, that fails without it`);
      if (!Array.isArray(checks) || !checks.length || !checks.every((one) => one && Object.hasOwn(plays, one.play)) || new Set(checks.map(({ play }) => play)).size < checks.length)
        return refuse(400, `checks: [{ play, ... }]: each a different one of ${Object.keys(plays).join(", ")}, and what that route is asked`);
      const fix = { type: "fix", id: `fix-${Date.now().toString(36)}`, at: now(), by, broken, commit: sha, test, checks };
      const refused = played(fix);
      if (refused) return refused;
      record(fix);
      return this.get(fix.id);
    },
    /** Have the checks of fix `id` that stopped before their end played again. */
    play(id) {
      const fix = one(id);
      if (fix.step !== "play" || playing(id)) return refuse(409, `it is at ${fix.step}, its checks ${fix.step === "play" ? "asked" : "ended"}`);
      return played(fix) ?? this.get(id);
    },
    /** Say that `commit` made fix `id`'s mend the only code: taken once the game takes no fighter with its setting. */
    applied(id, { by, commit }) {
      const fix = one(id), sha = landed(commit);
      if (fix.step !== "apply") return refuse(409, `it is at ${fix.step}`);
      if (!sha || sha === fix.commit || !repo.isAncestor(fix.commit, sha)) return refuse(400, `commit: a commit on main after ${fix.commit.slice(0, 9)}, in the code this hub plays`);
      if (fix.checks.some((one) => plays[one.play].tried(one).includes(null))) return refuse(409, "its setting can still be picked in the code this hub was started on");
      record({ type: "applied", at: now(), by, fix: id, commit: sha });
      resume();
      return this.get(id);
    },
    /** Close fix `id` as not done, and `why`: what its checks still play decides nothing. */
    drop(id, { by, why }) {
      const { step } = one(id);
      if (ENDED.includes(step)) return refuse(409, `it is at ${step}`);
      if (typeof why !== "string" || !why.trim()) return refuse(400, "why: why it is not done, in a sentence");
      record({ type: "dropped", at: now(), by, fix: id, why });
      resume();
      return this.get(id);
    },
  };
}
