/**
 * **A bout's lapses**: what a bout shows of how its bodies carry themselves and finish, apart from
 * who won, read as it plays (`hub/play.mjs`) and kept with each bout (`Bout.lapses`,
 * `src/app/hub/facts.ts`). Reading them changes no bout: nothing here writes to the duel.
 *
 * Each side's, so far:
 * - **its falls**: each time it went down, when, whether a blow or a clash met it in the `BEFORE`
 *   seconds before (`Duel.blows` holds every new closing touch of the two bodies, wounding or
 *   not), what its Mind was running the step before it was down, how far apart the two
 *   bodies' centres were, how many times what its Mind ran changed in the `LATELY` seconds
 *   before, and how long before it the body last stood tall (its centre over its feet,
 *   `ownCarriage`, no more than `TALL` under the height it stands at, `BodyView.standing`) and
 *   upright (its root within `UPRIGHT` of upright): it is down only once a segment but its feet
 *   and hands meets the ground, and the topple runs before that. A fall no touch came before is one "with nothing touching";
 * - **each touch on it**: every closing touch of the two bodies it was in (`Duel.blows`, wounding
 *   or not): when, an impact or a load, its segment and the other's, the share of its full life it
 *   took, whether a strike of its own and of its foe's was running, and the impact's energy, J, or
 *   the load's impulse, N s. A fall's own `touched` looks back `BEFORE` from the ground, and falls
 *   are decided a second and more before it: what met it before that;
 * - **the blows that wounded it**: how many while it stood and while it lay, and the share of its
 *   full life each lot took (`lifeTaken` over its pool's full life): what striking a body lying
 *   is worth beside striking it standing;
 * - **its strikes**: how many it began (its Mind's course turned to a strike, `Engagement.kind`,
 *   or to another strike) at a foe standing and at a foe lying, and the share of the foe's full
 *   life the blows took that landed while a strike of its ran, at each: what a strike begun at a
 *   foe lying comes to, apart from what bodies falling on each other take;
 * - **each strike's phases**: the changes of phase or stage of each live action aimed at a body
 *   (`MindReport.actions`), including a strike still running as the bout ends. The Mind reports
 *   with its answer before it thinks again (`embody`), so at the game's one-step delay the report
 *   and this step's blows belong together. Each change gives the step's end time, as blows do,
 *   and the first index in this side's `touches` it covers. Consecutive steps can round to the
 *   same touch time. Slice up to the next index, exclusive, or through the last touch if unfinished;
 * - **how each of its strikes ended**: each action it ended that was aimed at a body (its skills'
 *   own record, `MindReport.ended`): when it began, the action and limb, how it ended (its
 *   ending's kind, and why where it says), whether it committed (went past its preparation),
 *   the share of the foe's full life the blows took between its beginning and its end,
 *   whether the foe was down as it began, and how it stood toward its foe as it began (its feet's
 *   stagger and width and its centre's height over them, `ownCarriage`): upright's mirror lost a fifth
 *   of what each moving punch dealt, and nothing kept said how its striker stood;
 * - **what it did while its foe lay**: the seconds its foe was down, by what it was doing then:
 *   down itself, or what kind of course its Mind was running (`Engagement.kind`: a walk, a
 *   strike, a hold). Where the seconds a foe lies go that no blow is begun in;
 * - **each spell it stood sunk**: each stretch it was up and stood lower than `TALL` under the
 *   height it stands at (as its falls' last tall): from when to when it stood tall again (null, it went
 *   down first or the bout ended), how far under at most, m, and what its Mind was running as it
 *   began; and as it began, the span between its feet over the ground, how far its centre lay off the
 *   line between them over the ground, and its mean distance from them, m (`overFeet`): feet spread
 *   and a centre gone off its support lower it with no knee yielding. And its seconds up by how far
 *   under that height it stood, a bin each `STANCE`: what it stands at in a fight;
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
 * - **how it closed**: every `CLOSING` seconds over the bout's first `OPENING`, how far apart the
 *   two bodies' centres were and how far it had gone toward its foe itself, its centre's travel
 *   along the line to the foe summed step by step: the floor of the feet plan was later to the
 *   first blow, and nothing kept said whether it was later to arrive;
 * - **its feet** (`FeetReader`, `src/evaluation/feet.ts`, which reads a drill trial's by the same
 *   rules): how many times a foot of its balance met the ground while it was up, and each that
 *   **slid** farther than `SLID` (`landings`), with what its Mind was running; how far from its
 *   step's aim each of balance's own steps landed (`aims`); each of those steps' swing's lift
 *   (`lifts`); each start from a stand (`starts`) and each stop (`stops`); the seconds it
 *   went backward while asked forward (`backward`); and how far it went the way a walk asked against
 *   how far the walk would have taken it (`held`), and so for each walk asked, by the way it asked
 *   against his facing (`walks`). A landing that slid farther than `STUB` is a
 *   **stub**: a foot that meets the ground before it is set down and goes on along it. Set from three fresh lookers on thirty
 *   touches drawn close (2026-12-08). The speed a foot met the ground at (to 5.2 m/s) and how far
 *   from its step's aim (to 0.8 m) told none of the stubs apart. How far it slid did: every
 *   touch that slid 0.3 m or more was a stub (a swing foot dragged along the floor, 0.31 to
 *   0.89 m), every one under 0.1 m a step set down, and from 0.1 to 0.25 m a toe that caught
 *   and skidded and a kicking toe that poked the floor sat beside steps that slid in as they
 *   landed. So `STUB` counts only what was always a stub, and a toe's brief catch is not
 *   counted.
 *
 * A touch under way for longer than `BEFORE` (a body leaning on the other) is no new touch, so a
 * fall under one reads as untouched; how far apart the two were says which those are.
 *
 * A body on the ground reads as up for a moment now and then (its rule for being down is its
 * posture's, and a body rolling or on its hands and knees crosses it): two of the first four
 * falls with nothing touching a fresh looker was shown were a body that had never got up. So a
 * body down again within `UP` seconds of being down has not risen: its spell goes on, and it is
 * no new fall. A body down as it is first watched (a bout loaded where it lay) lies in a spell begun
 * before: no fall of its.
 */
