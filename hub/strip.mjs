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
 * side by side in it and one walking round the other is seen to pass in front or behind. It writes
 * `strip.png` and `strip.json`: each panel's time, how far apart the two bodies' centres were, and
 * each side's being down, its speed over the ground (m/s) and the way its pelvis faced (rad, as a
 * heading is counted), which of its feet the ground bore (`StanceEnd.touching`), what its Mind
 * was running and what it weighed at its last decision
 * (`Engagement.offers`: each offer's name, its worth, and the seconds, the life dealt and taken and
 * the range it was priced to leave the body at, where it has terms), and the blows that wounded
 * since the panel before (`blows`: when, which side was struck, on what segment, whether it was
 * down, by what of the other's, what the other's Mind was running, the share of its full life it
 * took, and an impact's energy, J, and closing speed, m/s). It prints `{ strip, facts, panels }`.
 */
import "../tests/harness/preload-data.mjs";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { SIDES } from "../src/game/arena/duel.ts";
import { lifeTaken } from "../src/combat/blows.ts";
import { bodyShape, drawBodies, stripPng } from "../research/look-image.mjs";
import { builtBout } from "./bout.mjs";

/** The most panels a strip has: more are too small to read. */
export const PANELS = 16;
const COLOURS = [[60, 110, 210], [205, 70, 60]];
const r = (x) => +x.toFixed(4);
/** What a Mind weighed at its last decision, in brief (`Offer`); none for a Mind that says no offers. */
const offersOf = (one) => (one.minded?.report?.engagement?.offers ?? []).map(({ name, worth, terms }) =>
  ({ name, worth: r(worth), ...(terms ? { seconds: r(terms.duration), dealt: r(terms.dealt), taken: r(terms.taken), range: r(terms.exit.range), down: r(terms.exit.down) } : {}) }));
/** How `one` goes: its centre's speed over the ground, the way its pelvis faces, and the feet the ground bears. */
const carriageOf = (one) => {
  const { velocity, facing, ends = {} } = one.body.view.stance;
  return { speed: r(Math.hypot(velocity.x, velocity.z)), facing: r(facing), feet: Object.keys(ends).filter((end) => ends[end].touching) };
};

const chunks = [];
for await (const chunk of process.stdin) chunks.push(chunk);
const { left, right, gap, about, from, to, every, scale, out } = JSON.parse(Buffer.concat(chunks).toString("utf8"));
if (scale !== undefined && !(scale > 0)) throw new Error(`scale: px a metre, more than 0, not ${scale}`);
const count = Math.floor((to - from) / every + 1e-9) + 1;
if (!(from >= 0 && to > from && every > 0) || count > PANELS) throw new Error(`a strip is from, to and every, s, of at most ${PANELS} panels: ${from}, ${to}, ${every} is ${count}`);
if (!["left", "right", "both"].includes(about)) throw new Error(`about: left, right or both, not ${about}`);

const { world, duel, dispose } = await builtBout(left, right, gap);
try {
  const cast = SIDES.map((side) => duel.duelists[side]), shapes = cast.map((one, k) => ({ built: one.built, shape: bodyShape(one.built.spec), colour: COLOURS[k] }));
  const panels = [], frames = [];
  let heading = null, read = 0, wounds = [];
  /** A step of the bout, the blows that wounded in it kept: each side wounded its own line. */
  const step = () => {
    world.step();
    for (; read < duel.blows.length; read++) { const blow = duel.blows[read]; blow.sides.forEach((struck, k) => {
      const by = blow.sides[1 - k], s = cast.findIndex((one) => one.id === struck.fighter);
      if (lifeTaken(struck) > 0) wounds.push({ time: +blow.time.toFixed(2), struck: SIDES[s], on: struck.segment, down: cast[s].body.view.down, by: by.item ?? by.segment,
        doing: cast[1 - s].minded?.report?.engagement?.phase ?? null, life: r(lifeTaken(struck) / cast[s].pool.total), ...(blow.kind === "impact" ? { joules: +blow.energy.toFixed(1), closing: +blow.closing.toFixed(2) } : {}) });
    }); }
  };
  for (let k = 0; k < count && !duel.verdict; k++) {
    while (!duel.verdict && duel.clock < from + k * every) step();
    const [a, b] = cast.map((one) => one.body.view.stance.centre), apart = Math.hypot(b.x - a.x, b.z - a.z);
    heading ??= apart > 1e-6 ? [(b.x - a.x) / apart, (b.z - a.z) / apart] : [1, 0];
    const origin = about === "left" ? [a.x, a.z] : about === "right" ? [b.x, b.z] : [(a.x + b.x) / 2, (a.z + b.z) / 2];
    panels.push(drawBodies(shapes, { origin, heading }));
    frames.push({ time: +duel.clock.toFixed(2), apart: +apart.toFixed(2), blows: wounds,
      ...Object.fromEntries(SIDES.map((side, s) => [side, { down: cast[s].body.view.down, ...carriageOf(cast[s]), doing: cast[s].minded?.report?.engagement?.phase ?? null, offers: offersOf(cast[s]) }])) });
    wounds = [];
  }
  mkdirSync(out, { recursive: true });
  const strip = join(out, "strip.png"), facts = join(out, "strip.json");
  writeFileSync(strip, stripPng(panels, scale));
  writeFileSync(facts, JSON.stringify({ gap, about, colours: { left: "blue", right: "red" }, ended: duel.verdict ? { time: duel.verdict.time, ending: duel.verdict.ending } : null, frames }, null, 1) + "\n");
  console.log(JSON.stringify({ strip, facts, panels: panels.length }));
} finally { dispose(); }
