// Fits `GRIPS` in `src/app/browser/render/grips.ts`: each model's hand closed on an item's handle
// where the core's grip puts it and the drawn hand is seated on it (`haft.mjs`), measured on its skin with
// `fist-probe.mjs`, one pose for both hands: fitted on the right and read on both. Half a minute each.
//
//   node scripts/lab/haft-fit.mjs <man|woman> <club|sword|buckler>
//
// Fingers: each finger's knuckle (MCP) and middle joint (PIP) on a 5-degree grid, the end joint
// at 0.65 of the middle (the coupling `fist-fit.mjs` fits with). Each wraps the handle: of its poses with
// no vertex deeper in the handle than 1.5 mm nor in the palm or itself than `fist-fit` allows (2 mm, or 0.5 mm
// past the relaxed hand), its three phalanges lie near it (the sum of each one's nearest gap). A
// hand closes its fingers together: the four are chosen at once for the least of those gaps and
// 0.1 mm for each degree a finger's joint is from its neighbour's.
// (The most closed pose, the fist's measure, hooks the fingers
// over the handle at a straight knuckle, the middle phalanx well off it.) Then the end joint closes on, to
// 80 degrees at most, while its phalanx nears the handle. Thumb: its three phalanges' directions
// in the palm's axes, by Nelder-Mead, for a pad on the handle or on the index or middle finger's last two phalanges
// (within 1 mm) and its middle phalanx along the handle, nothing deeper in the handle than 1 mm nor in the
// hand than the fist allows, and joints inside the fist's 60 (MCP) and 80 (IP) degrees; the best of
// three starts.
import { Quaternion } from "@babylonjs/core/Maths/math.vector.js";
import { FIST } from "../../src/core/bodies/human/fist.ts";
import { fistTurns, loadGlb, nelderMead, penetration, restBones, skinHand, summary } from "./fist-probe.mjs";
import { haftGaps, haftOf } from "./haft.mjs";
import { readData } from "../data-file.mjs";

const [model, carried] = process.argv.slice(2);
const rig = readData(new URL(`../../assets/humanoid/${model}.bin`, import.meta.url));
const glb = await loadGlb(model);
const [right, left] = ["r", "l"].map((side) => {
  const relaxed = new Map(Object.entries(rig.grips.empty).filter(([k]) => k.endsWith(`_${side}`))
    .map(([k, q]) => [k, new Quaternion(q[1], q[2], q[3], q[0])]));
  const allowed = new Map(penetration(skinHand(glb, side, relaxed), 0.02).map(([pair, d]) => [pair, Math.max(2, d + 0.5)]));
  return { side, bones: restBones(glb, side), allowed, haft: haftOf(glb, model, side, carried) };
});
const posed = (pose, hand = right) => skinHand(glb, hand.side, fistTurns(hand.bones, hand.side, pose));
const SUNK = 1.5; // mm a finger may sink in the handle

const FINGERS = ["index", "middle", "ring", "pinky"];
let thumb = FIST[model].thumb; // The thumb while the fingers are fitted: the fist's.
const fingers = Object.fromEntries(FINGERS.map((f) => [f, { mcp: 0, pip: 0, dip: 0 }]));
const angles = (mcp, pip) => ({ mcp, pip, dip: +(0.65 * pip).toFixed(1) });

/** Whether `finger` at `at` sits in the palm and in itself no deeper than it may. */
const clear = (finger, at) => penetration(posed({ fingers: { ...fingers, [finger]: at }, thumb }), 0.02, (part) => part.startsWith(`${finger}_`))
  .filter(([pair]) => pair.split(" / ").every((part) => part.startsWith(finger) || part.startsWith("hand"))).every(([pair, d]) => d <= (right.allowed.get(pair) ?? 2));
// Each finger's poses clear of the handle, the nearest it: a finger's own, whatever its neighbours do.
const near = FINGERS.map(() => []);
for (let mcp = 0; mcp <= 90; mcp += 5) for (let pip = 0; pip <= 110; pip += 5) {
  const gaps = haftGaps(posed({ fingers: Object.fromEntries(FINGERS.map((f) => [f, angles(mcp, pip)])), thumb }), right.haft);
  FINGERS.forEach((finger, i) => {
    const own = [1, 2, 3].map((k) => gaps.get(`${finger}_0${k}_r`));
    if (Math.min(...own) >= -SUNK) near[i].push({ at: angles(mcp, pip), gap: own.reduce((sum, g) => sum + Math.max(0, g), 0) });
  });
}
// The best run of poses up to each of a finger's, from the index to the little finger.
let runs = [{ cost: 0, poses: [] }];
near.forEach((poses, i) => {
  const kept = poses.sort((a, b) => a.gap - b.gap).slice(0, 60).filter(({ at }) => clear(FINGERS[i], at));
  if (!kept.length) throw new Error(`${FINGERS[i]} fits nowhere`);
  runs = kept.map(({ at, gap }) => runs.map((run) => {
    const last = run.poses.at(-1) ?? at;
    return { cost: run.cost + gap + 0.1 * (Math.abs(at.mcp - last.mcp) + Math.abs(at.pip - last.pip)), poses: [...run.poses, at] };
  }).reduce((a, b) => (b.cost < a.cost ? b : a)));
});
runs.reduce((a, b) => (b.cost < a.cost ? b : a)).poses.forEach((at, i) => { fingers[FINGERS[i]] = at; });
for (const finger of FINGERS) for (let at = fingers[finger]; at.dip < 80;) {
  const tipGap = (one) => haftGaps(posed({ fingers: { ...fingers, [finger]: one }, thumb }), right.haft).get(`${finger}_03_r`);
  const next = { ...at, dip: Math.min(80, at.dip + 5) }, gap = tipGap(next);
  if (gap >= tipGap(at) || gap < -SUNK || !clear(finger, next)) break;
  fingers[finger] = at = next;
}

