/**
 * **A bout's lapses**: what a bout shows of how its bodies carry themselves and finish, apart from
 * who won, read as it plays (`hub/play.mjs`) and kept with each bout (`Bout.lapses`,
 * `src/app/hub-record.ts`). Reading them changes no bout: nothing here writes to the duel.
 *
 * Each side's, so far:
 * - **its falls**: each time it went down, when, whether a blow or a clash met it in the `BEFORE`
 *   seconds before (`Duel.blows` holds every new closing touch of the two bodies, wounding or
 *   not), what its Mind was running the step before it was down, how far apart the two
 *   bodies' centres were, and how many times what its Mind ran changed in the `LATELY` seconds
 *   before. A fall no touch came before is one "with nothing touching";
 * - **the blows that wounded it**: how many while it stood and while it lay, and the share of its
 *   full life each lot took (`lifeTaken` over its pool's full life): what striking a body lying
 *   is worth beside striking it standing;
 * - **its strikes**: how many it began (its Mind's course turned to a strike, `Engagement.kind`,
 *   or to another strike) at a foe standing and at a foe lying, and the share of the foe's full
 *   life the blows took that landed while a strike of its ran, at each: what a strike begun at a
 *   foe lying comes to, apart from what bodies falling on each other take;
 * - **how each of its strikes ended**: each action it ended that was aimed at a body (its skills'
 *   own record, `MindReport.ended`): when it began, the action and limb, how it ended (its
 *   ending's kind, and why where it says), whether it committed (went past its preparation),
 *   the share of the foe's full life the blows took between its beginning and its end, and
 *   whether the foe was down as it began;
 * - **what it did while its foe lay**: the seconds its foe was down, by what it was doing then:
 *   down itself, or what kind of course its Mind was running (`Engagement.kind`: a walk, a
 *   strike, a hold). Where the seconds a foe lies go that no blow is begun in;
 * - **its picks**: how many times what its Mind ran changed while it was up (a walk by another
 *   gait or to another place, a hold, a blow: `Engagement.phase`), and the seconds it was up;
 * - **each spell it lay**: from when to when (its rising, or the bout's end), and how long after it
 *   went down the first blow that wounded it lying came; none where it rose or the bout ended
 *   unwounded. The other side's lapse: a foe that lay and was not attacked;
 * - **which way it went**: the seconds it travelled on its feet faster than `MOVING`, by the way
 *   its centre went over the last `OVER` seconds against the way its pelvis faced: forward (within
 *   `CONE` of it), backward (within `CONE` of straight back) or sideways; of the backward
 *   seconds, those its foe was behind it (it backed toward its foe). And each stretch it went
 *   backward for `STRETCH` seconds or longer: from when to when, whether the foe was behind it
 *   for most of it, and what its Mind was running as it began;
 * - **its feet's landings**: how many times a foot of its stance met the ground while it was up
 *   (`StanceEnd.touching` turned on: the ground pushed on its sole), and each of them where the
 *   sole's middle was going along the ground faster than `SLIDING` over the reading before, or
 *   which was the foot of the stance's own step and met the ground farther than `ASTRAY` from
 *   its aim: when, which foot, that speed, where the stance was in its step (`StancePhase`), how
 *   far from its aim it landed (null where it was no step of the stance's own), and what its
 *   Mind was running. A **stub** is a foot meeting the ground before it is set down: by the
 *   plan's first definition one faster than `STUB` (a planted foot does not move along the
 *   ground); by its second, a step of the stance's meeting the ground away from its aim. A fresh
 *   looker on ten landings from 0.8 to 5.2 m/s called none a stub (2026-12-08), so speed alone
 *   does not tell one.
 *
 * A touch under way for longer than `BEFORE` (a body leaning on the other) is no new touch, so a
 * fall under one reads as untouched; how far apart the two were says which those are.
 *
 * A body on the ground reads as up for a moment now and then (its rule for being down is its
 * posture's, and a body rolling or on its hands and knees crosses it): two of the first four
 * falls with nothing touching a fresh looker was shown were a body that had never got up. So a
 * body down again within `UP` seconds of being down has not risen: its spell goes on, and it is
 * no new fall.
 */
import { SIDES } from "../src/game/arena/duel.ts";
import { lifeTaken } from "../src/combat/blows.ts";

