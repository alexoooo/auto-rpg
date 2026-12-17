/** Share game setup within a process. Each test file has exactly one entry in the runner. */
import { readdirSync } from "node:fs";

function suite(file) {
  switch (file) {
    case "arena-setup.test.mjs": // Must start with no data loaded.
    case "evaluation/swap.test.mjs": // Substitutes the entrant registry before the catalog loads.
    case "core-step-cost.test.mjs": // Profiles in its own processes.
    case "core-boundary.test.mjs": // Scans the source without loading the game.
      return file;
  }
  if (/^(minds\/|core-|rapier-|runtime-)/.test(file)) return "simulation.suite.mjs";
  if (/^(evaluation\/|skills\/|layer-)/.test(file)) return "skills.suite.mjs";
  return "tools.suite.mjs";
}

export const suites = new Map();
for (const path of readdirSync(new URL("../", import.meta.url), { recursive: true }).sort()) {
  if (!path.endsWith(".test.mjs")) continue;
  const file = path.replaceAll("\\", "/");
  const entry = suite(file);
  if (!suites.has(entry)) suites.set(entry, []);
  suites.get(entry).push(file);
}
