// A bout forked (Node, core world, Rapier, 120 Hz): by a load, a bout of the recipe put where a
// save left the bout (`Duel.load`), or by replay, the bout played again to that step, since the same
// recipe and tape reach the same step to the bit. Either way it goes on under a branch.
import { Vector3 } from "../src/core/math/vector.ts";
import { SIDES } from "../src/game/arena/duel.ts";
import { centreOfToRef, massCentreToRef, partsOn } from "../src/core/bodies/read-motion.ts";
import { mulberry32 } from "../src/core/math/rng.ts";
import { traceOf } from "../src/evaluation/trace.ts";
import { buildBout } from "../src/app/node/evaluation.ts";
import { BOUT_ENGINE } from "./bout.mjs";
import { rootSegment } from "../src/core/bodies/read-body.ts";
import { lifeTaken } from "../src/combat/blows.ts";
import { rootReading, sideOf } from "./minds/root-reading.mjs";
import { passOf, SPAN } from "./skills/fight-runs.mjs";

const other = (side) => side === "left" ? "right" : "left";

/** A controller with no balance view still has a physical centre of mass. */
function centreOf(duelist) {
  if (duelist.body.commanded) return duelist.body.commanded.view.balance.centre;
  const { segments, mass } = partsOn(duelist.built)(), centre = new Vector3();
  massCentreToRef(segments, mass, centre, new Vector3());
  return centre;
}

/** The digest of every segment's pose in `builts` as they stand: one instant, not a trace. */
export function poseDigest(builts) {
  const trace = traceOf(builts);
  trace.take();
  return trace.digest();
}

/**
 * A bout for each recipe and engine this thread has been asked to fork by a load, built once and
 * loaded into for every such fork of it; the last few kept (`KEPT`), the one least lately asked for
 * let go past them, since a thread may fork the states of many bouts.
 */
const bouts = new Map(), KEPT = 4;
function boutOf(recipe, engine, switchCost) {
  const key = `${engine} ${JSON.stringify(recipe)} ${JSON.stringify(switchCost)}`, kept = bouts.get(key) ?? builtWith(switchCost, () => buildBout(recipe, { engine }));
  bouts.delete(key);
  bouts.set(key, kept);
  if (bouts.size > KEPT) {
    const [oldest, built] = bouts.entries().next().value;
    bouts.delete(oldest);
    void built.then((bout) => bout.dispose());
  }
  return kept;
}

/** `build`'s bout, its Minds reading `switchCost` in place of the asset where given (`minds/switch-cost-hook.mjs`). */
async function builtWith(switchCost, build) {
  if (switchCost && !globalThis.__switchCostsHook) throw new Error("a fork with switch costs of its own needs research/minds/switch-cost-hook.mjs registered before the Mind's code loads");
  globalThis.__switchCosts = switchCost ?? undefined;
  try { return await build(); } finally { globalThis.__switchCosts = undefined; }
}

/** **What a measured run is** (`rollout`'s `measure`), as a number: a row of an older one is not read as one of this, nor forked on as one. */
export const MEASURE = 3;

/** The segment a body's head is, by name, as a strike's reading finds it (`src/evaluation/strike/read.ts`). */
const HEAD = "head";

/** The hooks' globals a fork sets: an outer watcher's are set aside while it plays. */
const HOOKED = ["__optionDecision", "__optionSet", "__optionEnded", "__searchLines"];

/**
 * Where the situation `now` has the body, as a measured run keeps its ends: its place and
 * heading, its bearing around the foe, its posture, its velocity over the ground, how far off the
 * foe is, head to head and centre to centre, what the foe is doing, and where the foe's centre is
 * and how it moves over the ground (`foe`, none with no focus).
 */
const placeOf = (now) => ({ x: now.where.x, z: now.where.z, face: now.where.face, around: now.around, posture: now.posture,
  vx: now.velocity.x, vz: now.velocity.z, range: now.range, apart: now.apart, phase: now.phase,
  ...(now.focus ? { foe: { x: now.focus.centre.x, z: now.focus.centre.z, vx: now.focus.velocity.x, vz: now.focus.velocity.z } } : {}) });