import { SIDES } from "../src/game/arena/duel.ts";
import { isPackage } from "../src/minds/package/controller.ts";
import { lifeTaken } from "../src/combat/blows.ts";
import { Quaternion, Vector3 } from "../src/core/math/vector.ts";
import { centreOfToRef, massCentreToRef, massOf } from "../src/core/bodies/read-motion.ts";
import { rootSegment } from "../src/core/bodies/read-body.ts";
import { uprightness } from "../src/control/ground.ts";
import { nearestSurface } from "../src/skills/perception/targets.ts";
import { ownCarriage } from "../src/skills/perception/carriage-numbers.ts";
import { feetOf } from "../src/control/support.ts";
import { rootFrameToRef } from "../src/control/kinematics.ts";
import { CONE, feetBrief, feetOver, FeetReader, MOVING, OVER, STUB } from "../src/evaluation/feet.ts";
import { standingOf } from "../src/evaluation/standing-goal.ts";

/** How long before a fall a touch counts as what came before it, s. */
export const BEFORE = 1;
/** How long before a fall its Mind's changes of pick are counted with it, s. */
export const LATELY = 2;
/** How long a body is up before it has risen, s: down again sooner, it lies on in the spell it was in. */
export const UP = 1.5;
/** The share of a foe's full life a strike took past which it drove: more than a touch or a graze takes. */
export const DROVE = 0.05;
/** The shortest stretch of going backward kept as one, s. */
export const STRETCH = 0.75;
/** How far under its standing height, m, and how far from upright, rad, a body stands as it stands: a fall says how long before it it last did. */
export const TALL = 0.1, UPRIGHT = Math.PI / 9;
/** The bins its seconds up are kept in by how far under its height it stood, m. */
export const STANCE = 0.02;
/** How soon after a stub a fall counts as one that followed it, s. */
export const AFTER = 1;
/** How often how each side closed is kept, s, and over how much of the bout's start. */
export const CLOSING = 0.25, OPENING = 5;

const round = (x) => Math.round(x * 100) / 100, fine = (x) => Math.round(x * 1000) / 1000;

/**
 * How a hand's strike stands this step: `[s, the chest's turn and the waist's, rad, the way that brings
 * its shoulder forward; from the shoulder and from the fist to the aim, m; the fist's speed to it, m/s; how fast the upper trunk
 * turns on the lower that way, rad/s]`.
 */
export function handAt(now, { segments, angles, pointMotion }, hand, aim) {
  const side = hand.slice("hand.".length), sense = side === "left" ? 1 : -1, fist = pointMotion[hand]?.knuckles;
  const shoulder = segments[`upperArm.${side}`]?.position;
  if (!fist || !shoulder || !aim) return null;
  const far = at => Math.hypot(aim[0] - at.x, aim[1] - at.y, aim[2] - at.z), { position: at, velocity: v } = fist, d = far(at);
  const speed = d ? (v.x * (aim[0] - at.x) + v.y * (aim[1] - at.y) + v.z * (aim[2] - at.z)) / d : 0;
  const turning = sense * ((segments.upperTrunk?.spin.y ?? 0) - (segments.lowerTrunk?.spin.y ?? 0));
  return [now, sense * angles["thoracic rotation right"], sense * angles["lumbar rotation right"], far(shoulder), d, speed, turning].map(one => +one.toFixed(3));
}

