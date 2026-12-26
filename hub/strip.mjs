/**
 * **A strip of a bout about a moment** (`hub/server.mjs` starts it, `POST /strips`): the bout of two
 * fighters `gap` m apart (`builtBout`: the one its link plays), played to `to` s and drawn from
 * the side every `every` s from `from` s (`research/look-image.mjs`), the left body blue and the
 * right red, for whoever is asked what a moment of a bout looks like (a fall, a foe lying). Read
 * as JSON on stdin, `{ left, right, gap, about, from, to, every, scale, out }`: `left` and `right`
 * each a `Configuration`; `about`, what each panel is drawn about, `left` or `right` (that body's
 * centre, the other in the panel within about 1.3 m of it) or `both` (the point between them, both
 * in it within about 2.6 m of each other); `scale`, px a metre, a whole body where not given
 * (`stripPng`), and closer for a foot meeting the ground: 300 shows 0.9 m across and 0.8 m up,
 * the knees down; `out`, the folder its files go in.
 *
 * It is drawn along the line from one body to the other as the first panel stood, so the two are
 * side by side in it and one walking round the other is seen to pass in front or behind; each
 * body's left foot green and its right orange, a mark standing up from each toe, and the ground
 * marked every `TICK` along the line, so a foot sliding shows beside one planted. It writes
 * `strip.png` and `strip.json`: each panel's time, how far apart the two bodies' centres were, and
 * each side's being down, its speed over the ground (m/s), the way its pelvis faced (rad, as a
 * heading is counted), which of its feet the ground bore (`FootReading.touching`), how it carried
 * itself (`carriageOf`: its height, its lean, its hips, knees and ankles), its ground position,
 * the technique and stage active on the ground, what its Mind
 * was running and what it weighed at its last decision
 * (`Engagement.offers`: each offer's name, its worth, and the seconds, the life dealt and taken and
 * the range it was priced to leave the body at, where it has terms), and the blows that wounded
 * since the panel before (`blows`: when, which side was struck, on what segment, whether it was
 * down, by what of the other's, what the other's Mind was running, the share of its full life it
 * took, and an impact's energy, J, and closing speed, m/s). It prints `{ strip, facts, panels }`.
 *
 * **Or of a trial of a lone body** (`{ trial, along, from, to, every, scale, out }`; `trial` as `loneTrial` reads it, `hub/lone.mjs`):
 * drawn about that body, blue, what lies by it red, along `along` degrees from forward (+z) toward +x,
 * its times s into the trial. Each panel's facts are that body's, and where its centre stood (`at`).
 */
import "../tests/harness/preload-data.mjs";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { SIDES } from "../src/game/arena/duel.ts";
import { CONTEXT } from "../src/app/node/context.ts";
import { lifeTaken } from "../src/combat/blows.ts";
import { bodyShape, drawBodies, stripPng } from "../research/look-image.mjs";
import { builtBout } from "./bout.mjs";
import { builtLone, loneTrial } from "./lone.mjs";

/** The most panels a strip has: more are too small to read. */
export const PANELS = 16;
const COLOURS = [[60, 110, 210], [205, 70, 60]];
/** Each body's feet, left and right, so a reader tells them apart: green and orange. */
const FEET = { left: [40, 150, 70], right: [235, 140, 20] };
/** A mark on the ground every so far along the strip's line, m, so a foot sliding is told from one planted; and how high a toe's mark stands, m. */
const TICK = 0.1, TOE = 0.04;
const r = (x) => +x.toFixed(4);
/**
 * `shape` (`bodyShape`) of a body built to `spec` with each foot it stands on in its own colour
 * (`FEET`, by its side) and a mark standing up from its toe end, so which way it points shows.
 */
