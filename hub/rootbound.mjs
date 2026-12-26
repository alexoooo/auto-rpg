/** POST /tasks/rootbound. The clock limits observation only. A run still playing is incomplete.
 * The Arena pairs and single-foe cover probe never count towards the stock Dungeon results. */
import { deserialize, serialize } from "node:v8";
import { isMainThread, parentPort, workerData } from "node:worker_threads";
import { gunzipSync, gzipSync } from "node:zlib";
import { workerJobs } from "../research/worker-jobs.mjs";
import { defaultLanes, simulationWorker } from "../scripts/lanes.mjs";
import { GAME, keptStarts, PRELOAD } from "./crypt-starts.mjs";
import { fakes as faked } from "./fakes.mjs";
import { mixes, readMixed } from "./mixed.mjs";

/** The game as the checkout asked for has it, loaded by the workers alone, so one reading reads any commit's play. */
const game = async paths => Object.assign({}, ...await Promise.all(paths.map(path => import(new URL(path, workerData.tree)))));
if (!isMainThread) await game([PRELOAD]);
const {
  createDungeonRun, buildBout, DEFAULT_ENGINE, loadEngine, EMPTY_LOADOUT, referenceChamber, clearSegment, clearanceExit, footprints, windowMiss,
  fallenSolids, bodyClearance, navigationPath, defaultMind, UP, footStatesOf, readSupport, clearAcross, clearAlong, swingBowToRef, BALANCE_STEP,
} = isMainThread ? {} : await game(GAME);

/** The three previously read panels, the development comparison, a wider one that tells a smaller change, and the fresh starts
 * held for final validation. */
const range = (from, count) => Array.from({ length: count }, (_, k) => from + k);
const STARTS = {
  diagnosis: [858824858, 13, 177013], reserved: [1874131591, 406861439, 3164527817],
  additional: [123457, 105921, 991172, 491053, 311591, 721041], development: range(1001, 24), wide: range(1101, 48),
  fresh: range(2001, 20),
};
const TARGET = { kind: "clearer" };
/** How long a start of the Crypt is watched, s. */
const WATCHED = 180;
const seconds = t => +t.toFixed(4);

/** How the body lies: what its ways up read to begin (`TechniqueRun.admits`), its height, and what they and lying on are worth, and
 * each strike's spots to walk to once up: the foe read, and whether it has one about it. */
function lying({ ground: g, legs }, offers, options) {
  return g && {
    position: g.position, raw: g.raw, settled: g.settled, onFeet: g.onFeet, against: seconds(g.against), height: seconds(g.height),
    upright: seconds(g.upright), spin: seconds(g.spin), speed: seconds(g.velocity.length()), at: [seconds(legs.centre.x), seconds(legs.centre.z)],
    worth: offers?.map(o => [o.name, seconds(o.worth)]),
    spots: options.flatMap(o => o?.sides ?? []).map(k => [k.focus, k.spot !== null]),
  };
}

/** A walk the navigator refuses: the room its body asked, m, which solids it stands within that room of, and for each point of
 * its way which hold it and whether a route from the body reaches it. */
function refused({ failure, request }, { legs }) {
  if (!failure || request?.kind !== "place") return null;
  const { from, radius } = failure, height = legs.centre.y;
  const solids = footprints([...failure.solids, ...failure.fallen], height, legs.support.y);
  const holding = ({ x, z }) => solids.filter(one => clearanceExit([x, height, z], radius, [one])).map(one => one.name);
  return { radius: seconds(radius), by: request.by, at: [seconds(from.x), seconds(from.z)], within: holding(from),
    way: request.points.map(p => ({ at: [seconds(p.x), seconds(p.z)], held: holding(p),
      reached: navigationPath(from, p, solids, radius, height).length > 0 })) };
}

/** Where each body is, and what holds each of eight places .4 m about the foe `focus` against a body with `reach` m of room. */
function crowded({ senses, legs }, focus, reach) {
  const foe = senses.others.find(o => o.id === focus), height = legs.centre.y;
  if (!foe) return null;
  const solids = footprints([...senses.solids ?? [], ...fallenSolids(senses, null, new Map())], height, legs.support.y);
  const at = ({ x, z }) => [seconds(x), seconds(z)];
  return { reach: seconds(reach), at: at(legs.centre), others: senses.others.map(o => [o.id, o.down, o.out, ...at(o.centre)]),
    held: Array.from({ length: 8 }, (_, k) => [foe.centre.x + .4 * Math.sin(k * Math.PI / 4), foe.centre.z + .4 * Math.cos(k * Math.PI / 4)])
      .map(([x, z]) => solids.filter(one => clearanceExit([x, height, z], reach, [one])).map(one => one.name)) };
}

/** How `view`'s body stands and every body it senses lies, its parts and their speeds, so what it finds from there may be worked out again. */
function posed({ legs, senses, time }) {
  const place = ({ x, y, z }) => [x, y, z].map(seconds);
  return { time: seconds(time), centre: place(legs.centre), facing: seconds(legs.facing), ground: seconds(legs.support.y),
    others: senses.others.map(o => ({ id: o.id, down: o.down, out: o.out, seen: seconds(o.time ?? time), centre: place(o.centre),
      segments: Object.fromEntries([...o.segments].map(([part, { centre, position, rotation: r, velocity }]) =>
        [part, [place(centre), place(position), [r.x, r.y, r.z, r.w].map(seconds), place(velocity)]])) })) };
}

