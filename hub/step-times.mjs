/**
 * **The step's time, read before and after a change** (`POST /step-times { by, before, after,
 * args, hours }`, `askStepTimes`). The hub plays `research/step-time.mjs` on the code before, on
 * the code after and on the code before again, each a process of its own that warms itself. The
 * two readings of the code before give the noise band that the reading after is set against
 * (`docs/reference/step-cost.md`).
 *
 * `before` and `after` each name a checkout of the repository: `.` for the main one, or a
 * worktree's path from it, a worktree standing unchanged on a commit of main's (`treeRefusal`,
 * `hub/code.mjs`). The hub makes no tree, so whoever asks checks the code before out in a
 * worktree first. `args` are the script's own, the same for the three plays. A play is one
 * thread unless its `--minds` asks for more.
 *
 * `{ by, what: "muster", tree, args, hours }` plays `research/muster.mjs` once instead, in one checkout, `.` unless named: what a
 * level costs a step by how many of its bodies fight, are held and lie dead.
 */
import { BUDGET_HOURS } from "./recipe.mjs";

/** The script that times each step of a bout. */
const SCRIPT = "research/step-time.mjs";
/** The script that times a crowded level's. */
const MUSTER = "research/muster.mjs";

const flagsOf = (args) => Array.isArray(args) && args.every((one) => typeof one === "string");
const within = (hours) => hours > 0 && hours <= BUDGET_HOURS;

/** Queues a crowded level's reading in one checkout, or refuses it. */
function askMuster(runs, { by, tree = ".", args = [], hours = BUDGET_HOURS }) {
  const checkout = runs.checkout(tree);
  const refused = !checkout || !flagsOf(args) || !within(hours)
    ? `{ by, what: "muster", tree, args, hours }: tree a checkout of this repository, args the flags of ${MUSTER}, hours up to ${BUDGET_HOURS}`
    : checkout.refusal();
  if (refused) return { status: 400, body: { error: refused } };
  const queued = runs.start("step-times", { by, what: "muster", tree: checkout.name, args }, hours, async (log) => {
    const changed = checkout.refusal();
    if (changed) return log.say(`not played: ${changed}`);
    log.say(`a crowded level's step on ${checkout.name} at ${checkout.commit()}`);
    await log.play([MUSTER, ...args], checkout.path);
  });
  return { status: 202, body: { timing: queued, then: "GET /step-times" } };
}

/**
 * Plays the script in `before`, in `after` and in `before` again (each a `Checkout`), into `log`.
 * It stops at the first play that fails, and plays no checkout it refuses (`Checkout.refusal`).
 */
async function timeSteps(log, before, after, args) {
  log.say(`the step's time on the code before, the code after and the code before again: node ${[SCRIPT, ...args].join(" ")}`);
  for (const [name, checkout] of [["before", before], ["after", after], ["before again", before]]) {
    const refused = checkout.refusal();
    if (refused) {
      log.say(`\nnot played: ${refused}`);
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
  if (asked.what === "muster") return askMuster(runs, asked);
  const { by, args = [], hours = BUDGET_HOURS } = asked;
  const before = runs.checkout(asked.before);
  const after = runs.checkout(asked.after);
  if (!before || !after || before.path === after.path || !flagsOf(args) || !within(hours)) {
    const known = runs.checkouts().map((one) => one.name).join(", ");
    return { status: 400, body: { error: "{ by, before, after, args, hours }: before and after two checkouts of this repository, "
      + `each "." for the main one or a worktree's path (${known}); args the flags of ${SCRIPT}; hours up to ${BUDGET_HOURS}` } };
  }
  const refused = before.refusal() ?? after.refusal();
  if (refused) return { status: 400, body: { error: refused } };
  const reading = { by, before: before.name, after: after.name, args };
  const queued = runs.start("step-times", reading, hours, (log) => timeSteps(log, before, after, args));
  return { status: 202, body: { timing: queued, then: "GET /step-times" } };
}
