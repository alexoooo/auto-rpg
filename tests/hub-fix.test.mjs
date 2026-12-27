import test from "node:test";
import assert from "node:assert/strict";
import { fixes, fixWorkflow, standing } from "../hub/fix.mjs";
import { worseBeside } from "../hub/lapses.mjs";
import { worseMixed } from "../hub/mixed.mjs";
import { scheduler } from "../hub/schedule.mjs";

/** A set's reading of one change, each measure's interval as given. */
const setRead = (won, seconds, falls) => ({ changes: [{ name: "mended", ...Object.fromEntries(Object.entries({ won, seconds, falls }).map(([mark, [from, to]]) => [mark, { by: (from + to) / 2, from, to }])) }] });
/** Bouts read beside three plays, each row's change with each play as given, all with one error. */
const boutsRead = (score, falls) => Object.fromEntries(Object.entries({ score, falls }).map(([row, changes]) => [row, { said: `by ${changes}`, paired: changes.map((change) => ({ change, se: .02 })) }]));

// Three mended faults sat a whole evening as settings, each waiting on more readings asked for on the way, and nothing said they were not applied.
test("a fix's check, bouts or a set, is played before all that waits, and while one that harms nothing is not applied nothing else is", async () => {
  const facts = [], begun = [], ends = [], asked = [], offered = new Set(["bouts", "set"]);
  const run = scheduler(2, { held: () => standing(facts) !== null });
  const job = (name) => () => { begun.push(name); return new Promise((done) => ends.push(done)); };
  const turn = () => new Promise((done) => setImmediate(done));
  const repo = { isAncestor: (one, of) => of === "main" || of === "HEAD" || one <= of, git: ([, last]) => last === "--name-only" ? "tests/one.test.mjs" : last };
  const play = (kind, type, lane) => ({ type, tried: () => [offered.has(kind) ? null : "no such setting"],
    ask: (what, fix) => what.starts === 0 ? { status: 400, body: { error: "starts" } }
      : { start: () => { asked.push(what); run(job(fix), lane, "fixes", fix); return { status: 202, body: {} }; } } });
  const hub = fixWorkflow({ facts: () => facts, record: (fact) => facts.push(fact), repo, now: () => new Date().toISOString(), resume: run.resume,
    plays: { "/bouts": play("bouts", "lapses", "bouts"), "/set": play("set", "crypt") }, playing: (id) => [...run.running(), ...run.waiting()].some(({ what }) => what === id) });
  const opened = (broken, ...checks) => hub.open({ workflow: "fix", by: "a", broken, commit: "1111111", test: "tests/one.test.mjs", checks });
  const read = (type, fix, worse) => { facts.push({ type, at: new Date().toISOString(), fix, worse }); ends.shift()(); return turn(); };

  run(job("a set"));
  await turn();
  run(job("a skill's look"), "look");
  run(job("a probe"), "probe", "probes");
  assert.match(opened("it", { play: "/look" }).body.error, /^checks: .*one of \/bouts, \/set/);
  assert.match(hub.open({ by: "a", broken: "it", commit: "1111111", test: "tests/one.test.mjs", checks: [{ play: "/set" }], marks: ["steps"] }).body.error, /^marks: /);
  const one = opened("a walk's time jumps", { play: "/set", starts: 8 }).body.id;
  assert.deepEqual(asked, [{ starts: 8, by: "a" }]);
  assert.equal(hub.play(one).status, 409, "it is asked once");
  ends.shift()();
  await turn();
  assert.deepEqual(begun, ["a set", one], "it passes the look and the probe that waited before it");

  await read("crypt", one, worseMixed(setRead([-.1, .1], [-9, 12], [-.2, .3])));
  assert.deepEqual([standing(facts).id, begun.length], [one, 2]);
  assert.match(hub.list()[0].next.say, /^NOT APPLIED/);
  assert.match(hub.applied(one, { by: "a", commit: "2222222" }).body.error, /can still be picked/);
  offered.delete("set");
  assert.equal(hub.applied(one, { by: "a", commit: "1111111" }).status, 400, "the commit that only offers it applies nothing");
  assert.equal(hub.applied(one, { by: "a", commit: "2222222" }).body.step, "applied");
  await turn();
  assert.deepEqual(begun.slice(2), ["a probe", "a skill's look"]);
  ends.splice(0).forEach((end) => end());
  await new Promise((done) => setTimeout(done, 2));

  const two = opened("a step by the foot just landed", { play: "/bouts", starts: 150 }).body.id;
  await turn();
  await read("lapses", two, worseBeside(boutsRead([-.09, -.08, -.1], [.3, .2, .01])));
  assert.deepEqual([fixes(facts)[0].step, fixes(facts)[0].worse, standing(facts)], ["refused", ["score, by -0.09,-0.08,-0.1"], null]);
  await new Promise((done) => setTimeout(done, 2));

  const three = opened("a kick on air", { play: "/bouts" }).body.id;
  await turn();
  assert.deepEqual([hub.drop(three, { by: "a" }).status, hub.drop(three, { by: "a", why: "it is no fault" }).body.step], [400, "not done"]);
  await read("lapses", three, []);
  assert.deepEqual([fixes(facts)[0].step, standing(facts)], ["not done", null], "what it still played decides nothing");
  await new Promise((done) => setTimeout(done, 2));

  // A mend shown harmless in the Crypt stood at "apply" and so kept its own ordinary bouts from being played.
  offered.add("set");
  const before = asked.length;
  assert.equal(opened("a way shut in", { play: "/set" }, { play: "/bouts", starts: 0 }).status, 400);
  assert.equal(asked.length, before, "none of its checks is played where one is refused");
  const four = opened("a way shut in", { play: "/set" }, { play: "/bouts" }).body.id;
  await turn();
  await read("crypt", four, []);
  assert.deepEqual([fixes(facts)[0].step, standing(facts)], ["play", null], "one read of two applies nothing");
  assert.deepEqual(begun.slice(-2), [four, four], "its bouts are played once its set is read");
  await read("lapses", four, []);
  assert.deepEqual([fixes(facts)[0].step, standing(facts)?.id], ["apply", four]);
  hub.drop(four, { by: "a", why: "read" });

  assert.deepEqual(worseMixed(setRead([-.3, -.1], [2, 20], [-.2, .3])), ["mended's won by -0.2 (-0.3 to -0.1)", "mended's seconds by 11 (2 to 20)"]);
  assert.deepEqual(worseMixed(setRead([.1, .3], [-20, -2], [-.3, -.1])), []);
});
