/**
 * **The step's time, read before and after a change** (`POST /step-times { by, before, after,
 * args, hours }`, `askStepTimes`). The hub plays `research/step-time.mjs` on the code before, on
 * the code after and on the code before again, each a process of its own that warms itself. The
 * two readings of the code before give the noise band that the reading after is set against
 * (`docs/reference/step-cost.md`).
 *
 * `before` and `after` each name a checkout of the repository: `.` for the main one, or a
 * worktree's path from it. The hub makes no tree, so whoever asks checks the code before out in
 * a worktree first. `args` are the script's own, the same for the three plays. A play is one
 * thread unless its `--minds` asks for more.
 */
import { BUDGET_HOURS } from "./recipe.mjs";

/** The script that times each step of a bout. */
const SCRIPT = "research/step-time.mjs";

/**
 * Plays the script in `before`, in `after` and in `before` again (each a `Checkout`), into `log`.
 * It stops at the first play that fails, and plays no checkout with a file not committed.
 */
async function timeSteps(log, before, after, args) {
  log.say(`the step's time on the code before, the code after and the code before again: node ${[SCRIPT, ...args].join(" ")}`);
  for (const [name, checkout] of [["before", before], ["after", after], ["before again", before]]) {
    const dirty = checkout.uncommitted();
    if (dirty.length > 0) {
      log.say(`\nnot played: ${dirty.join(", ")} changed and not committed in ${checkout.name}`);
      return;
    }
    log.say(`\n${name}: ${checkout.name} at ${checkout.commit()}`);
    const exit = await log.play([SCRIPT, ...args], checkout.path);
    if (exit !== 0) return;
  }
}

/**
 * Answers a call of the route, `asked` being its body: a refusal, or the reading queued on
 * `runs` (`LoggedRuns`) with where its log will be.
 */
export function askStepTimes(runs, asked) {
  const { by, args = [], hours = BUDGET_HOURS } = asked;
  const before = runs.checkout(asked.before);
  const after = runs.checkout(asked.after);
  const flags = Array.isArray(args) && args.every((one) => typeof one === "string");
  if (!before || !after || before.path === after.path || !flags || !(hours > 0 && hours <= BUDGET_HOURS)) {
    const known = runs.checkouts().map((one) => one.name).join(", ");
    return { status: 400, body: { error: "{ by, before, after, args, hours }: before and after two checkouts of this repository, "
      + `each "." for the main one or a worktree's path (${known}); args the flags of ${SCRIPT}; hours up to ${BUDGET_HOURS}` } };
  }
  const dirty = [before, after].flatMap((one) => one.uncommitted().map((file) => `${file} in ${one.name}`));
  if (dirty.length > 0) {
    return { status: 400, body: { error: `${dirty.join(", ")} changed and not committed: a time is read on committed code alone` } };
  }
  const reading = { by, before: before.name, after: after.name, args };
  const queued = runs.start("step-times", reading, hours, (log) => timeSteps(log, before, after, args));
  return { status: 202, body: { timing: queued, then: "GET /step-times" } };
}
