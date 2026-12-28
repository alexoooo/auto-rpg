import test from "node:test";
import assert from "node:assert/strict";
import { inFocus, outside } from "../hub/focus.mjs";

const FOCUS = { fighters: [{ body: "man", loadout: ["empty", "empty"] }] };
const MAN = { body: "man", loadout: ["empty", "empty"], skills: ["walk/staggered"] }, ARMED = { ...MAN, loadout: ["empty", "sword"] };
const KNOWN = new Map([["option-aaaaaa", MAN], ["option-bbbbbb", { body: "woman", loadout: ["empty", "empty"] }]]);

// The walk's benches and a fix's bouts were played on the Rogue, the Skeleton and the armed Warrior while the owner had asked for the empty-handed Warrior alone.
test("a request that names another fighter, however it names it, is told whom, and one on the Warrior passes", () => {
  const said = (asked) => outside(asked, KNOWN, FOCUS);
  assert.equal(said({ by: "a", workflow: "skill", body: "woman", variation: "balance/stepwise" }), "woman");
  assert.equal(said({ fighter: MAN, opponents: [MAN, ARMED] }), "man holding empty and sword");
  assert.equal(said({ checks: [{ fighter: "option-aaaaaa", beside: "option-bbbbbb" }] }), "woman holding empty and empty");
  assert.equal(said({ entrants: ["option-tuned/man/empty,empty+walk/staggered", "option-tuned/skeleton/empty,empty"] }), "skeleton holding empty and empty");
  assert.equal(said({ by: "a", body: "man", why: "slower than the woman", fighter: "option-aaaaaa", entrants: ["option-tuned/man/empty,empty+walk/staggered"], hours: 2, tree: null }), null);
  assert.equal(inFocus({ body: "woman" }, { fighters: [] }), true, "none named is everyone");
});
