/**
 * **Skills faked mended** (`changes: [{ name, fakes }]` of `POST /tasks/rootbound`): what a Crypt run gives if his body did better,
 * by forces and wounds from outside it, crudely. His Mind and his skills know nothing of them. It comes out once read.
 *
 * - `upright`: on his feet he is held up whenever he would fall.
 * - `up`: down for 1 s, he is lifted, to be on his feet within 2.
 * - `pace`: from a stand he is pushed up to the walk's pace in .5 s, and to a stand again as fast.
 * - `kick`: a low kick's blow on a foe that is down takes its life again.
 * - `trunk`: a low kick that meets a foe that is down takes at least what one that meets his trunk first takes (`TRUNK`).
 */
export const FAKES = ["upright", "up", "pace", "kick", "trunk"];

/**
 * The share of a life each tenth of the low kicks took that met a fallen foe's trunk first, in 288 kept starts: of the 213 at a foe
 * with over .6 of his life left, so that what he had to lose cuts it once, as it is taken, and not twice.
 */
const TRUNK = [.011, .057, .122, .192, .305, .411, .595, .695, .841, .96];

/** How upright his root is, 1 straight up, as he is taken to be falling: of his kicks that lean past .75 two in three end well, past this two in five. */
const LEANS = .6;

/** `v` as `q` turns it. */
const turned = (q, [x, y, z]) => {
  const a = 2 * (q.y * z - q.z * y), b = 2 * (q.z * x - q.x * z), c = 2 * (q.x * y - q.y * x);
  return [x + q.w * a + q.y * c - q.z * b, y + q.w * b + q.z * a - q.x * c, z + q.w * c + q.x * b - q.y * a];
};
const cross = ([a, b, c], [x, y, z]) => [b * z - c * y, c * x - a * z, a * y - b * x];
/** `v` no longer than `most`. */
const within = (v, most) => { const long = Math.hypot(...v); return long > most ? v.map((one) => one * most / long) : v; };

/** Whether his low kick is in its drive or its fold back. */
export const driving = ({ report }) => report.actions?.some(({ action, stage }) => action === "low-kick" && (stage === "extend" || stage === "retract"));