/** How he stands at a moment, kept for how a fall came: his centre and its speed, each sole and the part of a body lying nearest it, m. */
function footing({ body, minded }, time) {
  const { legs, senses } = body.commanded.view, lying = senses.others.filter(o => o.down || o.out);
  const place = ({ x, y, z }) => [x, y, z].map(seconds);
  return { at: seconds(time), chosen: minded.report.engagement?.phase ?? null, legs: legs.phase, centre: place(legs.centre), velocity: place(legs.velocity),
    facing: seconds(legs.facing), pace: [...legs.pace].map(seconds), actions: minded.report.actions?.map(({ action, limb, phase, stage }) => [action, limb, phase, stage]),
    soles: Object.fromEntries(Object.entries(legs.ends).map(([end, { middle }]) => {
      const near = lying.flatMap(o => [...o.segments].map(([part, { centre }]) => [seconds(Math.hypot(centre.x - middle.x, centre.z - middle.z)), part, seconds(centre.y), o.id, o.out]));
      return [end, { at: place(middle), near: near.sort((a, b) => a[0] - b[0])[0] ?? null }];
    })) };
}

/**
 * A step of a low kick, kept for how it ends: when, its stage, the centre's height, speed up and level, the support's height,
 * what the legs do and whose step it is, each sole's height and load, how high its toes point (1 straight up) and the body it
 * touches, and how far the swinging sole is from where its step asks it, level; then where the centre, each sole and the place
 * asked are over the ground, that place's height, how far out he is (`BalanceReading.unheld`), each of his parts against
 * another body's; and his facing, where each sole is asked to bear and the force asked there, the force the soles cannot give, and
 * each leg's hip, knee and ankle, bent forward, with the place and turn of his root, for the swing as it goes against its forecast;
 * and the life `foes` have left between them, and each part of his that something fixed pushes on, with how far up it pushes.
 */
function stroke({ body, minded }, time, foes) {
  const { balance, effectors, root } = body.commanded.view, kick = minded.report.actions?.find(({ action }) => action === "low-kick");
  // The way a foot's toes point, up: its +z axis turned as the root and it have turned.
  const toes = ({ rotation: q }) => {
    const r = root.rotation, x = 2 * (q.x * q.z + q.w * q.y), y = 2 * (q.y * q.z - q.w * q.x), z = 1 - 2 * (q.x * q.x + q.y * q.y);
    return 2 * (r.x * r.y + r.w * r.z) * x + (1 - 2 * (r.x * r.x + r.z * r.z)) * y + 2 * (r.y * r.z - r.w * r.x) * z;
  };
  const off = Math.min(...Object.values(balance.ends).map(({ middle }) => Math.hypot(middle.x - balance.swingPath.x, middle.z - balance.swingPath.z)));
  return kick && [seconds(time), kick.stage, ...[balance.centre.y, balance.velocity.y, Math.hypot(balance.velocity.x, balance.velocity.z), balance.support.y].map(seconds),
    balance.phase, balance.whose, ...Object.values(balance.ends).flatMap(({ middle, load }) => [seconds(middle.y), seconds(load)]),
    ...Object.keys(balance.ends).flatMap(end => [seconds(toes(effectors[end])), effectors[end].feedback?.contact?.target.body ?? null]), seconds(off),
    [balance.centre, ...Object.values(balance.ends).map(({ middle }) => middle), balance.swingPath].map(({ x, z }) => [seconds(x), seconds(z)]),
    seconds(balance.swingPath.y), balance.unheld === null ? null : seconds(balance.unheld), against(body.built),
    seconds(body.commanded.view.legs.facing), Object.values(balance.ends).map(({ asked: { at, force } }) => [at.x, at.z, force.x, force.y, force.z].map(seconds)),
    [balance.shortfall.force.x, balance.shortfall.force.z].map(seconds),
    ["left", "right"].map(side => ["hip", "knee", "ankle"].map(joint => seconds(body.commanded.view.angles[`${joint}.${side} flexion`] ?? 0))),
    [root.position.x, root.position.y, root.position.z, root.rotation.x, root.rotation.y, root.rotation.z, root.rotation.w].map(seconds),
    foes.reduce((sum, foe) => sum + foe.vitality, 0), propped(body.built)];
}

/** How a kick was begun: what he chose and every strike and walk on offer, each its worth and what its model said; how he stood and all lay. */
function launch({ body, minded }) {
  const { view } = body.commanded, { phase, offers } = minded.report.engagement ?? {};
  return { phase, offers: offers?.map(({ name, worth, terms }) => ({ name, worth, terms })), ...posed(view),
    soles: Object.fromEntries(Object.entries(view.legs.ends).map(([end, { middle: { x, y, z } }]) => [end, [x, y, z].map(seconds)])) };
}

