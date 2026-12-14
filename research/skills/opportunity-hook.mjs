/**
 * In an opportunity worker alone, let one requested strike try its motion outside its
 * predicted reach. Keep the executor's physical refusals and the arbiter's resource check.
 * Observe admission and exit so a refused order or another strike never counts as a miss.
 */
const edits = [
  ["const own = executor.readiness(view, action, effector, target, around);",
    "const own = globalThis.__attempt.read(view, action, effector, () => executor.readiness(view, action, effector, target, around));"],
  ["state.live.push(item);", "state.live.push(item); globalThis.__attempt.start(view, item);"],
  ["item.committed ||= change.phase", "globalThis.__attempt.stage(item, time); item.committed ||= change.phase"],
  ["const ids = new Set<number>();", "globalThis.__attempt.trace(view); const ids = new Set<number>();"],
  ["record(item, ending, time);", "globalThis.__attempt.end(item, ending, time); record(item, ending, time);"],
];

export async function load(url, context, next) {
  const result = await next(url, context);
  if (url.endsWith("/src/skills/perception/sweep.ts")) {
    const source = typeof result.source === "string" ? result.source : new TextDecoder().decode(result.source);
    if (!source.includes("export function firstCrossing(")) throw new Error("cannot observe a sweep");
    return { ...result, source: source.replace("export function firstCrossing(", "function crossing(") + `
      export function firstCrossing(foe, path) {
        const hit = crossing(globalThis.__attempt?.project?.(foe) ?? foe, path);
        globalThis.__attempt?.sweep?.(path, hit);
        return hit;
      }` };
  }
  if (!url.endsWith("/src/skills/framework/action-instances.ts")) return result;
  let text = typeof result.source === "string" ? result.source : new TextDecoder().decode(result.source);
  for (const [was, now] of edits) {
    if (text.split(was).length !== 2) throw new Error(`cannot observe strike at ${was}`);
    text = text.replace(was, now);
  }
  return { ...result, source: text };
}
