import { fistTurns as authoredTurns, palmOf } from "../../src/core/bodies/human/fist.ts";
// Measures a hand pose on the human skin, offline: CPU-skins `base__skin` from the GLB and
// reports, for every pair of hand parts that do not share a joint, how deep one's vertices sit
// inside the other (behind the nearest vertex of the other, along its normal), mm.
import { readFile } from "node:fs/promises";
import { Matrix, Quaternion, Vector3 } from "@babylonjs/core/Maths/math.vector.js";

import { losslessModelPath } from "../art/paths.mjs";

export async function loadGlb(model) {
  const b = await readFile(losslessModelPath(model));
  const jsonLength = b.readUInt32LE(12);
  const json = JSON.parse(b.subarray(20, 20 + jsonLength).toString());
  const bin = b.subarray(20 + jsonLength + 8);
  const accessor = (i) => {
    const a = json.accessors[i], view = json.bufferViews[a.bufferView];
    const size = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }[a.type];
    const bytes = { 5126: 4, 5125: 4, 5123: 2, 5121: 1 }[a.componentType];
    const start = (view.byteOffset ?? 0) + (a.byteOffset ?? 0), stride = view.byteStride ?? size * bytes;
    const dv = new DataView(bin.buffer, bin.byteOffset + start);
    const read = { 5126: (o) => dv.getFloat32(o, true), 5125: (o) => dv.getUint32(o, true), 5123: (o) => dv.getUint16(o, true), 5121: (o) => dv.getUint8(o) }[a.componentType];
    const out = new Float64Array(a.count * size);
    for (let n = 0; n < a.count; n++) for (let c = 0; c < size; c++) out[n * size + c] = read(n * stride + c * bytes);
    if (a.normalized) { const max = { 5121: 255, 5123: 65535 }[a.componentType]; for (let n = 0; n < out.length; n++) out[n] /= max; }
    return out;
  };
  const parent = {};
  json.nodes.forEach((n, i) => (n.children ?? []).forEach((c) => (parent[c] = i)));
  const nodes = json.nodes.map((n, i) => ({
    name: n.name, parent: parent[i],
    rotation: n.rotation ? new Quaternion(...n.rotation) : Quaternion.Identity(),
    position: n.translation ? Vector3.FromArray(n.translation) : Vector3.Zero(),
    scaling: n.scale ? Vector3.FromArray(n.scale) : Vector3.One(),
  }));
  const meshNode = json.nodes.findIndex((n) => n.mesh !== undefined && /^base__skin(\.\d+)?$/.test(json.meshes[n.mesh].name));
  const prim = json.meshes[json.nodes[meshNode].mesh].primitives[0], skin = json.skins[json.nodes[meshNode].skin];
  return {
    nodes, joints: skin.joints, ibm: accessor(skin.inverseBindMatrices),
    positions: accessor(prim.attributes.POSITION), jointsOf: accessor(prim.attributes.JOINTS_0),
    weights: accessor(prim.attributes.WEIGHTS_0), indices: accessor(prim.indices),
  };
}

/** The rest bones under (and including) `hand_{side}`, as `fist.ts` takes them. */
export function restBones(glb, side) {
  const hand = glb.nodes.findIndex((n) => n.name === `hand_${side}`);
  const out = new Map();
  const walk = (i) => {
    const n = glb.nodes[i];
    out.set(n.name, { parent: glb.nodes[n.parent].name, rotation: n.rotation.clone(), position: n.position.clone() });
    glb.nodes.forEach((m, j) => { if (m.parent === i) walk(j); });
  };
  walk(hand);
  return out;
}

/**
 * How far along the forearm a measured hand begins, elbow 0 to wrist 1. It is a place and not a bone's weight, so that how the
 * skin is shared between the forearm and the hand, which is a matter of how it bends, moves no measurement.
 */
const HAND_FROM = 0.89;