const feetMarked = (shape, spec) => {
  const feet = new Map((spec.ends ?? []).filter((end) => end.kind === "foot").map((end) => [end.segment, end.name.endsWith("left") ? FEET.left : FEET.right]));
  return shape.map((one) => !feet.has(one.name) ? one : { ...one, capsules: one.capsules.flatMap((c) => [{ ...c, colour: feet.get(one.name) },
    { a: c.b, b: [c.b[0], c.b[1] + TOE, c.b[2]], r: c.r / 2, colour: feet.get(one.name) }]) });
};
/** The ground's marks about `origin` along `heading` (`drawBodies`' panel plane), every `TICK` m within `reach` m of it, every fifth white and thicker, so a fast foot's slide is not taken for a tick's step. */
const ticks = (origin, heading, reach = 3) => {
  const at = origin[0] * heading[0] + origin[1] * heading[1], first = Math.ceil((at - reach) / TICK);
  return Array.from({ length: Math.round(2 * reach / TICK) + 1 }, (_, k) => first + k).map((n) => ({ x: n * TICK - at, major: n % 5 === 0 }))
    .map(({ x, major }) => ({ a: [x, -0.05, 0], b: [x, -0.01, 0], r: major ? 0.008 : 0.004, colour: major ? [255, 255, 255] : [190, 185, 170] }));
};
/** What a Mind weighed at its last decision, in brief (`Offer`); none for a Mind that says no offers. */
const offersOf = (one) => (one.minded?.report?.engagement?.offers ?? []).map(({ name, worth, terms }) =>
  ({ name, worth: r(worth), ...(terms ? { seconds: r(terms.duration), dealt: r(terms.dealt), taken: r(terms.taken), range: r(terms.exit.range), down: r(terms.exit.down) } : {}) }));
/** The legs' freedoms a strip's facts give, each by its channel (`channelName`): how a body carries itself on them. */
const LEG_FREEDOMS = /^(hip|knee|ankle)\.(left|right) (flexion|dorsiflexion)$/;
/**
 * How `one` goes and carries itself: its centre's speed over the ground, the way its pelvis faces,
 * the feet the ground bears; its centre's height over its soles' middle and how far under the
 * height it stands at in the reference pose (`BodyView.standing`), m; its lean, the head's line
 * from the soles' middle off upright the way the pelvis faces, rad, forward positive; and the
 * flexion of its hips, knees and ankles, rad.
 */
const carriageOf = (one) => {
  const view = one.body.commanded.view, { velocity, facing, ends = {}, centre, support } = view.balance, height = centre.y - support.y;
  const ahead = (view.head.x - support.x) * Math.sin(facing) + (view.head.z - support.z) * Math.cos(facing);
  return { speed: r(Math.hypot(velocity.x, velocity.z)), facing: r(facing), feet: Object.keys(ends).filter((end) => ends[end].touching),
    height: r(height), ...(view.standing === null ? {} : { under: r(view.standing - height) }), lean: r(Math.atan2(ahead, view.head.y - support.y)),
    legs: Object.fromEntries(Object.entries(view.angles).filter(([name]) => LEG_FREEDOMS.test(name)).map(([name, angle]) => [name, r(angle)])) };
};

/** A posture at this step and the one held long enough to settle. Read an action
 * through the Mind's kit as the fall drill does, so its engagement can stay generic. */
const groundOf = one => {
  const ground = one.body.commanded.view.ground, report = one.minded?.report;
  const action = report?.actions?.find(a => report.kit?.some(entry =>
    entry.action === a.action && Object.hasOwn(CONTEXT.techniques, entry.kind)));
  return { raw: ground?.raw ?? null, position: ground?.position ?? null, settled: ground?.settled ?? false,
    action: action?.action ?? null, stage: action?.stage ?? null };
};

/** What a strip's facts say of `one` in a panel. */
const factsOf = (one) => ({ down: one.body.commanded.view.down, ...carriageOf(one), ground: groundOf(one), doing: one.minded?.report?.engagement?.phase ?? null, offers: offersOf(one) });

/** A body in its colour, as a panel draws it. */
const drawnOf = (built, colour) => ({ built, shape: feetMarked(bodyShape(built.spec), built.spec), colour });