/** How long before a fall a touch counts as what came before it, s. */
export const BEFORE = 1;
/** How long before a fall its Mind's changes of pick are counted with it, s. */
export const LATELY = 2;
/** How long a body is up before it has risen, s: down again sooner, it lies on in the spell it was in. */
export const UP = 1.5;
/** Travel is read over this long, s; a body going faster than `MOVING`, m/s, is travelling; within `CONE`, rad, of its facing it goes forward, within it of straight back, backward. */
export const OVER = 0.5, MOVING = 0.25, CONE = Math.PI / 3;
/** The share of a foe's full life a strike took past which it drove: more than a touch or a graze takes. */
export const DROVE = 0.05;
/** The shortest stretch of going backward kept as one, s. */
export const STRETCH = 0.75;
/**
 * A landing faster than `SLIDING` along the ground, m/s, or one of the stance's own step farther than
 * `ASTRAY` from its aim, m, is kept one by one. One faster than `STUB` is counted a stub by speed,
 * one farther than `ASTRAY` from its aim a step gone astray: which of the two is a stub is the
 * looker's to say on strips of them.
 */
export const SLIDING = 0.5, STUB = 1, ASTRAY = 0.1;
/** How soon after a stub a fall counts as one that followed it, s. */
export const AFTER = 1;

const round = (x) => Math.round(x * 100) / 100, fine = (x) => Math.round(x * 1000) / 1000;

/**
 * Watch `duel`: `take()` after each step of its world, `read()` once it is over, each side's
 * lapses in `SIDES`' order, `{ falls: [[time, touched, doing, apart, picks lately]], lay: [[from,
 * to, hit]], wounds: [blows standing, life they took, blows lying, life they took], strikes: [begun at a
 * foe standing, begun at a foe lying, life they took standing, life they took lying], ends:
 * [[began, action, limb, how, committed, life, foe lying]], beside: { what it did: seconds its foe lay }, picks:
 * [changes, seconds up], went: [forward, sideways, backward, backward with the
 * foe behind], backs: [[from, to, foe behind, doing]], landed: [landings, [[time, foot, speed,
 * phase, from its aim, doing]]] }`.
 */