/** A moment he is down: when, what gets him up and its stage, how he lies, how high, his root's place and turn, each of his parts
 * against another body's, and each that something fixed pushes on, with how far up it pushes; and, in a stage other than `last`'s,
 * how the others lay as it began. */
function rising({ body, minded }, time, last) {
  const { view } = body.commanded, { ground, root: { position: at, rotation: q } } = view;
  const { action = null, stage = null } = minded.report.actions?.[0] ?? {};
  return [seconds(time), action, stage, ground?.position ?? null, ground ? seconds(ground.height) : null,
    [at.x, at.y, at.z, q.x, q.y, q.z, q.w].map(seconds), against(body.built), propped(body.built),
    last?.[1] === action && last[2] === stage ? null : posed(view).others];
}

/** Each part of `built` against a part of another body, by both names. */
function against({ segments, physics }) {
  const parts = [...segments.values()], own = new Set(parts.map(({ body }) => body));
  return parts.flatMap(({ body, spec }) => physics.contactsOf(body, other => other !== null && !own.has(other))
    .map(({ other }) => [spec.name, other.pose.name]));
}

/** Each part of `built` that a fixed thing, the ground or a wall, pushed on this step, and how far up the push points (1 straight up). */
function propped({ segments, physics }) {
  return [...segments.values()].flatMap(({ body, spec }) => physics.contactsOf(body)
    .filter(({ fixed, impulse }) => fixed !== null && impulse > 0).map(({ normal }) => [spec.name, seconds(-normal[1])]));
}

/** How far a spot moves between two steps before it counts as another, m. */
const MOVED = .15;
/** How many of a run's places let go for another are kept, with how everything lay the step before and the step it was let go. */
const JUMPS = 12;
/** How near its spot a walk counts as there, m. */
const THERE = .15;

/**
 * Each walk to a low kick's spot beside a fallen foe, followed every step to its end: how far it had to go, first and last, straight
 * and by its way (`way`), and four times a second how long the way, how fast he goes and how fast his legs are asked, each of the
 * two along the way's first leg, and how far that leg is off his facing (`paces`), how
 * often and how far its spot moved, how long it was at it and what the kick still missed there, and what was chosen instead for what worth.
 */
