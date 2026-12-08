/**
 * **A bout's lapses**: what a bout shows of how its bodies carry themselves and finish, apart from
 * who won, read as it plays (`hub/play.mjs`) and kept with each bout (`Bout.lapses`,
 * `src/app/hub-record.ts`). Reading them changes no bout: nothing here writes to the duel.
 *
 * Each side's, so far:
 * - **its falls**: each time it went down, when, whether a blow or a clash met it in the `BEFORE`
 *   seconds before (`Duel.blows` holds every new closing touch of the two bodies, wounding or
 *   not), what its Mind was running the step before it was down, and how far apart the two
 *   bodies' centres were. A fall no touch came before is one "with nothing touching";
 * - **each spell it lay**: from when to when (its rising, or the bout's end), and how long after it
 *   went down the first blow that wounded it lying came; none where it rose or the bout ended
 *   unwounded. The other side's lapse: a foe that lay and was not attacked.
 *
 * A touch under way for longer than `BEFORE` (a body leaning on the other) is no new touch, so a
 * fall under one reads as untouched; how far apart the two were says which those are.
 */
import { SIDES } from "../src/game/arena/duel.ts";

/** How long before a fall a touch counts as what came before it, s. */
export const BEFORE = 1;

const round = (x) => Math.round(x * 100) / 100;

/**
 * Watch `duel`: `take()` after each step of its world, `read()` once it is over, each side's
 * lapses in `SIDES`' order, `{ falls: [[time, touched, doing, apart]], lay: [[from, to, hit]] }`.
 */
export function watchLapses(duel) {
  const sides = SIDES.map((side) => ({ me: duel.duelists[side], down: false, doing: null, falls: [], lay: [] }));
  let read = 0;
  return {
    take() {
      const now = duel.clock, blows = duel.blows;
      // A blow that wounds a body lying is the first at it, where it has had none this spell.
      for (; read < blows.length; read++) for (const one of sides) {
        const spell = one.down ? one.lay.at(-1) : null;
        if (spell && spell[2] === null && blows[read].sides.some((s) => s.fighter === one.me.id && s.damage > 0)) spell[2] = round(blows[read].time - spell[0]);
      }
      const [a, b] = sides.map((one) => one.me.body.view.stance.centre), apart = Math.hypot(a.x - b.x, a.z - b.z);
      for (const one of sides) {
        const down = one.me.body.view.down;
        if (down && !one.down) {
          const touched = blows.some((blow) => blow.time >= now - BEFORE && blow.sides.some((s) => s.fighter === one.me.id));
          one.falls.push([round(now), touched, one.doing, round(apart)]);
          one.lay.push([round(now), null, null]);
        } else if (!down && one.down) one.lay.at(-1)[1] = round(now);
        if (!down) one.doing = one.me.minded?.report?.engagement?.phase ?? null;
        one.down = down;
      }
    },
    read() {
      return sides.map(({ falls, lay }) => ({ falls, lay: lay.map(([from, to, hit]) => [from, to ?? round(duel.clock), hit]) }));
    },
  };
}

/** `values`' mean and its standard error (null for fewer than two), to three places. */
function meanOf(values) {
  const n = values.length, mean = n ? values.reduce((a, x) => a + x, 0) / n : 0, r = (x) => Math.round(x * 1000) / 1000;
  return { mean: r(mean), se: n > 1 ? r(Math.sqrt(values.reduce((a, x) => a + (x - mean) ** 2, 0) / (n - 1) / n)) : null };
}

/**
 * **The lapses of `bouts` read together** (each a `Bout` that keeps them, `[the fighter's, its
 * opponent's]`): for each of the two (`mine`, `theirs`), a bout, each with its error over the
 * bouts,
 * - `falls`, and `untouched`, those with nothing touching; `doing`, what its Mind was running
 *   before each untouched fall, by how many;
 * - `foeLay`: the spells its foe lay (`spells`), how many of them it wounded the foe lying in
 *   (`hit`), the seconds a bout the foe lay (`seconds`), the seconds a bout the foe lay before
 *   the first blow at it, a spell never hit counted whole (`unhit`), and, over the spells hit,
 *   the median seconds to that blow (`first`).
 */
export function lapsesRead(bouts) {
  const kept = bouts.filter((bout) => bout.lapses), median = (v) => v.length ? [...v].sort((a, b) => a - b)[Math.floor(v.length / 2)] : null;
  const of = (k) => {
    const own = kept.map((bout) => bout.lapses[k]), foe = kept.map((bout) => bout.lapses[1 - k]), doing = {};
    for (const { falls } of own) for (const [, touched, did] of falls) if (!touched) doing[did ?? "none"] = (doing[did ?? "none"] ?? 0) + 1;
    const spells = foe.flatMap(({ lay }) => lay);
    return {
      falls: meanOf(own.map(({ falls }) => falls.length)), untouched: meanOf(own.map(({ falls }) => falls.filter(([, touched]) => !touched).length)), doing,
      foeLay: { spells: spells.length, hit: spells.filter(([, , hit]) => hit !== null).length,
        seconds: meanOf(foe.map(({ lay }) => lay.reduce((sum, [from, to]) => sum + to - from, 0))),
        unhit: meanOf(foe.map(({ lay }) => lay.reduce((sum, [from, to, hit]) => sum + (hit ?? to - from), 0))),
        first: median(spells.filter(([, , hit]) => hit !== null).map(([, , hit]) => hit)) },
    };
  };
  return { bouts: kept.length, seconds: meanOf(kept.map((bout) => bout.time)), mine: of(0), theirs: of(1) };
}