export function watchLapses(duel) {
  const sides = SIDES.map((side) => ({ me: duel.duelists[side], down: false, doing: null, falls: [], lay: [], wounds: [0, 0, 0, 0], strikes: [0, 0, 0, 0], striking: false, ends: [], beside: {}, sequence: -1, hurts: [], changed: [], picks: [0, 0], trail: [], went: [0, 0, 0, 0], back: null, backs: [], feet: {}, landings: 0, landed: [] }));
  let read = 0, last = duel.clock;
  /** The stretch `one` was going backward in ends at `now`: kept where it was long enough. */
  const ended = (one, now) => {
    const { from, behind, doing } = one.back;
    if (now - from >= STRETCH) one.backs.push([round(from), round(now), behind * 2 > now - from, doing]);
    one.back = null;
  };
  /** Each foot of `one`'s stance that met the ground since its last reading: counted, and kept where it came fast (`SLIDING`) or away from its step's aim (`ASTRAY`). */
  const landings = (one) => {
    const view = one.me.body.view, { ends, phase, own } = view.stance;
    for (const [name, end] of Object.entries(ends ?? {})) {
      const foot = one.feet[name] ??= { touching: end.touching, trail: [] }, { trail } = foot;
      if (trail.at(-1)?.[0] === view.time) continue;
      if (end.touching && !foot.touching && trail.length === 2) {
        const [[t0, x0, z0], [t1, x1, z1]] = trail, speed = Math.hypot(x1 - x0, z1 - z0) / (t1 - t0);
        const astray = own?.foot === name ? Math.hypot(end.middle.x - own.to[0], end.middle.z - own.to[1]) : null;
        one.landings++;
        if (speed > SLIDING || astray > ASTRAY) one.landed.push([round(duel.clock), name, round(speed), phase, astray === null ? null : round(astray), one.doing]);
      }
      foot.touching = end.touching;
      trail.push([view.time, end.middle.x, end.middle.z]);
      if (trail.length > 2) trail.shift();
    }
  };
  return {
    take() {
      const now = duel.clock, blows = duel.blows, dt = now - last;
      last = now;
      // A blow that wounds a body lying is the first at it, where it has had none this spell.
      for (; read < blows.length; read++) for (const [k, one] of sides.entries()) {
        const spell = one.down ? one.lay.at(-1) : null;
        if (spell && spell[2] === null && blows[read].sides.some((s) => s.fighter === one.me.id && s.damage > 0)) spell[2] = round(blows[read].time - spell[0]);
        for (const s of blows[read].sides) if (s.fighter === one.me.id && lifeTaken(s) > 0) { const at = one.down ? 2 : 0, life = lifeTaken(s) / one.me.pool.total, foe = sides[1 - k]; one.wounds[at]++; one.wounds[at + 1] += life; one.hurts.push([blows[read].time, life]); if (foe.striking) foe.strikes[one.down ? 3 : 2] += life; }
      }
      const [a, b] = sides.map((one) => one.me.body.view.stance.centre), apart = Math.hypot(a.x - b.x, a.z - b.z);
      for (const [k, one] of sides.entries()) {
        const down = one.me.body.view.down;
        const spell = one.lay.at(-1);
        if (down && !one.down && spell && now - spell[1] < UP) spell[1] = null;
        else if (down && !one.down) {
          const touched = blows.some((blow) => blow.time >= now - BEFORE && blow.sides.some((s) => s.fighter === one.me.id));
          one.falls.push([round(now), touched, one.doing, round(apart), one.changed.filter((at) => at >= now - LATELY).length]);
          one.lay.push([round(now), null, null]);
        } else if (!down && one.down) one.lay.at(-1)[1] = round(now);
        if (!down) {
          const engagement = one.me.minded?.report?.engagement, doing = engagement?.phase ?? null, striking = engagement?.kind === "strike";
          if (striking && (!one.striking || doing !== one.doing)) one.strikes[sides[1 - k].down ? 1 : 0]++;
          one.striking = striking;
          if (one.down) one.changed.length = 0;
          else { one.picks[1] += dt; if (doing !== one.doing) { one.picks[0]++; one.changed.push(now); while (one.changed[0] < now - LATELY) one.changed.shift(); } }
          one.doing = doing;
        }
        else one.striking = false;
        if (down) one.feet = {};
        else landings(one);
        one.down = down;
        if (sides[1 - k].me.body.view.down) { const did = down ? "down" : one.me.minded?.report?.engagement?.kind ?? "none"; one.beside[did] = (one.beside[did] ?? 0) + dt; }
      }
      // Each strike a side ended since the last step: what its skills' record says of it, and what its foe lost while it ran.
      for (const [k, one] of sides.entries()) for (const ended of one.me.minded?.report?.ended ?? []) {
        if (ended.sequence <= one.sequence) continue;
        one.sequence = ended.sequence;
        if (ended.target.kind !== "body") continue;
        const foe = sides[1 - k], life = foe.hurts.reduce((sum, [at, lost]) => at >= ended.began && at <= ended.ended ? sum + lost : sum, 0);
        const lying = foe.lay.some(([from, to]) => ended.began >= from && (to === null || ended.began < to));
        one.ends.push([round(ended.began), ended.action, ended.effector, ended.ending.kind + (ended.ending.reason ? `: ${ended.ending.reason}` : ""), ended.committed, fine(life), lying]);
      }
      // Which way each went: its centre's travel over the last `OVER` seconds against the way its pelvis faces.
      sides.forEach((one, k) => {
        const c = k === 0 ? a : b, foe = k === 0 ? b : a, { trail } = one;
        if (one.down) { trail.length = 0; if (one.back) ended(one, now); return; }
        trail.push([now, c.x, c.z]);
        while (trail[0][0] < now - OVER) trail.shift();
        const [then, x, z] = trail[0], span = now - then, dx = c.x - x, dz = c.z - z, far = Math.hypot(dx, dz);
        const q = one.me.body.view.root.rotation, yaw = Math.atan2(2 * (q.x * q.z + q.w * q.y), 1 - 2 * (q.x * q.x + q.y * q.y)), face = [Math.sin(yaw), Math.cos(yaw)];
        const along = span < OVER / 2 || far < MOVING * span ? null : (dx * face[0] + dz * face[1]) / far;
        const backward = along !== null && along < -Math.cos(CONE), behind = (foe.x - c.x) * face[0] + (foe.z - c.z) * face[1] < 0;
        if (along !== null) one.went[along > Math.cos(CONE) ? 0 : backward ? 2 : 1] += dt;
        if (backward && behind) one.went[3] += dt;
        if (backward) { one.back ??= { from: now - dt, behind: 0, doing: one.doing }; if (behind) one.back.behind += dt; }
        else if (one.back) ended(one, now);
      });
    },
    read() {
      for (const one of sides) if (one.back) ended(one, duel.clock);
      return sides.map(({ falls, lay, wounds, strikes, ends, beside, picks, went, backs, landings, landed }) => ({ falls, lay: lay.map(([from, to, hit]) => [from, to ?? round(duel.clock), hit]), wounds: wounds.map(fine), strikes: strikes.map(fine), ends, beside: Object.fromEntries(Object.entries(beside).map(([did, seconds]) => [did, round(seconds)])), picks: picks.map(round), went: went.map(round), backs, landed: [landings, landed] }));
    },
  };
}

