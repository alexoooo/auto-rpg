import "../harness/preload-data.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fitTable, PREDICTOR_TABLES } from "../../research/skills/predictors.mjs";

const ROOT = new URL("../../", import.meta.url);

/**
 * Each table of predictors the game reads (`assets/skills/*-predictors.json`) is the fit of its
 * profiles as they stand (`research/skills/predictors.mjs`). The drills rewrite a table of
 * profiles (`strike-profiles.mjs`, `back-step-profiles.mjs`, `edge-profiles.mjs`) without
 * fitting its predictors again, and a predictor fitted to the old trials is read in silence: no
 * drill or match reads the asset against the trials it came from.
 */
test("every table of predictors is the fit of its profiles as they stand", () => {
  for (const asked of PREDICTOR_TABLES) {
    const written = JSON.parse(readFileSync(new URL(asked.to, ROOT), "utf8")).predictors;
    assert.ok(written.length > 0, `${asked.to} holds predictors`);
    assert.deepEqual(fitTable(asked).predictors, written, `${asked.to} is fitted again from ${asked.from}: run node research/skills/predictors.mjs --write`);
  }
});
