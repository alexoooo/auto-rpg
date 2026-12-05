/** **A run the hub starts** (a child Node process), read to its end. */

/** What a run that failed says: its error's own line (`Error: ...`), not the line of source a stack prints above it; else its exit. */
export const errorLine = ({ err, exit }) => err.split("\n").map((line) => line.trim()).find((line) => /^\w*Error\b.*:/.test(line)) ?? `exit ${exit}`;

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
