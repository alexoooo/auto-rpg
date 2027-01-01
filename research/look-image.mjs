/**
 * **Bodies drawn from the side and from above**, for a look at a movement (`look.mjs`): each body's segments as
 * capsules seen across a heading, nearer ones over farther, and under it the same moment from above, a frame a column,
 * the columns in a row, written as a PNG. No renderer and no browser: what is drawn is the simulation's own segments.
 * From the side alone, about the body and on a bare ground, no looker could tell a turn, a slide or his going at all.
 *
 *   const shape = bodyShape(built.spec);                    // once a body
 *   const drawn = drawBodies([{ built, shape, colour }], { origin, heading });
 *   writeFileSync("strip.png", stripPng([drawn, ...]));
 */
import { deflateSync } from "node:zlib";

/** A panel's size, px, and its scale, px a metre; what it shows, m, from the origin along the heading and up from the ground. */
const PANEL = Object.freeze({ width: 280, height: 260, scale: 105, behind: 1.3, ground: 18 });
/**
 * The panel's two views, each of a point `[along, up, across]`: how far above the panel's foot it is drawn, px, at `scale`, and how far
 * from the eye it is, m, by which the nearer is drawn over the farther. What is far from the eye in the one is high in the other.
 */
const VIEWS = Object.freeze([
  { floor: PANEL.ground, rise: (p, scale) => PANEL.ground + p[1] * scale, away: (p) => p[2] },
  { floor: PANEL.height, rise: (p, scale) => PANEL.height / 2 + p[2] * scale, away: (p) => 0.1 - p[1] },
]);
/** Each body's feet, left and right, so a reader tells them apart: green and orange. */
const FEET = { left: [40, 150, 70], right: [235, 140, 20] };
/** A mark along the ground every so far, m, so a foot sliding is told from one planted; a line across it each `GRID` m; and how high a toe's mark stands, m. */
const TICK = 0.1, GRID = 0.5, TOE = 0.04;
/** The trunk's segments have no capsule of their own (a hull); drawn as one from end to end at this radius, m. */
const TRUNK_RADIUS = 0.12;
/** What a hand holds is drawn in its own colour, a flat side of it, a blade's, as a line at this radius, m. */
const HELD = [225, 185, 0], BLADE_RADIUS = 0.014;
/**
 * What a held item swept (`heldSweep`): over how long before a panel it is drawn, s; how far its far end goes between two lines of it, m; how
 * thick its end's path and the item's own line are drawn, m; and its colour with an edge leading, and with none.
 */
const SWEEP = Object.freeze({ seconds: 0.2, every: 0.04, path: 0.012, line: 0.005, leads: [0, 170, 80], else: [150, 145, 155] });

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** The two of `points` farthest apart: a flat shape's length. */
const farthest = (points) => points.flatMap((a, k) => points.slice(k + 1).map((b) => ({ a, b }))).reduce((far, one) => {
  const long = ({ a, b }) => dot(sub(a, b), sub(a, b));
  return long(one) > long(far) ? one : far;
});

/** What a body holds (`CarriedSpec`), as capsules of the segment that holds it, at rest in the body frame: a hull along its length. */
function heldShape({ segment, item, origin, along, across }) {
  const o = origin.value, x = across.value, y = along.value, z = cross(x, y), at = (p) => o.map((c, k) => c + p[0] * x[k] + p[1] * y[k] + p[2] * z[k]);
  const lines = [...item.shapes, ...(item.contacts ?? []).map((contact) => contact.shape)].map((shape) =>
    shape.kind === "capsule" ? { a: shape.from.value, b: shape.to.value, r: shape.radius.value } : { ...farthest(shape.points.map((p) => p.value)), r: BLADE_RADIUS });
  const ends = lines.flatMap(({ a, b }) => [a, b]).sort((p, q) => p[1] - q[1]);
  const edges = (item.contacts ?? []).flatMap(({ surface }) => surface.directed?.mechanism === "edge"
    ? [{ to: at(surface.directed.direction.value), within: surface.directed.alignment.value }] : []);
  return { name: segment, capsules: lines.map(({ a, b, r }) => ({ a: at(a), b: at(b), r, colour: HELD })),
    held: { origin: o, near: at(ends[0]), far: at(ends.at(-1)), edges } };
}