/** `values`' mean and its standard error (null for fewer than two), to three places. */
function meanOf(values) {
  const n = values.length, mean = n ? values.reduce((a, x) => a + x, 0) / n : 0, r = (x) => Math.round(x * 1000) / 1000;
  return { mean: r(mean), se: n > 1 ? r(Math.sqrt(values.reduce((a, x) => a + (x - mean) ** 2, 0) / (n - 1) / n)) : null };
}

/**
 * **The landings of a side's bouts** (`own`, each its lapses), each a bout with its error over
 * those that kept them: `landings`, its feet's; `stubs`, those faster than `STUB`, and
 * `stubsAMinute`, over the minutes it was up; `afterStubs`, how many of its falls came within
 * `AFTER` of one, of how many falls; `astray`, the same three of its stance's own steps that
 * met the ground farther than `ASTRAY` from their aim (`stubs`, `aMinute`, `before`); `fast`, how
 * many landings came at each speed over `SLIDING`, by a quarter of a metre a second, and
 * `fromAim`, how many of those kept at each distance from their aim, by 5 cm (each bin its
 * least): what a stub's line is set from.
 */
function landingsOf(own) {
  /** How many of `kept` fall in each bin of `width` of what `value` reads, each bin by its least. */
  const binned = (value, width) => {
    const by = {};
    for (const { landed: [, kept] } of own) for (const one of kept) { const x = value(one); if (x !== null && x > 0) { const at = (Math.floor(x / width) * width).toFixed(2); by[at] = (by[at] ?? 0) + 1; } }
    return Object.fromEntries(Object.entries(by).sort(([a], [b]) => a - b));
  };
  /** The landings `is` takes for a stub: each bout's, how many a bout and a minute up, and of the falls how many came within `AFTER` of one. */
  const counted = (is) => {
    const stubbed = own.map(({ landed: [, kept] }) => kept.filter(is));
    const after = own.flatMap(({ falls }, k) => falls.map(([at]) => stubbed[k].some(([time]) => time <= at && at - time <= AFTER)));
    return { stubs: meanOf(stubbed.map((one) => one.length)), aMinute: meanOf(own.flatMap(({ picks }, k) => picks?.[1] > 0 ? [stubbed[k].length / picks[1] * 60] : [])),
      before: [after.filter(Boolean).length, after.length] };
  };
  const fast = counted(([, , speed]) => speed > STUB), astray = counted(([, , , , from]) => from > ASTRAY);
  return {
    landings: meanOf(own.map(({ landed: [all] }) => all)), stubs: fast.stubs, stubsAMinute: fast.aMinute, afterStubs: fast.before, astray,
    fast: binned(([, , speed]) => speed > SLIDING ? speed : null, 0.25), fromAim: binned(([, , , , from]) => from, 0.05),
  };
}

/**
 * **The lapses of `bouts` read together** (each a `Bout` that keeps them, `[the fighter's, its
 * opponent's]`): for each of the two (`mine`, `theirs`), a bout, each with its error over the
 * bouts,
 * - `falls`, and `untouched`, those with nothing touching; `doing`, what its Mind was running
 *   before each untouched fall, by how many; `picksBefore`, the mean changes of its Mind's pick
 *   in the `LATELY` seconds before an untouched fall, and `picks`, its changes a second over
 *   all the seconds it was up (so `LATELY` times it is what any `LATELY` seconds hold);
 * - `dealt`: the blows that wounded its foe and the share of the foe's full life they took, a
 *   bout, while the foe stood (`standing`, `standingLife`) and while it lay (`lying`,
 *   `lyingLife`), over the bouts that kept them; `strikes`, the strikes it began at its foe
 *   standing and lying (`standing`, `lying`) and the share of the foe's life the blows took
 *   that landed while one ran (`standingLife`, `lyingLife`); `ends`, how its strikes ended, those
 *   begun at its foe `standing` and `lying` apart, by action: how many ended (`ended`), how many
 *   committed, how many took any life (`wounded`) and over a twentieth of one (`drove`), the life
 *   they took in all, and how many ended each way (`how`); `beside`, the seconds a bout its foe
 *   lay, by what it did then (down itself, or its Mind's kind of course), over the bouts that
 *   kept them;
 * - `foeLay`: the spells its foe lay (`spells`), how many of them it wounded the foe lying in
 *   (`hit`), the seconds a bout the foe lay (`seconds`), the seconds a bout the foe lay before
 *   the first blow at it, a spell never hit counted whole (`unhit`), and, over the spells hit,
 *   the median seconds to that blow (`first`);
 * - `went`: the seconds it travelled `forward`, `sideways` and `backward`, and backward with
 *   its foe behind it (`backToFoe`); `backs`, its stretches of going backward, and how many of
 *   all of them had the foe behind (`backsToFoe`);
 * - its feet's landings and stubs (`landingsOf`), over the bouts that kept them.
 */
