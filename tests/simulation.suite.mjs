import { describe } from "node:test";
import { suites } from "./harness/suites.mjs";

describe("simulation", async () => {
  for (const file of suites.get("simulation.suite.mjs")) await import("./" + file);
});