/**
 * Where `foe`'s arms are this step beside a hand's line, world, m and m/s: `[how old the sight of it is, s; the aim, the fist, its
 * shoulder; then its arms as sensed and as they are]`, each for its left arm and its right: shoulder, elbow, wrist and the hand's
 * centre, and the velocities of its upper arm, forearm and hand.
 */
export function armsAt(view, foe, hand, aim) {
  const sensed = view.senses.others.find((one) => one.id === foe.id && !one.out), shoulder = view.segments[`upperArm.${hand.slice("hand.".length)}`]?.position;
  if (!sensed || !shoulder || !aim) return null;
  const names = SIDES.flatMap((side) => ["upperArm", "forearm", "hand"].map((name) => `${name}.${side}`)), live = foe.built.segments;
  if (names.some((name) => !sensed.segments.has(name) || !live.has(name))) return null;
  const truth = names.map((name) => {
    const segment = live.get(name), centre = new Vector3(), velocity = new Vector3();
    centreOfToRef(segment, centre);
    segment.body.linearVelocityToRef(velocity);
    return { position: segment.pose.position, centre, velocity };
  });
  const arms = [names.map((name) => sensed.segments.get(name)), truth].flatMap((parts) => SIDES.flatMap((_side, k) => {
    const arm = parts.slice(3 * k, 3 * k + 3);
    return [...arm.map((part) => part.position), arm[2].centre, ...arm.map((part) => part.velocity)];
  }));
  return [view.time - sensed.time, ...aim, ...[view.pointMotion[hand].knuckles.position, shoulder, ...arms].flatMap(({ x, y, z }) => [x, y, z])].map(fine);
}

/** The segment of the foe `target` names whose sensed surface lies nearest `aim`, where a strike is sent; null with no aim, or that foe unseen. */
export const sentAt = (view, target, aim) => view && aim ? nearestSurface(view.senses, aim, () => true, target.body)?.part ?? null : null;

/** How long before `now` a time `at` was, s; null where there was none. */
const sinceOf = (at, now) => at === null ? null : round(now - at);
/** How long how each side stood is kept, s: longer than a strike runs, so each is read as its striker stood when it began. */
const STOOD = 5;
/**
 * How a body of `spec` seen in `view` stands over its feet (`feetOf`, their segments' origins): the
 * span between them over the ground, how far its centre lies off the line between them over the
 * ground, and its mean distance from them, m; null where a foot is not seen.
 */
function overFeet(spec, view) {
  const [l, r] = ["left", "right"].map((side) => view.segments[feetOf(spec).find((one) => one.side === side)?.end.segment]?.position), c = view.balance.centre;
  if (!l || !r) return null;
  const sx = r.x - l.x, sz = r.z - l.z, span = Math.hypot(sx, sz), along = span > 0 ? Math.max(0, Math.min(1, ((c.x - l.x) * sx + (c.z - l.z) * sz) / (span * span))) : 0;
  const off = Math.hypot(c.x - l.x - along * sx, c.z - l.z - along * sz), reach = (Math.hypot(c.x - l.x, c.y - l.y, c.z - l.z) + Math.hypot(c.x - r.x, c.y - r.y, c.z - r.z)) / 2;
  return [fine(span), fine(off), fine(reach)];
}
/** How `one` stood at `time` (`[stagger, width, height]`, m, `CarriageNumbers`): the last kept at or before it, null where none is or it was not read. */
const stoodAt = (one, time) => one.stood.findLast(([at]) => at <= time + 1e-9)?.[1] ?? null;

/**
 * Watch `duel`: `take()` after each step of its world, `lifts(k)` and `falls(k)` as it plays, `read()` once it is over, each side's
 * lapses in `SIDES`' order, `{ falls: [[time, touched, doing, apart, picks lately, last tall, last upright]], lay: [[from,
 * to, hit]], wounds: [blows standing, life they took, blows lying, life they took], strikes: [begun at a
 * foe standing, begun at a foe lying, life they took standing, life they took lying], strikePhases:
 * [[id, action, limb, foe lying, [[time, touch index, phase, stage, in a hand's commit `handAt` and `armsAt`]], [time, touch index, end index] or null,
 * where a hand's commit met the foe `handAt` the step it first did, before the touch, or null, how far apart the centres were as it was first seen,
 * the foe's segment it was sent at as it was first seen to commit (`sentAt`)]], ends:
 * [[began, action, limb, how, committed, life, foe lying, stood]], beside: { what it did: seconds its foe lay }, picks:
 * [changes, seconds up], went: [forward, sideways, backward, backward with the
 * foe behind], backs: [[from, to, foe behind, doing]], sinks: [[from, to, under, doing, span, off, reach]], stance: { under: seconds }, touches: [[time, kind, segment,
 * other's, life, striking, foe striking, energy or impulse]], closing: [[time, apart, toward]], ...its feet (`FeetRead`: landings, aims, lifts,
 * starts, stops, backward, held, walks) }`.
 */