/** Each skin's vertices and triangles that are of a `side`'s hand, and every vertex's part (a joint's index, -1 elsewhere): read once a skin. */
const HANDS = new WeakMap();
function handOf(glb, side) {
  let sides = HANDS.get(glb);
  if (!sides) HANDS.set(glb, sides = {});
  if (sides[side]) return sides[side];
  const handPart = new RegExp(`^(hand|(thumb|index|middle|ring|pinky)_0[123])_${side}$`);
  const names = glb.joints.map((j) => glb.nodes[j].name);
  const count = glb.positions.length / 3, part = new Int32Array(count).fill(-1), own = [], triangles = [];
  const forearm = new Set([`lowerarm_${side}`, `forearm_twist_1_${side}`, `forearm_twist_2_${side}`, `hand_${side}`].map((name) => names.indexOf(name)));
  const headOf = (name) => Matrix.FromArray(Array.from(glb.ibm.subarray(names.indexOf(name) * 16, names.indexOf(name) * 16 + 16))).invert().getTranslation();
  const elbow = headOf(`lowerarm_${side}`), line = headOf(`hand_${side}`).subtract(elbow), hand = names.indexOf(`hand_${side}`);
  for (let i = 0; i < count; i++) {
    let best = -1, bestW = 0, armW = 0;
    for (let c = 0; c < 4; c++) {
      const w = glb.weights[i * 4 + c], joint = glb.jointsOf[i * 4 + c];
      if (forearm.has(joint)) armW += w;
      else if (w > bestW) { bestW = w; best = joint; }
    }
    if (armW > bestW) {
      const along = Vector3.FromArray(glb.positions, i * 3).subtract(elbow);
      best = Vector3.Dot(along, line) / line.lengthSquared() > HAND_FROM ? hand : -1;
    }
    if (best >= 0 && handPart.test(names[best])) { part[i] = best; own.push(i); }
  }
  for (let f = 0; f < glb.indices.length; f += 3) {
    const [a, b, c] = glb.indices.subarray(f, f + 3);
    if (part[a] >= 0 && part[b] >= 0 && part[c] >= 0) triangles.push([a, b, c]);
  }
  return sides[side] = { names, part, own, triangles, pos: new Float64Array(count * 3), normal: new Float64Array(count * 3) };
}

/** Skinned hand vertices with `turns` (name -> quaternion on the rest local) applied. */
export function skinHand(glb, side, turns) {
  const world = new Map();
  const worldOf = (i) => {
    if (i === undefined) return Matrix.Identity();
    if (world.has(i)) return world.get(i);
    const n = glb.nodes[i], turn = turns.get(n.name);
    const rot = turn ? n.rotation.multiply(turn) : n.rotation;
    const m = Matrix.Compose(n.scaling, rot, n.position).multiply(worldOf(n.parent));
    world.set(i, m);
    return m;
  };
  const skinM = glb.joints.map((j, k) => Matrix.FromArray(Array.from(glb.ibm.subarray(k * 16, k * 16 + 16))).multiply(worldOf(j)));
  const { names, part, own, triangles, pos, normal } = handOf(glb, side);
  const v = new Vector3(), t = new Vector3();
  for (const i of own) {
    v.set(glb.positions[i * 3], glb.positions[i * 3 + 1], glb.positions[i * 3 + 2]);
    let x = 0, y = 0, z = 0;
    for (let c = 0; c < 4; c++) {
      const w = glb.weights[i * 4 + c];
      if (!w) continue;
      Vector3.TransformCoordinatesToRef(v, skinM[glb.jointsOf[i * 4 + c]], t);
      x += w * t.x; y += w * t.y; z += w * t.z;
    }
    pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
  }
  // Area-weighted vertex normals over the triangles wholly in the hand.
  for (const i of own) normal.fill(0, i * 3, i * 3 + 3);
  for (const [a, b, c] of triangles) {
    const ux = pos[b * 3] - pos[a * 3], uy = pos[b * 3 + 1] - pos[a * 3 + 1], uz = pos[b * 3 + 2] - pos[a * 3 + 2];
    const wx = pos[c * 3] - pos[a * 3], wy = pos[c * 3 + 1] - pos[a * 3 + 1], wz = pos[c * 3 + 2] - pos[a * 3 + 2];
    const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
    for (const k of [a, b, c]) { normal[k * 3] += nx; normal[k * 3 + 1] += ny; normal[k * 3 + 2] += nz; }
  }
  const verts = [];
  for (const i of own) {
    const l = Math.hypot(normal[i * 3], normal[i * 3 + 1], normal[i * 3 + 2]) || 1;
    verts.push({ part: names[part[i]], p: [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]], n: [normal[i * 3] / l, normal[i * 3 + 1] / l, normal[i * 3 + 2] / l] });
  }
  return verts;
}

const parentOf = (name) => {
  const m = /^(thumb|index|middle|ring|pinky)_0([123])_([lr])$/.exec(name);
  if (!m) return null;
  return m[2] === "1" ? `hand_${m[3]}` : `${m[1]}_0${+m[2] - 1}_${m[3]}`;
};
const adjacent = (a, b) => a === b || parentOf(a) === b || parentOf(b) === a;
const digit = (name) => /^[a-z]+/.exec(name)[0];

/**
 * Every pair's worst depth (mm) of a vertex inside the other part, deepest first; with `only`,
 * the pairs with a part it accepts, and nothing else measured.
 */
