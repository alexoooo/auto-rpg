import { describe } from "node:test";
import { suites } from "./harness/suites.mjs";

describe("skills", async () => {
  for (const file of suites.get("skills.suite.mjs")) await import("./" + file);
});
