/** Physical samples of one training fall. Keep these beside a probe, out of the
 * task's permanent readings. A short trace has no verdict. */
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { bodyShape, drawBodies, stripPng } from "../research/look-image.mjs";
import { CONTEXT } from "../src/app/node/context.ts";

const round = n => Math.round(n * 1000) / 1000;
const xyz = v => [round(v.x), round(v.y), round(v.z)];

function sample(one, elapsed) {
  const { ground: g, legs, angles, root } = one.body.commanded.view, { centre, support } = legs;
  const report = one.minded.report;
  const action = report?.actions?.find(a => report.kit?.some(k => k.action === a.action && Object.hasOwn(CONTEXT.techniques, k.kind)));
  const load = {};
  g?.load.forEach((n, i) => { if (round(n)) load[one.built.spec.segments[i].name] = round(n); });
  return { t: round(elapsed), action: action?.action, stage: action?.stage,
    lie: g?.lie, raw: g?.raw, position: g?.position, upright: g && round(g.upright), spin: g && round(g.spin), load,
    soles: Object.fromEntries(Object.entries(legs.ends).map(([name, foot]) => [name, xyz(foot.middle)])),
    tilt: g && Array.from(g.sole, round), centre: xyz(centre), velocity: xyz(legs.velocity),
    over: [centre.x - support.x, centre.z - support.z].map(round),
    pelvis: xyz(root.position), rotation: [...xyz(root.rotation), round(root.rotation.w)],
    angles: Object.fromEntries(Object.entries(angles).filter(([key]) => /^(hip|knee|ankle)\..+ (flexion|dorsiflexion)$/.test(key))
      .map(([key, n]) => [key, round(n)])) };
}

/** Sample from the first down step. Draw at most 16 frames from that same play,
 * following its centre with the initial heading fixed. */
export function traceFall({ every, seconds, strips, dir }, file) {
  const rows = [], frames = [], panels = [];
  const stride = Math.ceil(seconds / every / 15);
  let shapes, heading;
  return {
    take(one, other, elapsed) {
      if (elapsed + 1e-9 < rows.length * every) return;
      const row = sample(one, elapsed);
      if (strips && rows.length % stride === 0) {
        const { facing, centre } = one.body.commanded.view.legs;
        heading ??= [Math.sin(facing), Math.cos(facing)];
        shapes ??= [one, other].filter(Boolean).map(({ built }, i) =>
          ({ built, shape: bodyShape(built.spec), colour: i ? [205, 70, 60] : [60, 110, 210] }));
        frames.push(row.t);
        panels.push(drawBodies(shapes, { origin: [centre.x, centre.z], heading }));
      }
      rows.push(row);
    },
    read() {
      if (!panels.length) return { rows };
      writeFileSync(join(dir, file), stripPng(panels));
      return { rows, strip: file, frames };
    },
  };
}
