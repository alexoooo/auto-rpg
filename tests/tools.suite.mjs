import { describe } from "node:test";
import { suites } from "./harness/suites.mjs";

describe("tools", async () => {
  for (const file of suites.get("tools.suite.mjs")) await import("./" + file);
});