export function lapsesRead(bouts) {
  const kept = bouts.filter((bout) => bout.lapses), median = (v) => v.length ? [...v].sort((a, b) => a - b)[Math.floor(v.length / 2)] : null;
  const of = (k) => {
    const own = kept.map((bout) => bout.lapses[k]), foe = kept.map((bout) => bout.lapses[1 - k]), doing = {};
    for (const { falls } of own) for (const [, touched, did] of falls) if (!touched) doing[did ?? "none"] = (doing[did ?? "none"] ?? 0) + 1;
    const spells = foe.flatMap(({ lay }) => lay);
    return {
      falls: meanOf(own.map(({ falls }) => falls.length)), untouched: meanOf(own.map(({ falls }) => falls.filter(([, touched]) => !touched).length)), doing,
      picksBefore: meanOf(own.flatMap(({ falls }) => falls.filter(([, touched, , , picks]) => !touched && picks !== undefined).map(([, , , , picks]) => picks))),
      picks: meanOf(own.filter(({ picks }) => picks && picks[1] > 0).map(({ picks }) => picks[0] / picks[1])),
      dealt: Object.fromEntries(["standing", "standingLife", "lying", "lyingLife"].map((name, at) => [name, meanOf(foe.filter(({ wounds }) => wounds).map(({ wounds }) => wounds[at]))])),
      strikes: Object.fromEntries(["standing", "lying", "standingLife", "lyingLife"].map((name, at) => [name, meanOf(own.filter(({ strikes }) => strikes).map(({ strikes }) => strikes[at]))])),
      ends: Object.fromEntries([["standing", false], ["lying", true]].map(([name, lying]) => {
        const by = {};
        for (const { ends } of own) for (const [, action, , how, committed, life, was] of ends ?? []) if (was === lying) {
          const one = by[action] ??= { ended: 0, committed: 0, wounded: 0, drove: 0, life: 0, how: {} };
          one.ended++; if (committed) one.committed++; if (life > 0) one.wounded++; if (life > DROVE) one.drove++; one.life = fine(one.life + life); one.how[how] = (one.how[how] ?? 0) + 1;
        }
        return [name, by];
      })),
      beside: Object.fromEntries([...new Set(own.flatMap(({ beside }) => Object.keys(beside ?? {})))].sort().map((did) => [did, meanOf(own.filter(({ beside }) => beside).map(({ beside }) => beside[did] ?? 0))])),
      foeLay: { spells: spells.length, hit: spells.filter(([, , hit]) => hit !== null).length,
        seconds: meanOf(foe.map(({ lay }) => lay.reduce((sum, [from, to]) => sum + to - from, 0))),
        unhit: meanOf(foe.map(({ lay }) => lay.reduce((sum, [from, to, hit]) => sum + (hit ?? to - from), 0))),
        first: median(spells.filter(([, , hit]) => hit !== null).map(([, , hit]) => hit)) },
      went: Object.fromEntries(["forward", "sideways", "backward", "backToFoe"].map((name, at) => [name, meanOf(own.map(({ went }) => went[at]))])),
      backs: meanOf(own.map(({ backs }) => backs.length)), backsToFoe: own.reduce((sum, { backs }) => sum + backs.filter(([, , behind]) => behind).length, 0),
      ...landingsOf(own.filter(({ landed }) => landed)),
    };
  };
  return { bouts: kept.length, seconds: meanOf(kept.map((bout) => bout.time)), mine: of(0), theirs: of(1) };
}