/**
 * What `one`'s body shows of itself: its view, or, for a body whose Mind never looks (a bare Mind,
 * whose bouts against a panel's fighter failed at the first step for want of one), the same read
 * from its physics: its centre of mass, whether it is down by the fight's own rule and its root's turn, with no balance.
 */
export function shown(one) {
  // The view is the commanded body's (`PhysicalBody.commanded`), none where no Mind commands it.
  const view = one.me.body.commanded?.view;
  if (view) return { centre: view.balance.centre, down: view.down, rotation: view.root.rotation, balance: view.balance };
  const built = one.me.built, parts = [...built.segments.values()];
  one.read ??= { parts, mass: massOf(parts), root: rootSegment(built), upright: uprightness(built), centre: new Vector3(), work: new Vector3(), frame: { position: new Vector3(), rotation: new Quaternion() } };
  massCentreToRef(one.read.parts, one.read.mass, one.read.centre, one.read.work);
  return { centre: one.read.centre, down: one.read.upright.fallen(), rotation: rootFrameToRef(one.read.root, one.read.frame).rotation, balance: null };
}

export function watchLapses(duel) {
  // An AI from a file shows neither its strikes nor its balance (`told`), and may not say what it is doing (`said`): what is not
  // shown is left out, never read as none.
  const sides = SIDES.map((side) => ({ me: duel.duelists[side], told: !isPackage(duel.duelists[side].mind), said: !isPackage(duel.duelists[side].mind), down: null, doing: null, falls: [], lay: [], wounds: [0, 0, 0, 0], strikes: [0, 0, 0, 0], striking: false, strikePhases: new Map(), firstTouch: 0, ends: [], stood: [], beside: {}, sequence: -1, hurts: [], changed: [], picks: [0, 0], trail: [], went: [0, 0, 0, 0], back: null, backs: [], closing: [], at: null, toward: 0, tall: null, upright: null, sinks: [], sink: null, stance: {}, touches: [], feet: new FeetReader() }));
  let read = 0, last = duel.clock;
  /** The stretch `one` was going backward in ends at `now`: kept where it was long enough. */
  const ended = (one, now) => {
    const { from, behind, doing } = one.back;
    if (now - from >= STRETCH) one.backs.push([round(from), round(now), behind * 2 > now - from, doing]);
    one.back = null;
  };
  /** Whether a blow or a clash has met `one` within `BEFORE` of `now`. */
  const struck = (one, now) => {
    for (let k = duel.blows.length - 1; k >= 0 && duel.blows[k].time >= now - BEFORE; k--) if (duel.blows[k].sides.some((s) => s.fighter === one.me.id)) return true;
    return false;
  };
  /** What `one`'s feet show this step (`FeetSeen`, `src/evaluation/feet.ts`), null for a body with no balance. */
  const feetSeen = (one, seen, now) => seen.balance ? { body: one.me.built, balance: seen.balance, rotation: seen.rotation, goal: standingOf(one.me.body.state), down: seen.down, doing: one.doing, struck: struck(one, now), muscles: one.me.body.commanded?.muscles } : null;
  return {
    take() {
      const now = duel.clock, blows = duel.blows, dt = now - last;
      last = now;
      const seen = sides.map(shown);
      const [a, b] = seen.map((one) => one.centre), apart = Math.hypot(a.x - b.x, a.z - b.z);
      // The foe as the strike first ran, before this step's touches.
      for (const [k, one] of sides.entries()) {
        one.firstTouch = one.touches.length;
        const view = one.me.body.commanded?.view;
        for (const { id, action, effector, target, phase, stage, aim } of one.me.minded?.report?.actions ?? []) {
          if (target.kind !== "body") continue;
          let strike = one.strikePhases.get(id);
          if (!strike) one.strikePhases.set(id, strike = [id, action, effector, seen[1 - k].down, [], null, null, fine(apart), null]);
          if (phase === "commit") strike[8] ??= sentAt(view, target, aim);
          const changes = strike[4], previous = changes.at(-1);
          if (!previous || previous[2] !== phase || previous[3] !== stage) changes.push([
            fine(now), one.firstTouch, phase, stage,
            ...(phase === "commit" && view && effector.startsWith("hand.") ? [handAt(now, view, effector, aim), armsAt(view, sides[1 - k].me, effector, aim)] : []),
          ]);
        }
      }
      // A blow that wounds a body lying is the first at it, where it has had none this spell.
      for (; read < blows.length; read++) for (const [k, one] of sides.entries()) {
        const spell = one.down ? one.lay.at(-1) : null;
        if (spell && spell[2] === null && blows[read].sides.some((s) => s.fighter === one.me.id && s.damage > 0)) spell[2] = round(blows[read].time - spell[0]);
        const blow = blows[read], mine = blow.sides.find((s) => s.fighter === one.me.id), theirs = blow.sides.find((s) => s !== mine);
        if (mine) one.touches.push([round(blow.time), blow.kind, mine.segment, theirs?.segment ?? null, fine(lifeTaken(mine) / one.me.pool.total), one.told ? one.striking : null, sides[1 - k].told ? sides[1 - k].striking : null, round(blow.kind === "impact" ? blow.energy : Math.hypot(...blow.impulse))]);
        for (const s of blows[read].sides) if (s.fighter === one.me.id && lifeTaken(s) > 0) { const at = one.down ? 2 : 0, life = lifeTaken(s) / one.me.pool.total, foe = sides[1 - k]; one.wounds[at]++; one.wounds[at + 1] += life; one.hurts.push([blows[read].time, life]); if (foe.striking) foe.strikes[one.down ? 3 : 2] += life; }
      }
      // How a hand stood as its strike first met the foe: the view is read as the step begins, before its touches.
      for (const [k, one] of sides.entries()) {
        const foe = sides[1 - k], view = one.me.body.commanded?.view;
        if (view && foe.touches.length > foe.firstTouch) for (const { id, effector, phase, aim } of one.me.minded?.report?.actions ?? []) {
          const strike = one.strikePhases.get(id);
          if (!strike || strike[6] || phase !== "commit" || !effector.startsWith("hand.")) continue;
          if (foe.touches.slice(foe.firstTouch).some((touch) => touch[3] === effector)) strike[6] = handAt(now, view, effector, aim);
        }
      }
      // How far each has gone toward the other, along the line between them as it stands each step, kept every `CLOSING` seconds of the opening.
      if (now <= OPENING + 1e-9) sides.forEach((one, k) => {
        const c = k === 0 ? a : b, foe = k === 0 ? b : a;
        if (one.at && apart > 0) one.toward += ((c.x - one.at[0]) * (foe.x - c.x) + (c.z - one.at[1]) * (foe.z - c.z)) / apart;
        one.at = [c.x, c.z];
        if (now >= one.closing.length * CLOSING - 1e-9) one.closing.push([round(now), round(apart), round(one.toward)]);
      });
      // How each stands toward the other (`ownCarriage`, the Mind's own reading), kept a while: a strike is read as its striker stood when it began.
      sides.forEach((one, k) => {
        const view = one.me.body.commanded?.view;
        const carriage = seen[k].balance && view ? ownCarriage(one.me.built.spec, view, seen[1 - k].centre) : null;
        one.stood.push([now, carriage ? [carriage.stagger, carriage.width, carriage.height] : null]);
        const under = carriage ? view.standing - carriage.height : null;
        if (under !== null && under <= TALL) one.tall = now;
        if (under !== null && !seen[k].down) { const bin = fine(Math.floor(under / STANCE + 1e-9) * STANCE); one.stance[bin] = (one.stance[bin] ?? 0) + dt; }
        if (under !== null && under > TALL && !one.down) {
          if (one.sink) one.sink[2] = Math.max(one.sink[2], fine(under));
          else one.sinks.push(one.sink = [round(now), null, fine(under), one.doing, ...(overFeet(one.me.built.spec, view) ?? [null, null, null])]);
        } else if (one.sink) { if (!one.down) one.sink[1] = round(now); one.sink = null; }
        while (one.stood[0][0] < now - STOOD) one.stood.shift();
      });
      for (const [k, one] of sides.entries()) {
        const down = seen[k].down, { x, z } = seen[k].rotation;
        if (1 - 2 * (x * x + z * z) >= Math.cos(UPRIGHT)) one.upright = now;
        const spell = one.lay.at(-1);
        if (down && !one.down && spell && now - spell[1] < UP) spell[1] = null;
        else if (down && one.down === null) one.lay.push([round(now), null, null]);
        else if (down && !one.down) {
          const touched = blows.some((blow) => blow.time >= now - BEFORE && blow.sides.some((s) => s.fighter === one.me.id));
          one.falls.push([round(now), touched, one.doing, round(apart), one.said ? one.changed.filter((at) => at >= now - LATELY).length : null, sinceOf(one.tall, now), sinceOf(one.upright, now)]);
          one.lay.push([round(now), null, null]);
        } else if (!down && one.down) one.lay.at(-1)[1] = round(now);
        if (!down) {
          const report = one.me.minded?.report, doing = report?.phase ?? null, striking = report?.engagement?.kind === "strike";
          if (doing !== null) one.said = true;
          if (striking && (!one.striking || doing !== one.doing)) one.strikes[sides[1 - k].down ? 1 : 0]++;
          one.striking = striking;
          if (one.down) one.changed.length = 0;
          else { one.picks[1] += dt; if (doing !== one.doing) { one.picks[0]++; one.changed.push(now); while (one.changed[0] < now - LATELY) one.changed.shift(); } }
          one.doing = doing;
        }
        else one.striking = false;
        one.feet.take(now, feetSeen(one, seen[k], now));
        one.down = down;
        if (seen[1 - k].down) { const did = down ? "down" : one.me.minded?.report?.engagement?.kind ?? "none"; one.beside[did] = (one.beside[did] ?? 0) + dt; }
      }
      // Each strike a side ended since the last step: what its skills' record says of it, and what its foe lost while it ran.
      for (const [k, one] of sides.entries()) for (const ended of one.me.minded?.report?.ended ?? []) {
        if (ended.sequence <= one.sequence) continue;
        one.sequence = ended.sequence;
        if (ended.target.kind !== "body") continue;
        const foe = sides[1 - k], life = foe.hurts.reduce((sum, [at, lost]) => at >= ended.began && at <= ended.ended ? sum + lost : sum, 0);
        const lying = foe.lay.some(([from, to]) => ended.began >= from && (to === null || ended.began < to));
        const strike = one.strikePhases.get(ended.id);
        if (strike) strike[5] = [fine(now), one.firstTouch, one.ends.length];
        one.ends.push([round(ended.began), ended.action, ended.effector, ended.ending.kind + (ended.ending.reason ? `: ${ended.ending.reason}` : ""), ended.committed, fine(life), lying, stoodAt(one, ended.began)]);
      }
      // Which way each went: its centre's travel over the last `OVER` seconds against the way its pelvis faces.
      sides.forEach((one, k) => {
        const c = k === 0 ? a : b, foe = k === 0 ? b : a, { trail } = one;
        if (one.down) { trail.length = 0; if (one.back) ended(one, now); return; }
        trail.push([now, c.x, c.z]);
        while (trail[0][0] < now - OVER) trail.shift();
        const [then, x, z] = trail[0], span = now - then, dx = c.x - x, dz = c.z - z, far = Math.hypot(dx, dz);
        const q = seen[k].rotation, yaw = Math.atan2(2 * (q.x * q.z + q.w * q.y), 1 - 2 * (q.x * q.x + q.y * q.y)), face = [Math.sin(yaw), Math.cos(yaw)];
        const along = span < OVER / 2 || far < MOVING * span ? null : (dx * face[0] + dz * face[1]) / far;
        const backward = along !== null && along < -Math.cos(CONE), behind = (foe.x - c.x) * face[0] + (foe.z - c.z) * face[1] < 0;
        if (along !== null) one.went[along > Math.cos(CONE) ? 0 : backward ? 2 : 1] += dt;
        if (backward && behind) one.went[3] += dt;
        if (backward) { one.back ??= { from: now - dt, behind: 0, doing: one.doing }; if (behind) one.back.behind += dt; }
        else if (one.back) ended(one, now);
      });
    },
    /** Each of balance's own steps side `k` (of `SIDES`) has ended so far (`FeetReader.liftsSoFar`). */
    lifts: (k) => sides[k].feet.liftsSoFar,
    /** Each time side `k` has gone down so far, as `read` gives it. */
    falls: (k) => sides[k].falls,
    /** Each walk asked of side `k` alone that has ended so far (`FeetReader.walksSoFar`). */
    walks: (k) => sides[k].feet.walksSoFar,
    /** Each of side `k`'s blows that has ended so far, as `read` gives it (`ends`): its first, when it began; its second, its action. */
    ends: (k) => sides[k].ends,
    read() {
      for (const one of sides) if (one.back) ended(one, duel.clock);
      return sides.map(({ told, said, falls, lay, wounds, strikes, strikePhases, ends, beside, picks, went, backs, sinks, stance, touches, closing, feet }) => ({ falls, lay: lay.map(([from, to, hit]) => [from, to ?? round(duel.clock), hit]), wounds: wounds.map(fine),
        ...told ? { strikes: strikes.map(fine), strikePhases: [...strikePhases.values()], ends, beside: Object.fromEntries(Object.entries(beside).map(([did, seconds]) => [did, round(seconds)])),
          sinks, stance: Object.fromEntries(Object.entries(stance).map(([bin, seconds]) => [bin, round(seconds)])), ...feet.read() } : {},
        ...said ? { picks: picks.map(round) } : {}, went: went.map(round), backs, touches, closing }));
    },
  };
}