function kickWalks() {
  const walks = [], jumps = [];
  let on = null, spot = null, from = null, before = null;
  return { walks, jumps, read(fighter, time, focus, fallen) {
    const { report, state } = fighter.minded, { phase, kind, offers } = report.engagement ?? {};
    const { view } = fighter.body.commanded, { request, failure } = state.mind.skills.navigation, { centre } = view.legs;
    const name = kind === "walk" && fallen && phase.includes("low-kick") ? phase : null;
    if (on && (name !== on.name || focus !== on.focus)) {
      const worth = one => offers?.find(o => o.name === one)?.worth ?? null;
      walks.push({ ...on, to: seconds(time), next: phase, foe: focus, worth: [worth(on.name), worth(phase)], down: fighter.body.down, fallen });
      on = null;
    }
    if (!name) return;
    const at = request?.kind === "place" ? request.points.at(-1) : null;
    const left = at && seconds(Math.hypot(at.x - centre.x, at.z - centre.z));
    // How long the way he is sent is, through its corners, m.
    const way = at && seconds(request.points.reduce(([sum, past], p) => [sum + Math.hypot(p.x - past.x, p.z - past.z), p], [0, centre])[0]);
    if (!on) {
      // `priced`: how long it was expected to take as it was chosen, s.
      on = { name, focus, from: seconds(time), priced: offers?.find(o => o.name === name)?.terms?.duration ?? null,
        far: null, left: null, way: [null, null], paces: [], moves: 0, moved: 0, refused: 0, there: 0, missing: {}, reads: [], dropped: [] };
      spot = from = null;
      // The step a walk is chosen, the navigator still has the request before it.
      return;
    }
    on.far ??= left;
    on.way = [on.way[0] ?? way, way];
    if (at && time >= on.from + on.paces.length / 4) {
      const { velocity: { x: vx, z: vz }, pace: [px, pz], facing } = view.legs, { x, z } = request.points[0];
      const leg = Math.hypot(x - centre.x, z - centre.z) || 1, dx = (x - centre.x) / leg, dz = (z - centre.z) / leg;
      const turned = Math.atan2(dx, dz) - facing;
      on.paces.push([way, Math.hypot(vx, vz), Math.hypot(px, pz), vx * dx + vz * dz, px * dx + pz * dz,
        Math.atan2(Math.sin(turned), Math.cos(turned))].map(seconds));
    }
    const by = at && spot ? Math.hypot(at.x - spot.x, at.z - spot.z) : 0;
    const kick = name.match(/foot\.\w+/)[0];
    const said = report.menu?.find(e => e.skill === "low-kick" && e.limb === kick && e.foe === focus)?.readiness;
    const foe = view.senses.others.find(o => o.id === focus);
    // What a held spot is dropped for (`besideLying`): its age, how far the kick's target and the foe have gone since, else the feet.
    const now = { time, at: said?.window?.at, part: said?.window?.strike?.segment, foe: foe && [foe.centre.x, foe.centre.z] };
    const gone = (a, b) => a && b ? seconds(Math.hypot(a[0] - b[0], a.at(-1) - b.at(-1))) : null;
    // The place it walks to, as its option holds it beside the fallen body (`HeldBeside`), let go for another or for none.
    if (jumps.length < JUMPS) {
      const places = state.mind.decision.options.flatMap(({ sides }) => sides ?? []);
      const near = ([x, z]) => at && Math.hypot(at.x - x, at.z - z) < .01;
      const kept = before && places[before.k].beside;
      if (kept && kept.held.made !== before.beside.held.made
        && !(kept.place.length && Math.hypot(kept.place[0] - before.beside.place[0], kept.place[1] - before.beside.place[1]) <= MOVED)) {
        jumps.push({ before, after: { at: seconds(time), beside: structuredClone(kept), window: said?.window,
          velocity: [view.legs.velocity.x, view.legs.velocity.z], heading: view.legs.facing, ...posed(view) } });
      }
      const k = places.findIndex(({ beside, focus: on }) => on === focus && beside.place.length && near(beside.place));
      before = k < 0 ? null : { at: seconds(time), name, focus, k, beside: structuredClone(places[k].beside), window: said?.window,
        velocity: [view.legs.velocity.x, view.legs.velocity.z], heading: view.legs.facing, ...posed(view) };
    }
    if (by > MOVED) {
      on.moves++;
      on.moved = seconds(on.moved + by);
      on.dropped.push([by, time - from.time, gone(from.at, now.at), gone(from.foe, now.foe)].map(n => n === null ? n : seconds(n)).concat(from.part ?? null, now.part ?? null, view.legs.phase));
    }
    if (by > .001 || !from) from = now;
    spot = at;
    on.left = left;
    if (failure) on.refused++;
    // At its spot, what its foot's kick is still out by, in steps: the first of its window's terms it misses, else what it says.
    if (left === null || left > THERE) return;
    const missed = !said ? "not on the menu" : said.kind !== "position" ? said.reason ?? said.kind
      : `${said.reason}, ${windowMiss(view, said.window, view.legs.facing) ?? "within its window"}`;
    on.there++;
    // How far ahead of him, along his heading, the kick's target is and the sole he would stand on, m.
    const ahead = (x, z) => (x - centre.x) * Math.sin(view.legs.facing) + (z - centre.z) * Math.cos(view.legs.facing);
    const sole = view.legs.ends[kick === "foot.left" ? "foot.right" : "foot.left"].middle;
    if (on.there % 30 === 1 && said?.window) on.reads.push([ahead(said.window.at[0], said.window.at[2]), ahead(sole.x, sole.z)].map(seconds)
      .concat(said.window.strike?.segment ?? null, view.legs.phase));
    // How he stands and the foe lies the first time he is there, so his place may be worked out again from it.
    if (on.there === 1 && said?.window && foe) {
      const place = ({ x, y, z }) => [x, y, z].map(seconds);
      on.pose = {
        window: said.window, facing: seconds(view.legs.facing), centre: place(centre), ground: seconds(view.legs.support.y), spot: [at.x, at.z].map(seconds),
        soles: Object.fromEntries(Object.entries(view.legs.ends).map(([end, { middle }]) => [end, place(middle)])),
        centreOfFoe: place(foe.centre),
        foe: Object.fromEntries([...foe.segments].map(([part, { centre, position, rotation: r }]) => [part, [place(centre), place(position), [r.x, r.y, r.z, r.w].map(seconds)]])),
      };
    }
    on.missing[missed] = (on.missing[missed] ?? 0) + 1;
  } };
}

/** A second of the walk out: when, where he is and how fast he goes, his facing, how far he has left and where he goes next, each of
 * his parts against another body's and each that something fixed pushes on; the way he asked the navigator to go, and what his legs do
 * about it: the pace asked of them, what they are at, where each sole is, how high and how loaded, and how far out his weight is. */
function leaving({ body, minded }, time) {
  const { legs: { centre, velocity, facing, pace, phase }, balance } = body.commanded.view;
  const { status, remaining, route } = minded.report.navigation ?? {}, { request } = minded.state.mind.skills.navigation;
  return [time, centre.x, centre.z, velocity.x, velocity.z, facing].map(seconds)
    .concat([status, remaining && seconds(remaining), route?.slice(0, 2).map(({ x, z }) => [seconds(x), seconds(z)]), against(body.built), propped(body.built)],
      [structuredClone(request), [...pace].map(seconds), phase, Object.values(balance.ends).map(({ middle: { x, y, z }, load }) => [x, y, z, load].map(seconds)),
        balance.unheld === null ? null : seconds(balance.unheld)]);
}

/**
 * What his Mind priced each strike at that was open to him where he stood, by its name, as last weighed since `take` was last called:
 * its foe and whether that foe lay, the life it deals and takes, how long it lasts, s, and what answered for each of the two lives.
 * It reads what each decision reported (`Engagement.offers`) and asks his Mind nothing, so it changes no play.
 */