const unit = (a) => { const l = Math.hypot(...a); return { forward: a[0] / l, palmar: a[1] / l, radial: a[2] / l }; };
const aimed = (x) => [0, 3, 6].map((k) => unit(x.slice(k, k + 3)));
const angle = (a, b) => Math.acos(Math.max(-1, Math.min(1, a.forward * b.forward + a.palmar * b.palmar + a.radial * b.radial))) * 180 / Math.PI;
/** The thumb's pad's distance from what it may rest on: the handle, or the index or middle finger's last two phalanges, mm. */
const padGap = (verts, { side, haft }) => {
  const pad = `thumb_03_${side}`, rests = new Set(["index_02", "index_03", "middle_02", "middle_03"].map((part) => `${part}_${side}`));
  const on = Float64Array.from(verts.filter((v) => rests.has(v.part)).flatMap(({ p }) => p));
  let g = Infinity;
  for (const { part, p: [x, y, z] } of verts) {
    if (part !== pad) continue;
    for (let k = 0; k < on.length; k += 3) {
      const dx = x - on[k], dy = y - on[k + 1], dz = z - on[k + 2];
      g = Math.min(g, dx * dx + dy * dy + dz * dz);
    }
  }
  return Math.min(Math.sqrt(g) * 1000, Math.max(0, haftGaps(verts.filter((v) => v.part === pad), haft).get(pad)));
};
function thumbCost(x) {
  const aim = aimed(x), verts = posed({ fingers, thumb: aim }), gaps = haftGaps(verts, right.haft);
  const range = Math.max(0, angle(aim[0], aim[1]) - 60) ** 2 + Math.max(0, angle(aim[1], aim[2]) - 80) ** 2;
  const sunk = penetration(verts, 0.02, (part) => part.startsWith("thumb_"))
    .reduce((s, [pair, d]) => s + Math.max(0, d - Math.max(1.5, right.allowed.get(pair) ?? 0)) ** 2, 0);
  const haft = Math.max(0, -Math.min(...[1, 2, 3].map((k) => gaps.get(`thumb_0${k}_r`))) - 1) ** 2;
  return 100 * (sunk + haft) + Math.max(0, padGap(verts, right) - 1) ** 2 + 0.3 * Math.max(0, gaps.get("thumb_02_r") - 1) ** 2 + range;
}
// Starts: the fist's thumb, one lying along the handle, and one bent round it onto the fingers.
const starts = [thumb.flatMap((d) => [d.forward, d.palmar, d.radial]), [0.4, 0.7, 0.6, 0.4, 0.8, -0.4, 0.5, 0.5, -0.7], [0.56, 0.45, 0.7, 0.55, 0.83, 0.09, 0.2, 0.23, -0.95]];
const fits = starts.map((start) => [0.2, 0.1].reduce(({ x }, step) => nelderMead(thumbCost, x, step, 150), { x: start })).sort((a, b) => a.f - b.f);
const round3 = (d) => Object.fromEntries(Object.entries(d).map(([k, v]) => [k, +v.toFixed(3)]));
thumb = aimed(fits[0].x).map(round3);

const pose = { fingers, thumb };
console.error(JSON.stringify(Object.values(fingers).map(({ mcp, pip, dip }) => [mcp, pip, dip])));
for (const hand of [right, left]) {
  const verts = posed(pose, hand);
  const gaps = Object.fromEntries([...haftGaps(verts, hand.haft)].map(([p, g]) => [p.slice(0, -2), +g.toFixed(1)]));
  console.error(`hand ${hand.side}: worst depth by kind, mm`, JSON.stringify(summary(penetration(verts, 0.02))),
    `\n  nearest to the handle, mm (negative inside)`, JSON.stringify(gaps),
    `\n  thumb costs ${fits.map(({ f }) => f.toFixed(1)).join(", ")}, pad gap ${padGap(verts, hand).toFixed(1)} mm, MCP ${angle(thumb[0], thumb[1]).toFixed(0)} IP ${angle(thumb[1], thumb[2]).toFixed(0)} deg`);
}
console.log(JSON.stringify(pose));