/**
 * **How a side carries itself, in brief** (one side of `lapsesRead`): a bout's falls, those with
 * nothing touching, stubs and seconds travelled backward, and its changes of pick a second, each
 * with its error; and the same in words. What a whole-bout run of a task says beside who won, so a
 * change to how a body walks is read on how it walks too.
 */
export function carriageOf(side) {
  const brief = { falls: side.falls, untouched: side.untouched, stubs: side.stubs, lift: side.feet?.lift, backward: side.went.backward, picks: side.picks };
  const one = (name, x) => x?.se === undefined ? null : `${name} ${x.mean}${x.se === null ? "" : ` ± ${x.se}`}`;
  return { ...brief, said: [one("falls", brief.falls), one("with nothing touching", brief.untouched), one("stubs", brief.stubs), one("lift cm", brief.lift), one("backward s", brief.backward), one("picks a second", brief.picks)].filter(Boolean).join(", ") };
}

/** `values`' mean and its standard error (null for fewer than two), to three places. */
function meanOf(values) {
  const n = values.length, mean = n ? values.reduce((a, x) => a + x, 0) / n : 0, r = (x) => Math.round(x * 1000) / 1000;
  return { mean: r(mean), se: n > 1 ? r(Math.sqrt(values.reduce((a, x) => a + (x - mean) ** 2, 0) / (n - 1) / n)) : null };
}