/**
 * **A body's drawing**: each segment's capsules, as rest points in the body frame and a radius: a
 * capsule's own, a hull's (the trunk) from its proximal to its distal end, a box's (a foot) along
 * its longest side; each foot it stands on in its own colour (`FEET`, by its side), a mark
 * standing up from its toe end, so which way it points shows; and what its hands hold, with its ends and its edges (`held`, `heldSweep`).
 */
export function bodyShape(spec) {
  const feet = new Map((spec.ends ?? []).filter((end) => end.kind === "foot").map((end) => [end.segment, end.name.endsWith("left") ? FEET.left : FEET.right]));
  return [...spec.segments.map((segment) => {
    const shape = segment.shape, value = (q) => q.value;
    if (shape.kind === "capsule") return { name: segment.name, capsules: [{ a: value(shape.from), b: value(shape.to), r: value(shape.radius) }] };
    if (shape.kind === "box") {
      // Along its bottom, its thinnest side its height (a foot's): a sole on the ground is drawn on it.
      const c = value(shape.centre), size = [...value(shape.size)].sort((x, y) => x - y), half = size[2] / 2, r = size[0] / 3, y = c[1] - size[0] / 2 + r;
      const heel = [c[0], y, c[2] - half], toe = [c[0], y, c[2] + half], colour = feet.get(segment.name);
      return { name: segment.name, capsules: colour ? [{ a: heel, b: toe, r, colour }, { a: toe, b: [toe[0], y + TOE, toe[2]], r: r / 2, colour }] : [{ a: heel, b: toe, r }] };
    }
    return { name: segment.name, capsules: [{ a: value(segment.proximal), b: value(segment.distal), r: TRUNK_RADIUS }] };
  }), ...(spec.held ?? []).map(heldShape)];
}

/** A rest point `p` of `segment` (body frame) where the segment now stands, in the world. */
function placed(segment, p) {
  const { origin, x, y, z } = segment.frame, d = sub(p, origin), l = [dot(d, x), dot(d, y), dot(d, z)];
  const q = segment.pose.rotation, t = segment.pose.position;
  // l turned by q: v + 2w(u x v) + 2u x (u x v), u the quaternion's vector part.
  const u = [q.x, q.y, q.z], c1 = [u[1] * l[2] - u[2] * l[1], u[2] * l[0] - u[0] * l[2], u[0] * l[1] - u[1] * l[0]];
  const c2 = [u[1] * c1[2] - u[2] * c1[1], u[2] * c1[0] - u[0] * c1[2], u[0] * c1[1] - u[1] * c1[0]];
  return [t.x + l[0] + 2 * (q.w * c1[0] + c2[0]), t.y + l[1] + 2 * (q.w * c1[1] + c2[1]), t.z + l[2] + 2 * (q.w * c1[2] + c2[2])];
}

/**
 * **What the items `bodies` hold have swept**: `step(time)` after each step of their world; `now()` is the path each item's far end went over
 * the last `SWEEP.seconds` s, and the item's line along it, as world capsules for `drawBodies`. It is drawn in `SWEEP.leads` where the item went
 * edge first, within what the rules ask of an edge that cuts (`directed.alignment`), and in `SWEEP.else` where it went flat or has none.
 */