function strikePrices() {
  let last = null, priced = {};
  return {
    read({ minded }, fallen) {
      const { offers, focus } = minded.report.engagement ?? {};
      if (!offers || offers === last) return;
      last = offers;
      for (const { name, kind, terms } of offers) if (kind === "strike" && terms)
        priced[name] = [focus, fallen(focus), ...[terms.dealt, terms.taken, terms.duration].map(seconds), terms.from.dealt.kind, terms.from.taken.kind];
    },
    take() {
      const said = priced;
      priced = {};
      return said;
    },
  };
}

/**
 * Each decision with a place beside a body lying to strike his foe from: when, the foe and what was chosen, where he stands, how he moves and faces,
 * the ground's height; each such place as his strike's option holds it (`HeldBeside`, `Spot`): which of his options it is and which of its two
 * sides, when it was read and picked, where it is and faces, how near it counts as there, and the way to it; each walk on offer, by its
 * name, its worth and seconds; each body lying, its parts'
 * places and turns, a hand's with its shape; and, on the first, the solids he senses, so the ways there may be worked out again.
 * It copies what the decision left and asks his Mind nothing, so it changes no play.
 */
function placesBeside() {
  const kept = [];
  let last = null;
  return { kept, read({ body, minded }) {
    const { offers, phase, focus } = minded.report.engagement ?? {};
    if (!offers || offers === last) return;
    last = offers;
    const { legs, senses, time } = body.commanded.view;
    const places = minded.state.mind.decision.options.flatMap((option, strike) => (option?.sides ?? []).map((held, side) => ({ ...held, strike, side })))
      .filter(held => held.focus === focus && held.spot?.by !== undefined)
      .map(({ strike, side, time: read, beside, spot: { x, z, face, near, route, by } }) => ({ strike, side, by, read: seconds(read), made: seconds(beside.held.made),
        at: [x, z, face, near].map(seconds), way: route.map(p => [seconds(p.x), seconds(p.z)]) }));
    if (!places.length) return;
    const place = ({ x, y, z }) => [x, y, z].map(seconds);
    kept.push({ at: seconds(time), focus, chosen: phase, centre: place(legs.centre), velocity: place(legs.velocity), facing: seconds(legs.facing),
      ground: seconds(legs.support.y), places,
      walks: offers.filter(({ kind, terms }) => kind === "walk" && terms).map(({ name, worth, terms }) => [name, seconds(worth), seconds(terms.duration)]),
      lying: senses.others.filter(o => o.down || o.out).map(o => [o.id,
        Object.fromEntries([...o.segments].map(([part, { position, rotation: r, configuration }]) =>
          [part, [...place(position), ...[r.x, r.y, r.z, r.w].map(seconds), ...configuration ? [configuration] : []]]))]),
      ...kept.length ? {} : { solids: structuredClone(senses.solids ?? []) } });
  } };
}

/**
 * Every step his feet take, for how far its path is bent aside round the foot that bears (`swingBowToRef`): when it began, whose it is
 * and which foot, what he was at; where the foot left the ground and where it was to land, each across the bearing sole toward the
 * foot's own side and along it, m, with how far from that sole's middle the path keeps, across and along; and each world step of it:
 * the bend asked, m, the acceleration asked of the foot, m/s², the most a leg is asked to press, N, how far the foot is off its path,
 * m, whether another body touches him, and how far out his weight is (`BalanceReading.unheld`). Beside them, each spell on his feet and each that another body touches him, from and to.
 * It reads what the last command left and works the bend out on feet of its own, so it changes no play.
 */
export function swingSteps(built) {
  const feet = footStatesOf(built), spare = feet[0].middle.clone(), bow = { aside: [0, 0], at: 0 };
  const steps = [], up = [], touched = [];
  let on = null, of = null;
  const spell = (kept, time, dt) => {
    const last = kept.at(-1);
    if (last && time - last[1] < 1.5 * dt) last[1] = seconds(time);
    else kept.push([seconds(time), seconds(time)]);
  };
  return { steps, up, touched, read({ body, minded }, time, dt) {
    const { step: { underway }, feet: memories, reading } = minded.state.mind.layers.motor.balance;
    const touching = against(built).length > 0;
    if (touching) spell(touched, time, dt);
    if (body.down) return void (on = null);
    spell(up, time, dt);
    if (underway.phase !== "swing" || !underway.lifted) return void (on = null);
    const { swing, whose } = underway, k = feet.findIndex(({ name }) => name === swing.foot), foot = feet[k], bearer = feet[1 - k];
    readSupport(feet, feet, spare);
    const { left } = memories[k], { front, heel } = bearer.ends;
    const reach = clearAlong(bearer, foot, BALANCE_STEP.clearance), clear = clearAcross(foot, BALANCE_STEP.clearance);
    // The way the bearing sole points, and across it to the foot's own side.
    const ax = front.middle.x - heel.middle.x, az = front.middle.z - heel.middle.z, long = Math.hypot(ax, az), sign = foot.side === "right" ? 1 : -1;
    const side = [sign * az / long, -sign * ax / long];
    swingBowToRef(left, swing.to, bearer.middle, front.middle, heel.middle, reach, clear, side, bow);
    const about = (x, z) => {
      const dx = x - bearer.middle.x, dz = z - bearer.middle.z;
      return [dx * side[0] + dz * side[1], (dx * ax + dz * az) / long].map(seconds);
    };
    if (!on || of !== foot.name || underway.time < on.time) {
      steps.push(on = { at: seconds(time), whose, foot: foot.name, doing: minded.report.engagement?.phase ?? null, seconds: seconds(swing.seconds),
        from: about(left.x, left.z), to: about(...swing.to), box: [seconds(clear), seconds(reach)], time: 0, ticks: [] });
      of = foot.name;
    }
    on.time = underway.time;
    on.ticks.push([Math.hypot(...bow.aside), Math.hypot(reading.swingAsk.x, reading.swingAsk.y, reading.swingAsk.z),
      Math.max(...Object.values(reading.ends).map(({ asked }) => asked.force.y)),
      Math.hypot(foot.middle.x - reading.swingPath.x, foot.middle.z - reading.swingPath.z), +touching, reading.unheld ?? 0].map(seconds));
  } };
}

