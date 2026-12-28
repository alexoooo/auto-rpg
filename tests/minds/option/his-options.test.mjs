import test from "node:test";
import assert from "node:assert/strict";
import { MINDS, partLookup } from "../../../src/app/catalog.ts";
import { optionsOf } from "../../../src/minds/option/assembly/config.ts";

/**
 * The empty-handed Warrior's Mind names its Options, one of them set its own way, where every other Mind has all on offer unnamed. An
 * Option registered after it would reach every body but him, and nothing would say so.
 */
test("the empty-handed Warrior's Mind names every Option on offer, in the order registered", () => {
  const kinds = (mind) => optionsOf(mind, partLookup).map(({ kind }) => kind);
  assert.deepEqual(kinds(MINDS["option-tuned"].config), kinds(MINDS["option-standard"].config));
});