export function penetration(verts, cap = 0.012, only = null) {
  const byPart = new Map();
  for (const v of verts) { if (!byPart.has(v.part)) byPart.set(v.part, []); byPart.get(v.part).push(v); }
  // Each part's places end to end, which the search below reads millions of.
  const parts = [...byPart].map(([part, list]) => ({ part, list, at: Float64Array.from(list.flatMap(({ p }) => p)), mine: !only || only(part) }));
  const worst = new Map();
  for (const { part, list, mine } of parts) for (const { part: other, list: others, at, mine: theirs } of parts) {
    if (adjacent(part, other) || (!mine && !theirs)) continue;
    // The thumb's base is part of the palm.
    if ((/^thumb_01/.test(part) && /^hand/.test(other)) || (/^thumb_01/.test(other) && /^hand/.test(part))) continue;
    let deepest = 0;
    for (const { p: [x, y, z] } of list) {
      let best = -1, bestD = cap * cap;
      for (let k = 0; k < at.length; k += 3) {
        const dx = x - at[k], dy = y - at[k + 1], dz = z - at[k + 2], d = dx * dx + dy * dy + dz * dz;
        if (d < bestD) { bestD = d; best = k; }
      }
      if (best < 0) continue;
      const { p, n } = others[best / 3];
      deepest = Math.max(deepest, -((x - p[0]) * n[0] + (y - p[1]) * n[1] + (z - p[2]) * n[2]));
    }
    const key = [part, other].sort().join(" / ");
    if (deepest > (worst.get(key) ?? 0)) worst.set(key, deepest);
  }
  return [...worst].map(([pair, depth]) => [pair, +(depth * 1000).toFixed(1)]).sort((a, b) => b[1] - a[1]);
}

/** The worst pair in each group: finger in palm, finger in another finger, the thumb and the rest. */
export function summary(pairs) {
  const group = (pair) => {
    const [a, b] = pair.split(" / ");
    const kinds = [a, b].map((n) => (/^hand/.test(n) ? "palm" : /^thumb/.test(n) ? "thumb" : "finger")).sort().join("-");
    return kinds === "finger-finger" && digit(a) === digit(b) ? "finger-self" : kinds;
  };
  const out = {};
  for (const [pair, depth] of pairs) { const g = group(pair); if (!(g in out) || depth > out[g][1]) out[g] = [pair, depth]; }
  return out;
}

/** Nelder-Mead's simplex search for `f`'s least from `x0`, `step` apart, for `iterations` moves. */
export function nelderMead(f, x0, step, iterations) {
  const n = x0.length;
  let simplex = [x0, ...x0.map((_, i) => x0.map((v, j) => (i === j ? v + step : v)))].map((x) => ({ x, f: f(x) }));
  for (let it = 0; it < iterations; it++) {
    simplex.sort((a, b) => a.f - b.f);
    const centroid = Array.from({ length: n }, (_, j) => simplex.slice(0, n).reduce((s, p) => s + p.x[j], 0) / n);
    const worst = simplex[n], at = (t) => centroid.map((c, j) => c + t * (worst.x[j] - c));
    const r = at(-1), fr = f(r);
    if (fr < simplex[0].f) { const e = at(-2), fe = f(e); simplex[n] = fe < fr ? { x: e, f: fe } : { x: r, f: fr }; }
    else if (fr < simplex[n - 1].f) simplex[n] = { x: r, f: fr };
    else {
      const c = at(0.5), fc = f(c);
      if (fc < worst.f) simplex[n] = { x: c, f: fc };
      else simplex = simplex.map((p, i) => (i === 0 ? p : { x: p.x.map((v, j) => simplex[0].x[j] + 0.5 * (v - simplex[0].x[j])) }))
        .map((p) => ("f" in p ? p : { ...p, f: f(p.x) }));
    }
  }
  return simplex.sort((a, b) => a.f - b.f)[0];
}

/** The palm's `forward` and `palmar` axes on the resting skin, unit vectors in the GLB's rest frame. */
export function palmAxes(glb, side) {
  const { forward, palmar } = palmOf(restBones(glb, side), side);
  let turn = Quaternion.Identity();
  for (let i = glb.nodes.findIndex((n) => n.name === `hand_${side}`); i !== undefined; i = glb.nodes[i].parent) turn = glb.nodes[i].rotation.multiply(turn);
  const turned = ({ x, y, z }) => new Vector3(x, y, z).applyRotationQuaternion(turn).asArray();
  return { forward: turned(forward), palmar: turned(palmar) };
}

/** Authored body-art turns in the skin sampler's quaternion representation. */
export const fistTurns = (bones, side, pose) => new Map([...authoredTurns(bones, side, pose, Math)].map(([name, q]) => [name, new Quaternion(q.x, q.y, q.z, q.w)]));