/** One observation per simulated second; its `foes`, whether each living one is down and how far off, m. Damage intervals below are read on every step. */
function observation(fighter, time, target) {
  const report = fighter.minded.report;
  const current = report.engagement;
  return {
    at: seconds(time), down: fighter.body.down, focus: current?.focus, chosen: current?.phase,
    navigation: report.navigation?.status, actions: report.actions?.map(a => a.action),
    offers: current?.offers?.filter(o => o.kind === "walk" || o.kind === "strike").map(o => o.name),
    strikes: report.menu?.filter(e => e.foe === (target ?? current?.focus)).map(e => [e.skill, e.limb, e.readiness.kind]),
    refused: report.navigation?.status === "unreachable"
      ? refused(fighter.minded.state.mind.skills.navigation, fighter.body.commanded.view) : undefined,
    crowded: !fighter.body.down && current?.kind === "hold" ? crowded(fighter.body.commanded.view, target ?? current?.focus,
      Math.max(bodyClearance(fighter.body.built.spec), fighter.minded.state.mind.skills.navigation.reach?.radius ?? 0)) : undefined,
    lying: fighter.body.down ? lying(fighter.body.commanded.view, current?.offers, fighter.minded.state.mind.decision.options) : undefined,
  };
}

async function dungeon({ seed, cover, single, mind, skills, party, fakes, places, swings }) {
  const layout = referenceChamber(seed);
  if (single) layout.spawns = [layout.spawns[2]];
  // Isolate the sight line across the sarcophagus with a stationary opponent.
  if (cover) {
    layout.start = { x: 12.8, z: 5.65 };
    layout.spawns = [{ x: 12.8, z: 7.55 }];
  }
  const fake = fakes && faked(fakes, () => run);
  const run = createDungeonRun({ engine: await loadEngine(DEFAULT_ENGINE), layout, seed,
    ...mind && { mind: actor => actor.id === "hero" ? mind : null },
    ...skills && { skills: actor => actor.id === "hero" ? skills : null },
    ...cover && { enemies: null, party: TARGET }, ...party && { party }, ...fake && { onBlow: fake.blow } });
  if (run.refused) throw new Error(run.refused);
  try {
    const { hero, enemies } = run, door = layout.doors[layout.battle.exitDoor];
    const life = enemies.map(e => e.vitality), gaps = [], observations = [], kicks = kickWalks(), prices = strikePrices();
    const beside = places ? placesBeside() : null, walked = swings ? swingSteps(hero.fighter.body.built) : null;
    let last = 0, longest = 0, killed = null, opened = null, early = false;
    // Each second of his walk out, on his feet once every foe is dead; and how everything lies the first time five of them take him nowhere.
    const out = [];
    let halted = null;
    // How everything lies the first time he holds three seconds on end by a fallen target with every kick refused.
    let idle = 0, stuck = null;
    // Each time he goes down: when, for how long, what he had chosen last on his feet, and ten times a second how he gets up. Down again
    // within `UP`, he had not risen.
    const falls = [];
    let doing = null, fell = false, trace = [];
    const strokes = [], launches = [];
    let kicking = false;
    const interval = end => {
      longest = Math.max(longest, end - last);
      if (end - last > 10) gaps.push([seconds(last), seconds(end)]);
    };
    while (run.status === "playing" && run.clock < (cover ? 20 : WATCHED)) {
      fake?.step();
      run.step();
      const time = run.clock;
      const stepped = hero.fighter.body.down ? null : stroke(hero.fighter, time, enemies);
      if (stepped && !kicking) {
        strokes.push([]);
        launches.push(launch(hero.fighter));
      }
      if (stepped) strokes.at(-1).push(stepped);
      kicking = !!stepped;
      if (hero.fighter.body.down) {
        const spell = falls.at(-1);
        if (!fell && !(spell && time - spell.at - spell.down < UP)) falls.push({ at: seconds(time), doing, down: 0, trace, rise: [] });
        const { at, rise } = falls.at(-1);
        falls.at(-1).down = seconds(time - at);
        if (!rise.length || time >= rise.at(-1)[0] + .1) rise.push(rising(hero.fighter, time, rise.at(-1)));
        trace = [];
      } else {
        doing = hero.fighter.minded.report.engagement?.phase ?? null;
        if (!trace.length || time >= trace.at(-1).at + .1) trace = [...trace.slice(-19), footing(hero.fighter, time)];
      }
      fell = hero.fighter.body.down;
      kicks.read(hero.fighter, time, hero.target?.id, hero.target?.fighter?.body.down);
      beside?.read(hero.fighter);
      walked?.read(hero.fighter, time, run.world.dt);
      prices.read(hero.fighter, id => enemies.find(e => e.id === id)?.fighter.body.down ?? null);
      if (enemies.some((e, i) => e.vitality < life[i])) {
        interval(time);
        last = time;
        enemies.forEach((e, i) => { life[i] = e.vitality; });
      }
      if (killed === null && enemies.every(e => !e.alive)) killed = time;
      if (door.open && opened === null) {
        opened = time;
        early = killed === null;
      }
      if (time >= observations.length) {
        const target = hero.target ?? (cover ? enemies[0] : null);
        observations.push({ ...observation(hero.fighter, time, target?.id), target: target?.id, fallen: target?.fighter?.body.down,
          blocked: target && !clearSegment(layout, hero.feet(), target.feet(), 0, true), life: [...life], own: hero.vitality, priced: prices.take(),
          // What his Mind expects of each foe a second, in the enemies' order: the life it deals and the life it takes; null for one not weighed.
          prospects: enemies.map(e => {
            const said = hero.fighter.minded.report.prospects?.find(one => one.foe === e.id);
            return said ? [seconds(said.dealt), seconds(said.taken)] : null;
          }),
          foes: enemies.map(e => e.alive ? [e.fighter.body.down, seconds(Math.hypot(e.feet().x - hero.feet().x, e.feet().z - hero.feet().z))] : null) });
        const { chosen, down, fallen, strikes } = observations.at(-1);
        idle = chosen === "hold" && !down && fallen && strikes?.every(([, , said]) => said === "blocked") ? idle + 1 : 0;
        if (killed !== null && !down) {
          out.push(leaving(hero.fighter, time));
          const [, x, z] = out.at(-1), past = out.at(-6);
          if (past && Math.hypot(x - past[1], z - past[2]) < .3) halted ??= posed(hero.fighter.body.commanded.view);
        }
        if (idle === 3) stuck ??= { on: target.id, ...posed(hero.fighter.body.commanded.view) };
      }
    }
    if (killed === null) interval(run.clock);
    return { observations, result: {
      status: run.status === "playing" ? "incomplete" : run.status, observed: seconds(run.clock),
      kills: enemies.filter(e => !e.alive).length, hero: hero.vitality, enemies: life,
      lastKill: killed === null ? null : seconds(killed), door: opened === null ? null : seconds(opened),
      early, exit: run.status === "won" ? seconds(run.clock) : null, longest: seconds(longest), gaps, falls, strokes, launches, stuck, out, halted, kickWalks: kicks.walks, jumps: kicks.jumps,
      ...fake && { faked: fake.did }, ...beside && { places: beside.kept }, ...walked && { swings: { steps: walked.steps, up: walked.up, touched: walked.touched } },
    } };
  } finally { run.dispose(); }
}

