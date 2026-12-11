/**
 * **Kept rows played again on other code** (`POST /replays { by, tree, evaluation, protocol,
 * subjects, minutes }`, `askReplay`). The hub plays an evaluation's cases in `tree`, a worktree
 * of the repository that holds a change, and sets each row against the row the main checkout
 * keeps of the same key (`.cache/evaluations/`, `scripts/evaluation-rows.mjs`). It names each
 * row that moved and what of it moved: its reading, how long it played, its fault or its digest.
 * So a change that claims to move no reading is held to every reading, where the evaluation's
 * own check plays a few found rows again and compares their digests alone.
 *
 * The worktree keeps its own rows, so the main checkout's are read and never written. A row is
 * compared only where it was played on the worktree's commit: its cases are played again where
 * the worktree keeps a row of other code (`--fresh`). A case whose key the main checkout keeps
 * no row of is counted and not compared, and a change to what a case's key covers (its world,
 * what its bodies load) leaves every row so.
 *
 * `protocol` is always named, since the evaluation writes one protocol's rows to its file.
 * `subjects` are the evaluation's own names for them. `minutes` is the evaluation's own budget
 * (`--budget`): past it the rows complete by then are compared. The hub ends the run past
 * `BUDGET_HOURS` whatever it is at. It plays on the evaluation's own count of workers, which is
 * the hub's lane rule (`defaultLanes`).
 */
import { readFileSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";
import { BUDGET_HOURS } from "./recipe.mjs";

/** The script that plays an evaluation. */
const SCRIPT = "scripts/evaluate.mjs";

/** What of a row a replay is held to. */
const HELD = Object.freeze(["reading", "played", "fault", "digest"]);

/** A name of an evaluation or of a protocol. */
const NAME = /^[\w-]+$/;

/** The parts of `row` (`HELD`) that differ from `kept`, the row kept of its key. */
const movedOf = (kept, row) => HELD.filter((part) => !isDeepStrictEqual(kept[part], row[part]));

/**
 * Sets `cases`, the rows an evaluation wrote (`--json`), against `kept`, the main checkout's
 * rows by key. `commit` is the code the rows are to be of. It gives the lines that say what moved.
 */
function comparison(cases, kept, commit) {
  const rows = [...new Map(cases.map((one) => [one.key, one])).values()];
  const played = rows.filter((one) => one.from.commit === commit && !one.from.changed);
  const known = played.filter((one) => kept.has(one.key));
  const moved = known.map((one) => ({ row: one, parts: movedOf(kept.get(one.key), one) })).filter((one) => one.parts.length > 0);
  const lines = moved.map(({ row, parts }) =>
    `moved (${parts.join(", ")}): ${row.subjects.join(" v ") || "no subject"} ${JSON.stringify(row.condition)} ${row.key}`);
  const found = rows.length - played.length;
  return [
    ...lines,
    `rows played on ${commit.slice(0, 9)}: ${played.length}; of them with a row kept in the main checkout: ${known.length}; `
      + `of those moved: ${moved.length}`,
    ...(known.length === 0 ? ["nothing was compared: the main checkout keeps no row of these keys"] : []),
    ...(found > 0 ? [`rows found in the worktree from other code and not compared: ${found}`] : []),
  ];
}

/** Plays the evaluation in `tree` (a `Checkout`) with `args`, into `log`, then compares what it wrote to `out`. */
async function replay(log, { tree, evaluation, args, out, keptRows }) {
  const dirty = tree.uncommitted();
  if (dirty.length > 0) {
    log.say(`not played: ${dirty.join(", ")} changed and not committed in ${tree.name}`);
    return;
  }
  // The main checkout's rows are read before anything is played.
  const kept = keptRows(evaluation);
  const commit = tree.repo.head();
  const where = `${tree.name} at ${commit.slice(0, 9)}`;
  log.say(`${evaluation} played again in ${where}, against the ${kept.size} rows the main checkout keeps of it`);
  log.say(`node ${args.join(" ")}\n`);
  const exit = await log.play(args, tree.path);
  if (exit !== 0) {
    log.say("not compared: the evaluation did not end well");
    return;
  }
  log.say("");
  for (const line of comparison(JSON.parse(readFileSync(out, "utf8")).cases, kept, commit)) log.say(line);
  log.say(`the rows it played are in ${out}`);
}

/**
 * Answers a call of the route, `asked` being its body: a refusal, or the replay queued on `runs`
 * (`LoggedRuns`) with where its log will be. `keptRows(evaluation)` gives the main checkout's
 * rows of an evaluation, by key.
 */
export function askReplay(runs, keptRows, asked) {
  const { by, evaluation, protocol, subjects = [], minutes = 10 } = asked;
  const tree = runs.checkout(asked.tree);
  const names = Array.isArray(subjects) && subjects.every((one) => typeof one === "string" && one !== "" && !one.startsWith("-"));
  const named = [evaluation, protocol].every((one) => typeof one === "string" && NAME.test(one)) && evaluation !== "table";
  if (!tree || tree.path === runs.root || !named || !names || !(minutes > 0 && minutes <= BUDGET_HOURS * 60)) {
    const known = runs.checkouts().map((one) => one.name).filter((one) => one !== ".").join(", ") || "none";
    const error = `{ by, tree, evaluation, protocol, subjects, minutes }: tree a worktree of this repository's (${known}), `
      + `never the main checkout, whose rows it is set against; evaluation and protocol as ${SCRIPT} names them; `
      + `subjects its names for them; minutes its budget, up to ${BUDGET_HOURS * 60}`;
    return { status: 400, body: { error } };
  }
  const dirty = tree.uncommitted();
  if (dirty.length > 0) {
    const error = `${dirty.join(", ")} changed and not committed in ${tree.name}: rows are played on committed code alone`;
    return { status: 400, body: { error } };
  }
  const replaying = { by, tree: tree.name, evaluation, protocol, subjects, minutes };
  const queued = runs.start("replays", replaying, BUDGET_HOURS, (log) => {
    const out = log.file.replace(/\.log$/, ".json");
    const args = [SCRIPT, evaluation, ...subjects, "--protocol", protocol, "--fresh", "--budget", String(minutes), "--json", out];
    return replay(log, { tree, evaluation, args, out, keptRows });
  });
  return { status: 202, body: { replaying: queued, then: "GET /replays" } };
}