/**
 * **The landings of a side's bouts** (`own`, each its lapses), each a bout with its error over
 * those that kept them: `landings`, its feet's; `stubs`, those that slid farther than `STUB`,
 * and `stubsAMinute`, over the minutes it was up; `afterStubs`, how many of its falls came
 * within `AFTER` of one, of how many falls; and `slid`, how many of its landings slid each
 * distance over `SLID`, by 5 cm (each bin its least): what `STUB` is set from. And `feet`, over the
 * bouts that read them, each of a bout's feet in brief (`feetBrief`, by the names a drill trial's
 * are set beside its baseline's by, `feetOver`; falls are read above), each with its error over the bouts that read it.
 */
function landingsOf(own) {
  const stubbed = own.map(({ landings: [, kept] }) => kept.filter(([, , slid]) => slid > STUB)), slid = {};
  for (const { landings: [, kept] } of own) for (const [, , far] of kept) { const at = (Math.floor(far / 0.05) * 0.05).toFixed(2); slid[at] = (slid[at] ?? 0) + 1; }
  const after = own.flatMap(({ falls }, k) => falls.map(([at]) => stubbed[k].some(([time]) => time <= at && at - time <= AFTER)));
  return {
    landings: meanOf(own.map(({ landings: [all] }) => all)), stubs: meanOf(stubbed.map((one) => one.length)),
    stubsAMinute: meanOf(own.flatMap(({ picks }, k) => picks?.[1] > 0 ? [stubbed[k].length / picks[1] * 60] : [])),
    afterStubs: [after.filter(Boolean).length, after.length], slid: Object.fromEntries(Object.entries(slid).sort(([a], [b]) => a - b)),
    feet: feetOver(own.filter(({ lifts }) => lifts).map(feetBrief)),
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
    for (const { falls, picks } of own) if (picks) for (const [, touched, did] of falls) if (!touched) doing[did ?? "none"] = (doing[did ?? "none"] ?? 0) + 1;
    const spells = foe.flatMap(({ lay }) => lay);
    // What a side showed in no bout is left out: its strikes and its feet (`told`), and what it was doing (`said`).
    const told = !own.length || own.some(({ strikes }) => strikes), said = !own.length || own.some(({ picks }) => picks);
    return {
      falls: meanOf(own.map(({ falls }) => falls.length)), untouched: meanOf(own.map(({ falls }) => falls.filter(([, touched]) => !touched).length)),
      ...said ? { doing, picksBefore: meanOf(own.flatMap(({ falls }) => falls.filter(([, touched, , , picks]) => !touched && picks != null).map(([, , , , picks]) => picks))),
      picks: meanOf(own.filter(({ picks }) => picks && picks[1] > 0).map(({ picks }) => picks[0] / picks[1])) } : {},
      dealt: Object.fromEntries(["standing", "standingLife", "lying", "lyingLife"].map((name, at) => [name, meanOf(foe.filter(({ wounds }) => wounds).map(({ wounds }) => wounds[at]))])),
      ...told ? { strikes: Object.fromEntries(["standing", "lying", "standingLife", "lyingLife"].map((name, at) => [name, meanOf(own.filter(({ strikes }) => strikes).map(({ strikes }) => strikes[at]))])),
      ends: Object.fromEntries([["standing", false], ["lying", true]].map(([name, lying]) => {
        const by = {};
        for (const { ends } of own) for (const [, action, , how, committed, life, was] of ends ?? []) if (was === lying) {
          const one = by[action] ??= { ended: 0, committed: 0, wounded: 0, drove: 0, life: 0, how: {} };
          one.ended++; if (committed) one.committed++; if (life > 0) one.wounded++; if (life > DROVE) one.drove++; one.life = fine(one.life + life); one.how[how] = (one.how[how] ?? 0) + 1;
        }
        return [name, by];
      })),
      beside: Object.fromEntries([...new Set(own.flatMap(({ beside }) => Object.keys(beside ?? {})))].sort().map((did) => [did, meanOf(own.filter(({ beside }) => beside).map(({ beside }) => beside[did] ?? 0))])) } : {},
      foeLay: { spells: spells.length, hit: spells.filter(([, , hit]) => hit !== null).length,
        seconds: meanOf(foe.map(({ lay }) => lay.reduce((sum, [from, to]) => sum + to - from, 0))),
        unhit: meanOf(foe.map(({ lay }) => lay.reduce((sum, [from, to, hit]) => sum + (hit ?? to - from), 0))),
        first: median(spells.filter(([, , hit]) => hit !== null).map(([, , hit]) => hit)) },
      went: Object.fromEntries(["forward", "sideways", "backward", "backToFoe"].map((name, at) => [name, meanOf(own.map(({ went }) => went[at]))])),
      backs: meanOf(own.map(({ backs }) => backs.length)), backsToFoe: own.reduce((sum, { backs }) => sum + backs.filter(([, , behind]) => behind).length, 0),
      ...told ? landingsOf(own.filter(({ landings }) => landings)) : {},
    };
  };
  return { bouts: kept.length, seconds: meanOf(kept.map((bout) => bout.time)), mine: of(0), theirs: of(1) };
}