/** How far apart a run is saved, how long it is played on beside a run loaded from the save, and how often the two are compared, s. */
const SAVED = { every: 10, on: 5, read: .25 };

/** The first `most` places where two saved states differ, each its path and the two values. */
function differing(one, two, most = 8) {
  const found = [], seen = new Set();
  const walk = (a, b, path) => {
    if (found.length >= most || Object.is(a, b)) return;
    if (a === null || b === null || typeof a !== "object" || typeof b !== "object") return void found.push([path, a, b].map(x => typeof x === "object" && x ? "an object" : x));
    if (seen.has(a)) return;
    seen.add(a);
    if (a instanceof Map && b instanceof Map) { [a, b] = [Object.fromEntries(a), Object.fromEntries(b)]; }
    if (a instanceof Set && b instanceof Set) { [a, b] = [[...a], [...b]]; }
    for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) walk(a[key], b[key], `${path}.${key}`);
  };
  walk(one, two, "state");
  return found;
}

/**
 * Whether a start plays on from a save as it did: every `SAVED.every` s it is saved as a file would hold it, a new run is loaded from
 * that, and the two are stepped side by side. Of each save: what stood and lay in it, its size, what the new run took to build and
 * load, and the first moment the two differ, how long after the save and where, or null.
 */
async function resumed({ seed, mind, skills, party }) {
  const enter = async () => {
    const run = createDungeonRun({ engine: await loadEngine(DEFAULT_ENGINE), layout: referenceChamber(seed), seed,
      ...mind && { mind: actor => actor.id === "hero" ? mind : null }, ...skills && { skills: actor => actor.id === "hero" ? skills : null }, ...party && { party } });
    if (run.refused) throw new Error(run.refused);
    return run;
  };
  const run = await enter(), saves = [], steps = s => Math.round(s / run.world.dt);
  try {
    while (run.status === "playing" && run.clock < WATCHED) {
      run.step(steps(SAVED.every) - (saves.length ? steps(SAVED.on) : 0));
      if (run.status !== "playing") break;
      const from = run.clock, bytes = gzipSync(serialize(run.save()));
      const held = run.actors.map(({ id, fighter, outAt }) => [id, fighter?.body.level ?? null, fighter?.body.down ?? null, outAt !== null]);
      const began = performance.now(), again = await enter();
      try {
        again.load(deserialize(gunzipSync(bytes)));
        const took = performance.now() - began;
        let parted = null;
        for (let k = 0; !parted; k++) {
          const [a, b] = [run.save(), again.save()], places = differing(a.state, b.state), physics = Buffer.compare(a.physics, b.physics) === 0;
          if (places.length || !physics) parted = { after: seconds(run.clock - from), physics, places };
          if (run.clock - from >= SAVED.on - 1e-6 || run.status !== "playing") break;
          // Side by side at once, after one step, then every `SAVED.read` s.
          for (let n = k === 0 ? 1 : k === 1 ? steps(SAVED.read) - 1 : steps(SAVED.read); n > 0; n--) { run.step(); again.step(); }
        }
        saves.push({ at: seconds(from), held, doors: run.map.doors.filter(door => door.open).length, bytes: bytes.length, ms: Math.round(took), played: seconds(run.clock - from), parted });
        if (parted) run.step(Math.max(0, steps(SAVED.on) - steps(run.clock - from)));
      } finally { again.dispose(); }
    }
    return { observations: [], result: { status: run.status, observed: seconds(run.clock), hero: run.hero.vitality, saves } };
  } finally { run.dispose(); }
}