/** A bout's scene: its two bodies, seen along the line between them as the first panel stands. */
async function boutScene({ left, right, gap, about }) {
  if (!["left", "right", "both"].includes(about)) throw new Error(`about: left, right or both, not ${about}`);
  const { world, duel, dispose } = await builtBout(left, right, gap);
  const cast = SIDES.map((side) => duel.duelists[side]);
  let read = 0, wounds = [];
  return {
    shapes: cast.map((one, k) => drawnOf(one.built, COLOURS[k])),
    header: { gap, about, colours: { left: "blue", right: "red" } },
    dispose,
    clock: () => duel.clock,
    over: () => duel.verdict !== null,
    ended: () => duel.verdict ? { time: duel.verdict.time, ending: duel.verdict.ending } : null,
    /** A step of the bout, the blows that wounded in it kept: each side wounded its own line. */
    step() {
      world.step();
      for (; read < duel.blows.length; read++) { const blow = duel.blows[read]; blow.sides.forEach((struck, k) => {
        const by = blow.sides[1 - k], s = cast.findIndex((one) => one.id === struck.fighter);
        if (lifeTaken(struck) > 0) wounds.push({ time: +blow.time.toFixed(2), struck: SIDES[s], on: struck.segment, down: cast[s].body.commanded.view.down, by: by.item ?? by.segment,
          doing: cast[1 - s].minded?.report?.engagement?.phase ?? null, life: r(lifeTaken(struck) / cast[s].pool.total), ...(blow.kind === "impact" ? { joules: +blow.energy.toFixed(1), closing: +blow.closing.toFixed(2) } : {}) });
      }); }
    },
    panel() {
      const [a, b] = cast.map((one) => one.body.commanded.view.balance.centre), apart = Math.hypot(b.x - a.x, b.z - a.z);
      const blows = wounds;
      wounds = [];
      return {
        along: apart > 1e-6 ? [(b.x - a.x) / apart, (b.z - a.z) / apart] : [1, 0],
        origin: about === "left" ? [a.x, a.z] : about === "right" ? [b.x, b.z] : [(a.x + b.x) / 2, (a.z + b.z) / 2],
        facts: { apart: +apart.toFixed(2), blows, ...Object.fromEntries(SIDES.map((side, s) => [side, factsOf(cast[s])])) },
      };
    },
  };
}

/** A lone trial's scene: its body and what lies by it, about its body, seen along `along` degrees from its trial's forward. */
async function loneScene({ trial, along }) {
  const { world, seconds, refused } = loneTrial(trial);
  if (refused) throw new Error(refused);
  const built = await builtLone(world), { body, lying } = built, clock = () => built.world.time;
  const way = along * Math.PI / 180;
  return {
    shapes: [drawnOf(body.built, COLOURS[0]), ...(lying ? [drawnOf(lying, COLOURS[1])] : [])],
    header: { trial, along, colours: { body: "blue", ...(lying ? { lying: "red" } : {}) } },
    dispose: () => built.dispose(),
    clock,
    over: () => clock() >= seconds,
    ended: () => null,
    step: () => built.world.step(),
    panel() {
      const { centre } = body.body.commanded.view.balance;
      return { along: [Math.sin(way), Math.cos(way)], origin: [centre.x, centre.z], facts: { at: [r(centre.x), r(centre.z)], body: factsOf(body) } };
    },
  };
}

const chunks = [];
for await (const chunk of process.stdin) chunks.push(chunk);
const asked = JSON.parse(Buffer.concat(chunks).toString("utf8")), { from, to, every, scale, out } = asked;
if (scale !== undefined && !(scale > 0)) throw new Error(`scale: px a metre, more than 0, not ${scale}`);
const count = Math.floor((to - from) / every + 1e-9) + 1;
if (!(from >= 0 && to > from && every > 0) || count > PANELS) throw new Error(`a strip is from, to and every, s, of at most ${PANELS} panels: ${from}, ${to}, ${every} is ${count}`);

const scene = asked.trial ? await loneScene(asked) : await boutScene(asked);
try {
  const panels = [], frames = [];
  let heading = null;
  for (let k = 0; k < count && !scene.over(); k++) {
    while (!scene.over() && scene.clock() < from + k * every) scene.step();
    const { along, origin, facts } = scene.panel();
    heading ??= along;
    panels.push([...ticks(origin, heading), ...drawBodies(scene.shapes, { origin, heading })]);
    frames.push({ time: +scene.clock().toFixed(2), ...facts });
  }
  mkdirSync(out, { recursive: true });
  const strip = join(out, "strip.png"), facts = join(out, "strip.json");
  writeFileSync(strip, stripPng(panels, scale));
  writeFileSync(facts, JSON.stringify({ ...scene.header, ended: scene.ended(), frames }, null, 1) + "\n");
  console.log(JSON.stringify({ strip, facts, panels: panels.length }));
} finally { scene.dispose(); }