/** An Option's model (`Terms`) as a row keeps it: its seconds, the life it deals and takes (and its own model's, `own`, where `optionLifeCorrection` corrected them), and each way it ends with its chance, its leaves flat. Null for none. */
const termsOf = (terms) => terms && {
  duration: terms.duration, dealt: terms.dealt, taken: terms.taken, ...(terms.own ? { own: { dealt: terms.own.dealt, taken: terms.own.taken } } : {}),
  outcomes: terms.outcomes.map(({ chance, leaves: { where, around, posture, velocity, grace, phase } }) => ({
    chance, ...(where ? { x: where.x, z: where.z, face: where.face } : {}), ...(around === undefined ? {} : { around }),
    ...(posture === undefined ? {} : { posture }), ...(velocity ? { vx: velocity.x, vz: velocity.z } : {}),
    ...(grace === undefined ? {} : { grace }), ...(phase === undefined ? {} : { phase }),
  })),
};

/**
 * `recipe`'s bout under `tape` up to its step `from`, then `steps` more under `branch` (orders
 * entries at `from` or later; the tape's from there on are dropped), or to its verdict. `nudges`
 * are given at the fork: each an impulse, N s, world, at the centre of a side's root.
 *
 * With `save` (the bout's `Duel.save` at its step `from`) the fork is a load: a bout of the recipe
 * that this thread keeps is put there, at the cost of the steps played out and no more, and `tape`
 * is not read. Without, it is the bout played again from its start, in a world of its own. With
 * `fresh` as well, the load is into a bout built for the fork alone: a save whose Mind this
 * recipe builds otherwise loads only into a bout that has not stepped (`Duel.load`), as under a
 * skill added. With `cold` (a side) as well, that side's Mind starts fresh from the save even where
 * this recipe builds it as the save's was, as one holding a skill added does.
 *
 * With `option` (`{ side, key }`) the branch is also an Option: at the first decision `side`'s
 * Mind makes afresh from the fork on, it takes the Option `key` names ("3:0": its place in the
 * Mind's Options and its target, as the warm start keys them), then decides as it always does;
 * with `hold` (`{ side, key, hold: true }`) the Mind takes it again at each decision it runs on to
 * while it yields, so it runs to its exit as a search's line runs it (over, out of its entry, no
 * longer on offer, or at its exit, where the Mind keeps it or lets it go as it always does). An
 * open Option is not held. With `instead` (`{ side, key, hold: true, instead: true }`), `key` names
 * a choice running on to that decision, and the Mind takes in its place the best other on offer
 * that claims what it claims (it at another target among them), held as above; `chose` then also says how long the running one had
 * run at its target (`since`, s) and its Option's kind, and, where there was such another, its
 * key and the two as the selection valued them (`worths`, the running one's at its target first);
 * none is taken where the running one did not yield or was not on offer at its target. With
 * `name` in place of `key` (`{ side, name }`), the Option is the one of that name on offer at that
 * decision, whatever its place, as where the Mind's skills are not those a key was read under
 * (a skill added); `chose` then says its key, and none is taken where none of that name is on
 * offer. With `offers` (`{ side, offers: true }`) none is taken: the fork stops at that decision,
 * and `chose` says what was on offer there (`offered`, each choice whose claims are free as
 * [its place, its target, its name, its Option's kind], the best first; `worths`, each one's value as the selection
 * compared them; `set`, each choice that then runs, as [its key, its Option's kind], the first chosen first;
 * `terms`, each one's first step as that decision's search priced it: whether it is
 * open, its seconds, the life it deals and takes, and its own model's where `optionLifeCorrection` corrected them
 * (`own`), null where that search did not run or did not price it). That needs the option fork's hook
 * (`option-fork-hook.mjs`) registered before the Mind's code loads.
 *
 * With `measure` (`{ side, key, measure: { until } }`) the Option is held, an open one for `until` s,
 * and at its exit left to the Mind (a strike kept there strikes again), and the fork is played until the Option's run ends and no
 * further, or with `on` in it to the fork's end, its Mind deciding as it always does from there. That needs the move
 * prior's hook (`minds/move-prior-hook.mjs`) registered too. The row then also holds:
 * - `predicted`: what the Option's model said at the decision it was taken at, as that decision's
 *   search asked it (`modelAt`; an open one asked over `until` s): its kind, whether it is open,
 *   its seconds, the life it deals and takes, and each way it ends with its chance (`Terms`);
 *   as the search's first step priced it (`searched`, an open one held to the horizon), with its
 *   own model's dealt and taken where `optionLifeCorrection` corrected them (`own`); and the decision's state as
 *   the record keeps a root's (`reading`, `rootReading`); null where that decision's search did
 *   not run;
 * - `run`: what it did, measured, with nothing estimated: the seconds from that decision to the
 *   one its run ended at; how it ended (`ended`: "over" over or out of its
 *   entry or off offer, "held" an open one held its `until`, "dropped" its claims or its offer
 *   refused it while it yielded, "let go" the Mind let it go at its exit, "cap" still running at the fork's end, "verdict" the bout over);
 *   the life it dealt and took meanwhile; and where the body stood at its start and at its end
 *   (`from`, `to`, as the Mind's reading of the situation there has them, `placeOf`; `to` null
 *   where it was cut); the seconds to its exit, where it came to one (`exit`, a strike's release),
 *   else null; and, where the selection ended it over or out of its entry, what the Option said of
 *   itself as it did, aimed as it ran: its status and its entry (`why`: "ready", or the reason it
 *   does not admit, as "at its site" or "no site to walk to"); null where it ended otherwise;
 *   and what was on offer at the last decision made afresh while it ran (`offered`, each
 *   choice's key, place and target, as `option-fork-hook.mjs` gives it; null with none), so a
 *   walk whose site went away can be told arrived, its site's strike on offer, from cut.
 * The life is the bars' (`Pool.bar`), what blows took: the end rules' drain is not counted.
 * A run ends at a decision, so its seconds are the Mind's: it sees an Option over at its next
 * look (`OptionMindConfig.rate`), and an open one's `until` at its next decision.
 *
 * With `switchCost` (`SwitchCostFit`), each Mind that prices letting a running Option go as
 * measured (`switchCost` measured) reads them in place of the asset; that needs the switch costs'
 * hook (`minds/switch-cost-hook.mjs`) registered before the Mind's code loads. With `tally` (a
 * side), the row also holds each choice that side's Mind began from the fork on (`begun`: when, s,
 * its Option's kind, its name and its target, as `option-fork-hook.mjs` gives its set; one begun
 * afresh where it ran before and was over counts). With `blows`, the row also holds each wound a
 * blow dealt from the fork on (`blows`: when, s from the fork; the side wounded; the place struck,
 * its region where the segment states one, else its segment; the place it was struck with, the
 * other side's; and the life it took, a share of the side's whole, as its bar counts it). With
 * both, the row also holds each begun choice's nearest pass to the foe's head (`passes`, one for
 * each of `begun`, in its order): a blow says where a limb struck, and a run that struck nothing
 * leaves none, so nothing says whether it fell short or went wide. The limb is the segment of the
 * side's body the first word of the choice's name to name one names ("straight-punch/head
 * hand.right": `hand.right`; null for a choice whose name holds
 * none, a guard's, or a walk's to "hand.right's window"); its place is that segment's centre and
 * the head's the centre of the foe's `head` segment, each as its body has it. Over the span
 * (`SPAN`) from the step the choice was begun at, or to the fork's end, the instant the two were
 * nearest is kept as `passOf` says it (`research/skills/fight-runs.mjs`): when, how far, and
 * where the limb stood off the head on the striker's line at that instant. Against the head
 * whatever the choice aims at, a kick at a shin too: of such a one it says only how far from the
 * head its limb stayed. No `passes` where the foe's body has no `head`.
 *
 * The row: the step reached; the poses' digest at the fork (`at`: two forks of one bout at one
 * step agree in it, or one of them is not that bout), the digest of the trace from the fork on,
 * and the poses' digest at the end; the verdict, each side's bar, who is out, and where each
 * side's centre of mass is. With `option`, also what became of it (`chose`): when that decision
 * was, s, the key of the Option the Mind would have taken there itself (null for none), and
 * whether the named one was taken (only where its claims are free and the Mind prices it there);
 * `chose` is null where the side made no decision afresh in the fork. Nothing in the row says how
 * the fork was reached.
 */