/** The orders that name his foe and nothing else, step after step. */
const AT_HIM = { kind: "beats", beats: [{ seconds: 1, move: { kind: "strike" } }] };

/** The same open Arena fight with the Warrior left free or given just the opponent's id. */
async function arena({ right, gap, command, mind }) {
  const { duel, world, dispose } = await buildBout({ left: "man", right, gap,
    loadouts: { left: EMPTY_LOADOUT, right: EMPTY_LOADOUT },
    ...mind && { minds: { left: mind, right: defaultMind(right, EMPTY_LOADOUT) } },
    ...command && { scripts: { left: AT_HIM } } });
  try {
    const observations = [];
    while (!duel.verdict) {
      world.step();
      if (duel.clock >= observations.length) observations.push(observation(duel.duelists.left, duel.clock, "right"));
    }
    const { winner, time, ending } = duel.verdict;
    return { observations, result: { winner, time, ending, life: [duel.life("left"), duel.life("right")] } };
  } finally { dispose(); }
}

if (isMainThread) {
  const [, , set, tree, said, folder] = process.argv, asked = JSON.parse(said ?? "{}");
  const { mind = null, skills = null, party = null, changes = null, places = false, swings = false } = asked;
  // What each place of the set plays, by the names of the changes on there (`mixed.mjs`).
  const mixed = changes && mixes({ mind, skills, party }, changes), played = new Map(mixed?.map(({ on, ...made }) => [on, made])), rows = [];
  const jobs = set === "saves" ? [1201, 1202].map(seed => ({ seed, resumed: true })) : set === "arena" ? ["skeleton", "man"].flatMap(right => [3, 5].flatMap(gap =>
    [false, true].map(command => ({ right, gap, command }))))
    : set === "cover" ? [{ seed: STARTS.diagnosis[0], cover: true }]
    : set === "single" ? STARTS.diagnosis.map(seed => ({ seed, single: true }))
    // A set is one of the named ones, or the seeds of some starts to look into, `1112,1147`.
    : (STARTS[set] ?? set.split(",").map(Number)).map((seed, place) => ({ seed, ...mixed && { on: mixed[place % mixed.length].on } }));
  /** What `job` came to, said to the log. */
  const tell = ({ result, observations }, job) => {
    for (const row of observations) console.log(JSON.stringify({ ...job, ...row }));
    console.log(JSON.stringify({ result, ...job }));
    const won = result.status === "won";
    if (result.falls) rows.push({ on: job.on ?? [], won: Number(won), seconds: result.exit ?? WATCHED, falls: result.falls.length, unbroken: Number(won && !result.gaps.length) });
  };
  const kept = folder ? await keptStarts(folder, asked, jobs) : new Map();
  if (kept.size) console.log(JSON.stringify({ kept: [...kept].map(([job, { log }]) => ({ log, ...job })) }));
  for (const [job, answer] of kept) tell(answer, job);
  await workerJobs(jobs.filter(job => !kept.has(job)), {
    lanes: defaultLanes(), create: signal => simulationWorker(new URL(import.meta.url), { signal, workerData: { tree } }),
    message: (job, id) => ({ job: { ...job, mind, skills, party, ...played.get(job.on), places, swings }, id }),
    result: (answer, job) => {
      if (answer.error) throw new Error(answer.error);
      tell(answer, job);
    },
  });
  if (rows.length) console.log(JSON.stringify({ read: readMixed((changes ?? []).map(({ name }) => name), rows) }));
} else {
  parentPort.on("message", async ({ job, id }) => {
    try { parentPort.postMessage({ id, ...await (job.right ? arena : job.resumed ? resumed : dungeon)(job) }); }
    catch (error) { parentPort.postMessage({ id, error: error.stack }); }
  });
}
