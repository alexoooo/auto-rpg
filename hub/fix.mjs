/**
 * **A plain fault mended, carried to its end** (`POST /tasks { workflow: "fix" }`). It is opened with what is broken, the commit on main
 * that mends it as a setting, off by default, the test that fails without it, and its one `check`: a play of the hub's that reads a
 * fighter with it beside one without, given as that play's own request. What was declared is then fixed: the hub has that check played,
 * before all else that waits, and takes no other in its place. A mind changed since closes it as "not done", which stays on the record.
 *
 * What counts as surely worse is said where each kind of play is read (`plays`), never here and never by whoever opens a fix. Of its
 * reading the hub says "refused", and by which figures, or "apply": while a fix stands there the hub starts nothing (`standing`),
 * until the setting is out and the mend the only code.
 */

const HOUR = 3600e3;

/** The steps a fix has ended at. */
const ENDED = ["applied", "refused", "not done"];

/** Every fix of `facts`, newest first: how it was opened, the figures its check read surely `worse`, and its `step`: "play", "apply" or one of `ENDED`. */
export function fixes(facts) {
  return facts.filter(({ type }) => type === "fix").reverse().map((opened) => {
    const of = facts.filter((e) => e.fix === opened.id), read = of.find((e) => e.worse), end = of.find(({ type }) => type === "applied" || type === "dropped");
    return { ...opened, worse: read?.worse ?? null, endedAt: end?.at ?? (read?.worse.length ? read.at : null), ...(end?.commit ? { applied: end.commit } : {}), ...(end?.why ? { why: end.why } : {}),
      step: end ? { applied: "applied", dropped: "not done" }[end.type] : !read ? "play" : read.worse.length ? "refused" : "apply" };
  });
}

/** The fix that stands to be applied, or null. */
export const standing = (facts) => fixes(facts).find(({ step }) => step === "apply") ?? null;

/**
 * The fixes of the hub whose record is `facts`, on `repo` (`repository`). `plays` is what may be a check, by its route: `ask(asked, fix)`
 * has it played for the fix `fix`, before all that waits, and answers as its route does, and `tried(asked)` is, of each fighter it plays
 * with the change, why the game does not take it, or null. The fact a play records names its fix and what it read surely `worse`.
 * `playing(id)` is whether fix `id`'s check is asked and not ended; `resume()` starts what a fix held.
 */
export function fixWorkflow({ facts, record, repo, now, plays, playing, resume }) {
  const refuse = (status, error) => ({ status, body: { error } });
  const played = ({ id, by, check: { play, ...asked } }) => plays[play].ask({ ...asked, by }, id);
  const said = {
    play: (fix) => playing(fix.id) ? { who: "hub", say: "the hub plays its check before all else that waits" }
      : { who: "you", say: "its check stopped before its end: have it played again", call: `POST /tasks/${fix.id}/play { by }` },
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
    open({ workflow: _, by, broken, commit, test, check, ...more }) {
      const strange = Object.keys(more);
      if (strange.length) return refuse(400, `${strange.join(", ")}: a fix is opened with { by, broken, commit, test, check } and no more`);
      if (typeof broken !== "string" || !broken.trim()) return refuse(400, "broken: what is broken, in a sentence");
      const sha = landed(commit);
      if (!sha) return refuse(400, "commit: the commit on main, and in the code this hub plays, that mends it as a setting");
      if (typeof test !== "string" || !test.startsWith("tests/") || !repo.git(["ls-tree", "--name-only", sha, "--", test])) return refuse(400, `test: the file under tests/, in ${sha.slice(0, 9)}, that fails without it`);
      if (!check || !Object.hasOwn(plays, check.play)) return refuse(400, `check: { play, ... }: one of ${Object.keys(plays).join(", ")}, and what that route is asked`);
      const fix = { type: "fix", id: `fix-${Date.now().toString(36)}`, at: now(), by, broken, commit: sha, test, check };
      const asked = played(fix);
      if (asked.status !== 202) return asked;
      record(fix);
      return this.get(fix.id);
    },
    /** Have fix `id`'s check played again, where it stopped before its end. */
    play(id) {
      const fix = one(id);
      if (fix.step !== "play" || playing(id)) return refuse(409, `it is at ${fix.step}, its check ${fix.step === "play" ? "asked" : "ended"}`);
      const asked = played(fix);
      return asked.status === 202 ? this.get(id) : asked;
    },
    /** Say that `commit` made fix `id`'s mend the only code: taken once the game takes no fighter with its setting. */
    applied(id, { by, commit }) {
      const fix = one(id), sha = landed(commit);
      if (fix.step !== "apply") return refuse(409, `it is at ${fix.step}`);
      if (!sha || sha === fix.commit || !repo.isAncestor(fix.commit, sha)) return refuse(400, `commit: a commit on main after ${fix.commit.slice(0, 9)}, in the code this hub plays`);
      if (plays[fix.check.play].tried(fix.check).includes(null)) return refuse(409, "its setting can still be picked in the code this hub was started on");
      record({ type: "applied", at: now(), by, fix: id, commit: sha });
      resume();
      return this.get(id);
    },
    /** Close fix `id` as not done, and `why`: what its check still plays decides nothing. */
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