export async function rollout({ recipe, tape = [], from, branch = [], steps, nudges = [], save = null, fresh = false, cold = null, option = null, switchCost = null, tally = null, blows = false, impacts = false, engine = BOUT_ENGINE }) {
  if (branch.some((entry) => entry.step < from)) throw new Error("a branch cannot order the past");
  if (option && !globalThis.__optionForkHook) throw new Error("a fork that takes an Option needs research/option-fork-hook.mjs registered before the Mind's code loads");
  const kept = save && !fresh, { world, duel, dispose } = await (kept ? boutOf(recipe, engine, switchCost) : builtWith(switchCost, () => buildBout(recipe, { engine })));
  // A fork reports its decisions to no one outside it: an outer watcher is set aside until it is over.
  const before = HOOKED.map((name) => globalThis[name]);
  for (const name of HOOKED) globalThis[name] = undefined;
  let chose = null;
  try {
    const builts = SIDES.map((side) => duel.duelists[side].built);
    if (save) {
      duel.load(save, cold === null ? [] : [cold]);
      if (duel.steps !== from && !duel.verdict) throw new Error(`a save at step ${duel.steps} is no fork at step ${from}`);
      // In place of whatever the save had queued, as a replay drops the tape from the fork on.
      duel.play(branch);
    } else {
      duel.play([...tape.filter((entry) => entry.step < from), ...branch]);
      while (!duel.verdict && duel.steps < from) world.step();
    }
    const at = poseDigest(builts);
    for (const { side, impulse } of nudges) {
      const root = rootSegment(duel.duelists[side].body.built);
      root.body.applyImpulse(new Vector3(...impulse), centreOfToRef(root, new Vector3()));
    }
    // Armed only from the fork on: a replay's decisions before it are the trunk's.
    let [index, target] = option?.key ? option.key.split(":").map(Number) : [];
    const measure = option?.measure ?? null, hold = option?.hold === true || measure !== null, foe = option && other(option.side);
    let choseAt = null, offered = null, open = false, lives = null, start = null, predicted = null, run = null, status = null, first = true, ended = false, exit = null, why = null;
    const bar = (side) => duel.duelists[side].pool.bar();
    // The searches of the side's latest decision, in order: the first at the situation it decides at, any after at another.
    const searches = [];
    /** The run ended at the situation `now` (null where it was cut), as `how` says. */
    const finish = (how, now) => {
      ended = true;
      run = { seconds: duel.clock - choseAt, ended: how, dealt: lives[1] - bar(foe), taken: lives[0] - bar(option.side), from: start, to: now && placeOf(now), exit, why, offered };
    };
    if (measure || option?.offers) {
      if (measure && !globalThis.__moveLinesHook) throw new Error("a fork that measures needs research/minds/move-prior-hook.mjs registered before the Mind's code loads");
      globalThis.__searchLines = (root, space) => {
        if (!root.focus || sideOf(root) !== option.side) return;
        if (searches[0]?.root.time !== root.time) searches.length = 0;
        searches.push({ root, space });
      };
    }
    if (option) {
      globalThis.__optionDecision = (decision) => {
        if (decision.side !== option.side) return;
        if (chose) {
          if (!chose.taken || ended) return;
          const mine = decision.running.find(([i, k]) => i === index && k === target);
          offered = decision.offered.map(([i, k]) => `${i}:${k}`);
          status = mine?.[2] ?? "over";
          if (measure && open && duel.clock - choseAt >= measure.until - 1e-9) return finish("held", decision.now);
          if (measure && status === "exit") exit ??= duel.clock - choseAt;
          // Held: at each later decision it ran on to at its target, yielding, it is taken again: a committed one runs on anyway, and one at its exit is the Mind's to keep or let go.
          if (hold && mine && status === "yields" && (!mine[3] || measure)) decision.force(index, target);
          return;
        }
        choseAt = duel.clock;
        const picked = decision.pick && `${decision.pick[0]}:${decision.pick[1]}`;
        if (option.offers) {
          const own = searches[0]?.root.time === decision.time ? searches[0] : null;
          const terms = decision.offered.map(([i, k]) => {
            const choice = decision.choice(i), pair = own && choice ? own.space.pairAt(choice, k) : null, priced = pair && own.space.modelAt(pair, own.root) ? own.space.termsOf(pair, own.root, 0) : null;
            return priced && { open: choice.open === true, duration: priced.duration, dealt: priced.dealt, taken: priced.taken, ...(priced.own ? { own: { dealt: priced.own.dealt, taken: priced.own.taken } } : {}) };
          });
          chose = { time: decision.time, own: picked, taken: false, offered: decision.offered, worths: decision.worths, terms };
          return;
        }
        if (option.name !== undefined) {
          const named = decision.offered.find((one) => one[2] === option.name);
          if (!named) { chose = { time: decision.time, own: picked, key: null, taken: false }; return; }
          [index, target] = named;
        }
        if (option.instead) {
          // In place of the running choice named, the best other on offer that claims what it claims, both as the selection valued them;
          // `samePlace`, one at a target of the same name (another way to the same place).
          const key = ([i, k]) => `${i}:${k}`, running = decision.running.find(([i, k]) => i === index && k === target);
          const kept = running?.[2] === "yields" ? decision.valueAt(index, target) : null;
          const place = decision.choice(index)?.targets?.[target];
          const there = ([i, k]) => !option.samePlace || (place !== undefined && decision.choice(i)?.targets?.[k] === place);
          const rival = kept === null ? -1 : decision.offered.findIndex((one) => key(one) !== option.key && decision.overlaps(one[0], index) && there(one));
          chose = { time: decision.time, own: picked, taken: false, ...running ? { since: decision.time - running[4], kind: running[5] } : {} };
          if (rival < 0) return;
          const worths = [kept, decision.worths[rival]];
          [index, target] = decision.offered[rival];
          Object.assign(chose, { key: key(decision.offered[rival]), worths, taken: decision.force(index, target) });
          return;
        }
        chose = { time: decision.time, own: picked, ...option.name === undefined ? {} : { key: `${index}:${target}` }, taken: decision.force(index, target) };
        if (!measure || !chose.taken) return;
        const choice = decision.choice(index);
        open = choice.open === true;
        lives = [bar(option.side), bar(foe)];
        start = placeOf(decision.now);
        // As this decision's search asked the model, of the same situation: an open one over the time it is held.
        // One focus, as a duel has: with others to price (`others`, select-set), they are searched before the decision's own, and this would read another's.
        const own = searches[0]?.root.time === decision.time ? searches[0] : null;
        if (own) {
          const pair = own.space.pairAt(choice, target);
          predicted = { kind: choice.kind, open, ...termsOf(open ? choice.model(own.root, target, { until: measure.until }) : own.space.modelAt(pair, own.root)),
            searched: termsOf(own.space.termsOf(pair, own.root, 0)), reading: rootReading(own.root, own.space, duel.duelists[option.side].body.built.spec) };
        }
      };
      // What the Option said of itself as the selection ended it, over or out of its entry.
      if (measure) globalThis.__optionEnded = (end) => {
        if (end.side !== option.side || end.index !== index || end.target !== target || !chose?.taken || ended) return;
        why = { status: end.status, entry: end.entry.kind === "ready" ? "ready" : end.entry.reason ?? end.entry.kind };
      };
      // The set of the forced decision itself is passed over: from the next decision on, the Option must run on, at its target.
      globalThis.__optionSet = ({ side, now, running }) => {
        if (side !== option.side) return;
        if (option.offers && chose) chose.set ??= running.map(([i, k, , , kind]) => [`${i}:${k}`, kind]);
        if (!chose?.taken || ended) return;
        if (first) { first = false; return; }
        if (running.some(([i, k, , on]) => i === index && k === target && on)) return;
        if (measure) finish(status === "over" ? "over" : status === "exit" ? "let go" : "dropped", now);
        else ended = true;
      };
    }
    const begun = [], passes = [], watched = [];
    // The foe's head, where each begun choice's limb is watched to its nearest pass of it.
    const head = tally && blows ? duel.duelists[other(tally)].body.built.segments.get(HEAD) ?? null : null;
    if (tally) {
      if (option) throw new Error("a fork tallies the choices begun only where it names no Option");
      const mine = duel.duelists[tally].body.built;
      globalThis.__optionSet = ({ side, time, running }) => {
        if (side === tally) for (const [i, k, name, on, kind] of running) if (!on) {
          const limb = head && mine.segments.get(name.split(" ").find((word) => mine.segments.has(word)));
          if (limb) watched.push({ at: begun.length, since: world.time, limb, near: Infinity });
          begun.push([time, kind, name, k]);
          passes.push(null);
        }
      };
    }
    const root = head && rootSegment(duel.duelists[tally].body.built), limbAt = new Vector3(), headAt = new Vector3(), rootAt = new Vector3();
    /** Each watched limb against the head as they stand: its pass kept where it is the nearest of its run so far, and a run past its span watched no more. */
    const watch = () => {
      centreOfToRef(head, headAt);
      for (let k = watched.length - 1; k >= 0; k--) {
        const one = watched[k], at = world.time - one.since;
        if (at >= SPAN) { watched.splice(k, 1); continue; }
        centreOfToRef(one.limb, limbAt);
        const distance = Math.hypot(limbAt.x - headAt.x, limbAt.y - headAt.y, limbAt.z - headAt.z);
        if (distance < one.near) { one.near = distance; passes[one.at] = passOf(at, limbAt, headAt, centreOfToRef(root, rootAt)); }
      }
    };
    const trace = traceOf(builts), forkedAt = world.time, landed = duel.blows.length;
    while (!duel.verdict && duel.steps < from + steps && !(measure && (chose?.taken === false || ended && !measure.on)) && !(option?.offers && chose)) { world.step(); trace.take(); if (watched.length) watch(); }
    if (measure && chose?.taken && !ended) finish(duel.verdict ? "verdict" : "cap", null);
    return {
      from, steps: duel.steps, at, digest: trace.digest(), end: poseDigest(builts), verdict: duel.verdict,
      bars: SIDES.map((side) => duel.duelists[side].pool.bar()),
      out: SIDES.filter((side) => !duel.duelists[side].standing),
      centres: SIDES.map((side) => centreOf(duel.duelists[side]).asArray()),
      ...(option ? { chose } : {}), ...(measure ? { predicted, run } : {}), ...(tally ? { begun } : {}), ...(head ? { passes } : {}),
      ...(impacts ? { impacts: duel.blows.slice(landed).filter(blow => blow.kind === "impact").map(blow => ({
        time: blow.time, energy: blow.energy, closing: blow.closing, point: blow.point,
        sides: blow.sides.map(s => ({ side: s.fighter, part: s.region ?? s.segment, life: lifeTaken(s) / duel.duelists[s.fighter].pool.total })),
      })) } : {}),
      ...(blows ? { blows: duel.blows.slice(landed).flatMap((blow) => blow.sides.flatMap((struck, k) => struck.wound ? [[blow.time - forkedAt, struck.fighter,
        struck.region ?? struck.segment, blow.sides[1 - k].region ?? blow.sides[1 - k].segment, lifeTaken(struck) / duel.duelists[struck.fighter].pool.total]] : [])) } : {}),
    };
  } finally {
    HOOKED.forEach((name, k) => { globalThis[name] = before[k]; });
    if (!kept) dispose();
  }
}