/**
 * **The plays of one code a set of bouts is read against** (`POST /lapses`'s `beside`): each moves
 * every gap its bouts start at by its dither, m (`hub/play.mjs`). A replay of the same code is the
 * same bouts, so one set is one draw: three plays of one fighter's 1,200 read 0.607, 0.619 and
 * 0.572, ±0.024 where a set's own error said ±0.014.
 */
export const DITHERS = [0, 1e-5, -1e-5];

/** What a set is read beside its baseline's plays by, a bout (its side's lapses first); null where its side does not show it. */
const BESIDE = {
  score: ({ outcome }) => outcome === "won" ? 1 : outcome === "lost" ? 0 : 0.5,
  falls: ({ lapses }) => lapses[0].falls.length,
  untouched: ({ lapses }) => lapses[0].falls.filter(([, touched]) => !touched).length,
  ownStubs: ({ lapses }) => lapses[0].landings?.[1].filter(([, , slid, , , aim]) => slid > STUB && aim !== null).length ?? null,
  foeFalls: ({ lapses }) => lapses[1].falls.length,
};
/** A bout's place in a reading, whatever its play's dither: its opponent, side and gap to the millimetre. */
const placeOf = ({ opponent, left, gap }) => `${opponent} ${left} ${Math.round(gap * 1000)}`;

