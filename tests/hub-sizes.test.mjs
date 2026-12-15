import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { besidePlays } from "../hub/lapses.mjs";
import { fieldsOf, ROWS, rowNames, sized, sizeFaults } from "../hub/sizes.mjs";

const REPOSITORY = new URL("../", import.meta.url);

/**
 * A count of stored bouts reads each row by its fields' names, scanned from the tuple types: read by
 * hand by index, a field moved in `Lift` read another (`feetBrief` reads `lift[35]` for `across`),
 * and the long double support was counted on 20 kept falls and mended twice before a count of the
 * stored bouts put it behind 4 in a hundred of them. A scan that misnames one field answers with
 * plausible numbers, and nothing else reads the names. Here a made declaration with a nested tuple,
 * a generic and a repeated name is scanned with the repository's own types, which must name each
 * field a row's time is read from; and a made bout's rows, laid out by those names, are counted
 * whole, with a clause on the row before failing at the first row and so passing under `none`.
 */
test("a fault is sized from rows read by the names their types declare", () => {
  const folder = mkdtempSync(join(tmpdir(), "hub-sizes-"));
  try {
    writeFileSync(join(folder, "made.ts"), "type Made = readonly [time: number, swing: readonly [a: number, b: number] | null,\n  kept: Map<string, number>, time: number, last?: string];\n");
    assert.deepEqual(fieldsOf(pathToFileURL(`${folder}/`), "made.ts", "Made"), ["time", "swing", "kept", "time2", "last"]);
  } finally { rmSync(folder, { recursive: true, force: true }); }
  const names = rowNames(REPOSITORY);
  for (const [kind, { start, length, end }] of Object.entries(ROWS))
    for (const field of [start, length, end].filter(Boolean)) assert.ok(names[kind].includes(field), `${kind}: ${field} in ${names[kind].join(", ")}`);
  const lift = (fields) => names.lifts.map((name) => fields[name] ?? 0);
  const side = (lifts, falls) => ({ falls, lifts, landings: [lifts.length, []] });
  const bout = { opponent: "foe", gap: 3, left: true, outcome: "won", time: 10, lapses: [side([
    lift({ time: 1, took: 0.3, foot: "foot.left", whose: "walk" }),
    lift({ time: 1.5, took: 0.3, foot: "foot.right", whose: "walk" }),
    lift({ time: 2, took: 0.3, foot: "foot.left", whose: "walk" }),
  ], [[2.8, false, null, 1], [4, true, null, 1]]), side([], [])] };
  const long = { rows: "lifts", within: 1.5, where: [{ field: "r.since", op: ">", value: 0.15 }] };
  assert.equal(sizeFaults(names, long), null);
  const reads = "a fall follows a row within 1.5 s after its time; a clause on p fails where no row is before, so under none it passes; "
    + "since is from the end of the row before to this one's start";
  const answer = (held, followed, after) => ({ bouts: 1, rows: { mean: 3, se: null }, held: { mean: held, se: null }, followed: followed / held, anySecond: 0.15,
    untouched: { mean: 1, se: null }, fallsAfter: after, counts: { held, followed, falls: 1, after }, reads });
  assert.deepEqual(sized([bout], names, long), answer(2, 2, 1));
  assert.deepEqual(sized([bout], names, { ...long, where: [], none: [[{ field: "p.whose", op: "=", value: "walk" }]] }), answer(1, 0, 0));
  assert.match(sizeFaults(names, { ...long, where: [{ field: "r.speed", op: ">", value: 0 }] }), /its name of lifts's: time, foot,/);
}, { timeout: 10_000 });

/**
 * A set of bouts is read against three plays of what it changes, each its gaps moved 10 µm
 * (`DITHERS`): paired by a gap read exactly, as by hand, a dithered play pairs with no bout of
 * another, and the paired change is read over none. Here three made plays at dithered gaps and a
 * set at the league's pair bout by bout, and the whole reading is asserted.
 */
test("a set is read beside three dithered plays, paired bout by bout", () => {
  const bout = (gap, left, outcome, falls) => ({ opponent: "foe", gap, left, outcome, time: 5,
    lapses: [{ falls: Array.from({ length: falls }, () => [1, false, null, 1]), landings: [0, []] }, { falls: [], landings: [0, []] }] });
  const play = (dither, outcomes) => [bout(3 + dither, true, outcomes[0], 0), bout(3 + dither, false, outcomes[1], 1)];
  const read = besidePlays(play(0, ["won", "won"]), [play(0, ["won", "lost"]), play(1e-5, ["lost", "lost"]), play(-1e-5, ["drawn", "drawn"])]);
  assert.deepEqual(read.score, { set: 1, plays: [0.5, 0, 0.5], mean: 0.333, spread: 0.289, spreads: 2.309,
    paired: [{ change: 0.5, se: 0.5, bouts: 2 }, { change: 1, se: 0, bouts: 2 }, { change: 0.5, se: 0, bouts: 2 }],
    said: "1 against 0.333 ± 0.289 over three plays (0.5, 0, 0.5); paired by play +0.5 ± 0.5, +1 ± 0, +0.5 ± 0" });
  assert.deepEqual(read.untouched.paired.map(({ bouts }) => bouts), [2, 2, 2]);
});