/**
 * A blind fork's nudges: one for each side's root, `nudge` N s in a level direction drawn for the
 * decision at step `from` and its trial `trial`, so the same for every response of the decision.
 */
export function nudgesOf(from, trial, nudge) {
  const random = mulberry32(from * 65536 + trial);
  return SIDES.map((side) => {
    const angle = 2 * Math.PI * random();
    return { side, impulse: [nudge * Math.cos(angle), 0, nudge * Math.sin(angle)] };
  });
}

/** What `side` has of a bout as `row` left it: its bar less its foe's, a point more with its foe out, a point less out itself. */
export function valueOf(row, side) {
  const own = SIDES.indexOf(side), foe = SIDES.indexOf(other(side));
  return row.bars[own] - row.bars[foe] + (row.out.includes(other(side)) ? 1 : 0) - (row.out.includes(side) ? 1 : 0);
}

/**
 * The responses `side` may try at this instant of `duel`, in the order ties are broken in: its
 * own tactics first (null), then orders made from where the two stand now. Left and right are the
 * body's own, facing its foe.
 */
export function responsesAt(duel, side) {
  const o = centreOf(duel.duelists[side]), foe = duel.duelists[other(side)];
  const f = centreOf(foe), d = Math.max(0.001, Math.hypot(f.x - o.x, f.z - o.z));
  const toward = { x: (f.x - o.x) / d, z: (f.z - o.z) / d }, right = { x: toward.z, z: -toward.x };
  return [
    { name: "own", orders: null },
    { name: "attack", orders: { move: null, face: toward, foe: foe.id } },
    { name: "hold", orders: { move: null, face: toward } },
    { name: "close", orders: { move: { kind: "direct", direction: toward }, face: null } },
    { name: "back", orders: { move: { kind: "direct", direction: { x: -toward.x, z: -toward.z } }, face: toward } },
    { name: "left", orders: { move: { kind: "direct", direction: { x: -right.x, z: -right.z } }, face: toward } },
    { name: "right", orders: { move: { kind: "direct", direction: right }, face: toward } },
  ];
}

/** The index of the greatest of `values`; the first of equals, so a response must beat the ones before it. */
export function chooseResponse(values) {
  let best = 0;
  for (let i = 1; i < values.length; i++) if (values[i] > values[best]) best = i;
  return best;
}
