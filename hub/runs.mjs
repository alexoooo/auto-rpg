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

/** Child process `child`'s exit and what it printed, once it ends; each line of its stderr given to `onLine` as it comes. */
export async function ended(child, onLine = null) {
  let out = "", err = "", line = 0;
  child.stdout.on("data", (chunk) => { out += chunk; });
  child.stderr.on("data", (chunk) => {
    err += chunk;
    for (let end; onLine && (end = err.indexOf("\n", line)) >= 0; line = end + 1) onLine(err.slice(line, end).trim());
  });
  const exit = await new Promise((done) => child.on("close", done));
  return { exit, out, err };
}
