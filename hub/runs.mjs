/** **A run the hub starts** (a child Node process), read to its end. */

/**
 * What a run that failed says: its error's own line (`Error: ...`), not the line of source a stack
 * prints above it; else the last line it wrote, with its exit; else its exit. A strides trial's
 * fighter failed saying only "exit 1", and its task's next asked the trial again with nothing to fix.
 */
export const errorLine = ({ err, exit }) => {
  const lines = err.split("\n").map((line) => line.trim()).filter(Boolean);
  return lines.find((line) => /^\w*Error\b.*:/.test(line)) ?? (lines.length ? `${lines.at(-1)} (exit ${exit})` : `exit ${exit}`);
};

/** The JSON a script prints last on its own line. */
export const lastJson = (text) => JSON.parse(text.trim().split("\n").reverse().find((line) => line.startsWith("{")) ?? "null");

/** What a child Node given `args` that never started ends as: no exit, and its error's line saying so in words (`errorLine` reads it), "node <args> failed to start: <why>". */
const unstarted = (args, error) => ({ exit: null, out: "", err: `Error: node ${args.join(" ")} failed to start: ${error.code ?? error.message}\n` });

/** The run `start` begins, a child Node given `args`, read to its end (`ended`); one whose start throws ends as one that never started. */
export async function ran(args, start) {
  let child;
  try { child = start(); } catch (error) { return unstarted(args, error); }
  return ended(child);
}

/**
 * Child process `child`'s exit and what it printed, once it ends; each line of its stderr given to `onLine` as it comes.
 * One that never started (its error with no process made) closes nothing, and ends as its error says.
 */
export async function ended(child, onLine = null) {
  let out = "", err = "", line = 0;
  child.stdout.on("data", (chunk) => { out += chunk; });
  child.stderr.on("data", (chunk) => {
    err += chunk;
    for (let end; onLine && (end = err.indexOf("\n", line)) >= 0; line = end + 1) onLine(err.slice(line, end).trim());
  });
  let never = null;
  const exit = await new Promise((done) => {
    child.on("close", done);
    child.on("error", (error) => { if (child.pid === undefined) { never = unstarted(child.spawnargs?.slice(1) ?? [], error); done(null); } });
  });
  return never ?? { exit, out, err };
}