/** The fakes named, of the run `played` gives once it is made: `step` before each of its steps, `blow` at each blow, and what they did. */
export function fakes(names, played) {
  const on = Object.fromEntries(FAKES.map((name) => [name, names.includes(name)]));
  const did = { holds: [], starts: [], stops: 0, kicks: 0, life: 0, killed: {}, trunk: [] };
  let met = null, holding = false, fell = null, feet = null, going = null, asked = false, stopping = null;
  return { did, step() {
    const run = played(), { body, minded } = run.hero.fighter, time = run.clock;
    for (const foe of run.enemies) if (did.killed[foe.id] === null && foe.outAt !== null) did.killed[foe.id] = foe.fighter.body.level;
    // The kick's drive and fold back over, what it took is brought up to its draw.
    if (met && !driving(minded)) {
      const { foe, id, draw, part } = met, took = met.life / foe.pool.total;
      const { life } = foe.pool.wound({ part: foe.built.spec.marks.base, damage: Math.max(0, draw - took) * foe.pool.total, mechanism: "blunt" });
      did.trunk.push([+time.toFixed(3), part, ...[draw, took, life / foe.pool.total].map((one) => +one.toFixed(4))]);
      if (life > 0 && foe.pool.ending()) did.killed[id] = null;
      met = null;
    }
    if (body.level !== "full") return;
    const { view } = body.commanded, parts = [...body.built.segments.values()].map((part) => {
      const { position: { x, y, z } } = part.pose, off = turned(part.pose.rotation, part.body.massProperties.centre);
      const v = part.body.linearVelocityToRef(view.legs.velocity.clone());
      return { body: part.body, mass: part.rigid.mass, at: [x + off[0], y + off[1], z + off[2]], v: [v.x, v.y, v.z] };
    });
    const mass = parts.reduce((sum, part) => sum + part.mass, 0);
    const mean = (key) => [0, 1, 2].map((k) => parts.reduce((sum, part) => sum + part.mass * part[key][k], 0) / mass);
    const centre = mean("at"), v = mean("v");
    const { x, y, z, w } = view.root.rotation, up = [2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x)];
    const low = view.standing - centre[1], { standing } = minded.state.mind.layers.motor;
    /** Takes hold of him: when, whether he lay, how low and how upright he was, what he was doing, and for how long. */
    const hold = () => {
      holding = true;
      did.holds.push({ at: +time.toFixed(3), down: body.down, low: +low.toFixed(3), up: +up[1].toFixed(3), doing: minded.report.actions?.map(({ action, stage }) => [action, stage]), held: 0 });
    };
    /** Every part pushed as its weight pushes it: the whole body at `a`, m/s^2, turning at `spin`, rad/s^2, about its centre. */
    const push = (a, spin = [0, 0, 0]) => {
      for (const part of parts) {
        const by = cross(spin, part.at.map((one, k) => one - centre[k])), [x, y, z] = a.map((one, k) => (one + by[k]) * part.mass);
        part.body.applyForce({ x, y, z }, { x: part.at[0], y: part.at[1], z: part.at[2] });
      }
    };
    if (body.down) {
      feet = null;
      if (fell === null) { fell = time; holding = false; }
      if (on.up && !holding && time - fell >= 1) hold();
    } else {
      fell = null;
      feet ??= time;
      if (on.upright && !holding && (low - .2 * v[1] > .25 || up[1] < LEANS)) hold();
      if (holding && time - feet > .3 && low < .08 && up[1] > .9) holding = false;
    }
    if (holding) {
      const about = parts.map((part) => ({ mass: part.mass, at: part.at.map((one, k) => one - centre[k]), v: part.v.map((one, k) => one - v[k]) }));
      const turning = about.reduce((sum, part) => cross(part.at, part.v).map((one, k) => sum[k] + part.mass * one), [0, 0, 0]);
      const round = about.reduce((sum, part) => sum + part.mass * Math.hypot(...part.at) ** 2, 0) / 1.5;
      did.holds.at(-1).held = +(did.holds.at(-1).held + run.world.dt).toFixed(4);
      push([-3 * v[0], Math.min(20, Math.max(0, 100 * low - 20 * v[1])), -3 * v[2]], within([-up[2], 0, up[0]].map((one, k) => 60 * one - 12 * turning[k] / round), 40));
    }
    if (!on.pace || holding || body.down) return void (going = stopping = null, asked = false);
    const walk = standing?.walk, fast = walk ? Math.hypot(...walk) : 0;
    if (fast > 0) {
      const along = (v[0] * walk[0] + v[2] * walk[1]) / fast;
      stopping = null;
      if (!asked && along < .5 * fast) going = time;
      asked = true;
      if (going !== null && (along >= .9 * fast || time - going > 1)) {
        did.starts.push(along >= .9 * fast ? +(time - going).toFixed(3) : null);
        going = null;
      }
      if (going !== null) push([walk[0], 0, walk[1]].map((one) => one / fast * Math.min(2, 10 * (fast - along))));
      return;
    }
    if (asked && !standing?.swing) { stopping = time; did.stops += 1; }
    asked = false;
    going = null;
    if (stopping !== null && (standing?.swing || time - stopping > .5)) stopping = null;
    if (stopping !== null) push(within([-10 * v[0], 0, -10 * v[2]], 2));
  }, blow({ kind, sides }) {
    const { hero, enemies, clock } = played();
    if (on.trunk && driving(hero.fighter.minded) && sides.some(({ fighter }) => fighter === hero.id)) {
      const side = sides.find(({ fighter }) => fighter !== hero.id), foe = enemies.find(({ id }) => id === side?.fighter)?.fighter;
      // The first part met settles it: the trunk's own blow stands as it is; any other's is drawn for, by the step it lands on.
      if (!met && foe?.body.down) {
        met = { foe, id: side.fighter, part: side.segment, life: 0, draw: /Trunk$/.test(side.segment) ? 0 : TRUNK[Math.round(clock * 120) % TRUNK.length] };
      }
      if (met && met.foe === foe) met.life += side.wound?.life ?? 0;
    }
    if (!on.kick || kind !== "impact" || !hero.fighter.minded.report.actions?.some(({ action }) => action === "low-kick")) return;
    const side = sides.find(({ fighter }) => fighter !== hero.id), foe = enemies.find(({ id }) => id === side?.fighter)?.fighter;
    if (!foe?.body.down || !sides.some(({ fighter }) => fighter === hero.id) || !(side.wound?.life > 0)) return;
    // The trunk takes its damage from life alone, no limb's bar.
    const { life } = foe.pool.wound({ part: foe.built.spec.marks.base, damage: side.wound.life, mechanism: "blunt" });
    did.kicks += 1;
    did.life += life;
    // Its body's level is read once the run has it out.
    if (foe.pool.ending()) did.killed[side.fighter] = null;
  } };
}
