import test from "node:test";
import assert from "node:assert/strict";
import { failing, inventoryFaults } from "../../scripts/inventory.mjs";
import { byHand, given, measuredFrom, notPriced } from "../../src/skills/framework/profile/source.ts";

/**
 * A row once reported only its first fault. A pairing found by name lost the second fault.
 * The list once held rows with no bodies, so a row that came to fail for another body passed.
 * This shows each way of failing is named, a reading of the body's own is not, and each way the
 * rows and the list can differ is a fault.
 */
test("the inventory names every way a source fails, and every way the rows differ from the list", () => {
  const side = (by, own = true) => ({ own, of: "a body", by, gaps: [] });
  assert.deepEqual(failing(byHand([], "a reason")), ["by hand"]);
  assert.deepEqual(failing(notPriced("a reason")), ["not priced"]);
  assert.deepEqual(failing(given("a reason")), []);
  assert.deepEqual(failing(measuredFrom({ body: side("numbers"), target: side("numbers", false) })), []);
  assert.deepEqual(failing(measuredFrom({ body: side("name"), target: side("rule"), pairing: true })), ["measured for the pairing", "found by a name", "found by a rule"]);

  const known = { "a row": ["one body", "another"] };
  assert.deepEqual(inventoryFaults(known, known), []);
  assert.equal(inventoryFaults({ ...known, "a new row": ["one body"] }, known).length, 1);
  assert.equal(inventoryFaults({}, known).length, 1);
  assert.equal(inventoryFaults({ "a row": ["one body", "another", "a third"] }, known).length, 1);
  assert.equal(inventoryFaults({ "a row": ["one body"] }, known).length, 1);
});