/**
 * **A set of bouts beside its baseline's plays** (`set` and each of `plays` the bouts of one
 * reading, each its side's lapses first, against the same opponents at the same gaps), each row of
 * `BESIDE`: the set's mean a bout, the plays' each, their mean and spread (the standard deviation of
 * three: rough itself), how many of it the set lies from that mean (`spreads`: one play's spread is
 * the error of one draw), and the set less each play paired bout by bout (`paired`). A row a bout of either does not show is left out.
 */
export function besidePlays(set, plays) {
  const mean = (v) => v.reduce((a, x) => a + x, 0) / v.length, r = (x) => Math.round(x * 1000) / 1000;
  return Object.fromEntries(Object.entries(BESIDE).filter(([, of]) => [set, ...plays].flat().every((bout) => of(bout) !== null)).map(([row, of]) => {
    const each = plays.map((bouts) => mean(bouts.map(of))), m = mean(each);
    const spread = Math.sqrt(each.reduce((a, x) => a + (x - m) ** 2, 0) / (each.length - 1)), mine = mean(set.map(of));
    const paired = plays.map((bouts) => {
      const at = new Map(bouts.map((bout) => [placeOf(bout), bout])), d = set.filter((bout) => at.has(placeOf(bout))).map((bout) => of(bout) - of(at.get(placeOf(bout))));
      const dm = mean(d);
      return { change: r(dm), se: r(Math.sqrt(d.reduce((a, x) => a + (x - dm) ** 2, 0) / (d.length - 1) / d.length)), bouts: d.length };
    });
    return [row, { set: r(mine), plays: each.map(r), mean: r(m), spread: r(spread), spreads: r(spread > 0 ? (mine - m) / spread : 0), paired,
      said: `${r(mine)} against ${r(m)} ± ${r(spread)} over three plays (${each.map(r).join(", ")}); paired by play ${paired.map(({ change, se }) => `${change >= 0 ? "+" : ""}${change} ± ${se}`).join(", ")}` }];
  }));
}

/** The rows of `BESIDE` a set must not be surely worse in, each by the way it is worse: 1 where more is worse. */
const WORSE = { score: -1, falls: 1 };

/** The rows of `WORSE` that `rows` (`besidePlays`'s) says the set is surely worse in, each as said: past its 95 in 100 error, paired with each of the plays. */
export const worseBeside = (rows) => Object.entries(WORSE).filter(([row, worse]) => rows[row].paired.every(({ change, se }) => worse * change > 1.96 * se))
  .map(([row]) => `${row}, ${rows[row].said}`);