export function heldSweep(bodies) {
  const items = bodies.flatMap(({ built, shape }) => shape.filter((part) => part.held).map(({ name, held }) => ({ segment: built.segments.get(name), held, last: null })));
  let swept = [];
  return {
    step(time) {
      for (const item of items) {
        const { segment, held } = item, [origin, near, far] = [held.origin, held.near, held.far].map((p) => placed(segment, p));
        item.last ??= far;
        const went = sub(far, item.last), along = sub(far, near), long = dot(along, along);
        if (dot(went, went) < SWEEP.every * SWEEP.every) continue;
        // Across its own length: an item drawn along itself cuts nothing.
        const over = sub(went, along.map((x) => x * dot(went, along) / long)), fast = Math.sqrt(dot(over, over));
        const leads = held.edges.some(({ to, within }) => dot(over, sub(placed(segment, to), origin)) > within * fast);
        const colour = leads ? SWEEP.leads : SWEEP.else;
        swept.push({ time, capsules: [{ a: item.last, b: far, r: SWEEP.path, colour }, { a: near, b: far, r: SWEEP.line, colour }] });
        item.last = far;
      }
      swept = swept.filter((one) => one.time > time - SWEEP.seconds);
    },
    now: () => swept.flatMap((one) => one.capsules),
  };
}

/** The ground's marks within `reach` m of `origin` (world (x, z)): a grid along `heading` and across it, every `GRID` m, marked each `TICK` along. */
function ground(origin, heading, across, reach = 3) {
  const on = (way) => origin[0] * way[0] + origin[1] * way[1];
  const every = (step, at) => Array.from({ length: Math.round(2 * reach / step) + 1 }, (_, k) => (Math.ceil((at - reach) / step) + k) * step - at);
  const line = (a, b, major) => ({ a: [a[0], -0.05, a[1]], b: [b[0], -0.03, b[1]], r: major ? 0.008 : 0.004, colour: major ? [255, 255, 255] : [190, 185, 170] });
  const lanes = every(GRID, on(across));
  return [...lanes.map((z) => line([-reach, z], [reach, z], true)), ...every(GRID, on(heading)).map((x) => line([x, -reach], [x, reach], true)),
    ...lanes.flatMap((z) => every(TICK, on(heading)).map((x) => line([x, z - 0.02], [x, z + 0.02], false)))];
}

/** The way a body is told to go, `told` (a unit (x, z)), as an arrow on the ground ahead of `origin`. */
function arrow(told, heading, across) {
  const x = told[0] * heading[0] + told[1] * heading[1], z = told[0] * across[0] + told[1] * across[1], at = (l, s) => [l * x - s * z, -0.02, l * z + s * x];
  return [[at(0.55, 0), at(1, 0)], [at(1, 0), at(0.87, 0.1)], [at(1, 0), at(0.87, -0.1)]].map(([a, b]) => ({ a, b, r: 0.02, colour: [240, 110, 250] }));
}

/**
 * **One panel's bodies**: each of `bodies` (`{ built, shape, colour }`, colour an RGB triple, a capsule's own where its shape gives one) as
 * it stands now, its capsules in the panel's axes: along `heading` (a unit (x, z)) from `origin`
 * (world (x, z)), up, and across it; on the marked ground, with an arrow the way `told` (a unit (x, z)), where told one, and what
 * they hold having `swept` (`heldSweep`).
 */
export function drawBodies(bodies, { origin, heading, told = null, swept = [] }) {
  const across = [heading[1], -heading[0]];
  const plane = (p) => [(p[0] - origin[0]) * heading[0] + (p[2] - origin[1]) * heading[1], p[1], (p[0] - origin[0]) * across[0] + (p[2] - origin[1]) * across[1]];
  const standing = bodies.flatMap(({ built, shape, colour }) => shape.flatMap(({ name, capsules }) => capsules.map(({ a, b, r, colour: own }) =>
    ({ a: placed(built.segments.get(name), a), b: placed(built.segments.get(name), b), r, colour: own ?? colour }))));
  return [...ground(origin, heading, across), ...(told ? arrow(told, heading, across) : []),
    ...[...swept, ...standing].map(({ a, b, r, colour }) => ({ a: plane(a), b: plane(b), r, colour }))];
}

/**
 * A panel of `capsules` (`drawBodies`) seen as `view` (`VIEWS`) into the strip's pixels `rgb` (`width` wide) at column `left` and
 * row `top`, at `scale` px a metre: closer than the panel's own, it shows less about the same origin.
 */
function paint(rgb, width, left, top, view, capsules, scale) {
  const { width: w, height: h } = PANEL, behind = PANEL.behind * PANEL.scale / scale, depth = new Float32Array(w * h).fill(Infinity);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = 3 * ((top + y) * width + left + x), floor = y >= h - view.floor;
    rgb[i] = floor ? 70 : 236; rgb[i + 1] = floor ? 66 : 236; rgb[i + 2] = floor ? 60 : 240;
  }
  for (const { a, b, r, colour } of capsules) {
    const px = (p) => [(p[0] + behind) * scale, h - view.rise(p, scale)], za = view.away(a), zb = view.away(b);
    const [ax, ay] = px(a), [bx, by] = px(b), rp = r * scale;
    const x0 = Math.max(0, Math.floor(Math.min(ax, bx) - rp)), x1 = Math.min(w - 1, Math.ceil(Math.max(ax, bx) + rp));
    const y0 = Math.max(0, Math.floor(Math.min(ay, by) - rp)), y1 = Math.min(h - 1, Math.ceil(Math.max(ay, by) + rp));
    const dx = bx - ax, dy = by - ay, length2 = dx * dx + dy * dy || 1;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const s = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / length2)), ex = x - (ax + s * dx), ey = y - (ay + s * dy), d2 = ex * ex + ey * ey;
      if (d2 > rp * rp) continue;
      // The rim darker, so a limb over another shows its edge.
      const z = za + s * (zb - za), k = y * w + x;
      if (z >= depth[k]) continue;
      depth[k] = z;
      const shade = (0.55 + 0.45 * Math.max(0, Math.min(1, 0.5 - z))) * (d2 > 0.6 * rp * rp ? 0.7 : 1), i = 3 * ((top + y) * width + left + x);
      rgb[i] = colour[0] * shade; rgb[i + 1] = colour[1] * shade; rgb[i + 2] = colour[2] * shade;
    }
  }
  for (let y = 0; y < h; y++) { const i = 3 * ((top + y) * width + left + w - 1); rgb[i] = rgb[i + 1] = rgb[i + 2] = 120; }
}

/** The CRC-32 a PNG chunk carries. */
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = (bytes) => { let c = 0xffffffff; for (const b of bytes) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function chunk(type, data) {
  const out = Buffer.alloc(12 + data.length), body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  out.writeUInt32BE(data.length, 0); body.copy(out, 4); out.writeUInt32BE(crc32(body), 8 + data.length);
  return out;
}

/**
 * **A strip**: `panels` (each `drawBodies`'s) side by side, left to right, each from the side and under it from above, as a PNG's bytes, at
 * `scale` px a metre (the panel's own, a whole body, unless given: a closer one shows its feet).
 */
export function stripPng(panels, scale = PANEL.scale) {
  const width = PANEL.width * panels.length, height = PANEL.height * VIEWS.length, rgb = new Uint8Array(3 * width * height);
  panels.forEach((capsules, k) => VIEWS.forEach((view, row) => paint(rgb, width, k * PANEL.width, row * PANEL.height, view, capsules, scale)));
  const raw = Buffer.alloc((3 * width + 1) * height);
  for (let y = 0; y < height; y++) Buffer.from(rgb.buffer, 3 * width * y, 3 * width).copy(raw, y * (3 * width + 1) + 1);
  const head = Buffer.alloc(13);
  head.writeUInt32BE(width, 0); head.writeUInt32BE(height, 4); head[8] = 8; head[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
}
