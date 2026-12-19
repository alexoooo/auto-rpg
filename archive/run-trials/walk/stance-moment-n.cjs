const STANCES = [];
// Pitch angular momentum about the centre of mass (kg m^2/s, + pitching forward along the velocity), per step from one
// touchdown to the next, by tenths of that step: the trunk (pelvis to head), the leg bearing then trailing (A), the leg
// swinging then landing (B), the arms; the total's rate is the ground's moment (and the wind's). Steps whose speed is in band.
const path = require("path"); const all = require(path.resolve(process.argv[2])); const lo = +process.argv[3], hi = +process.argv[4];
const spec = require(path.resolve(".tmp/walk/spec-mass.json"));
const V = "body.mind.layers.view.segments.", B = "body.mind.layers.motor.balance.reading.";
const names = Object.keys(spec); const M = names.reduce((s, n) => s + spec[n].mass, 0);
const rot = (q, v) => { const { x, y, z, w } = q; const [vx, vy, vz] = v; const tx = 2 * (y * vz - z * vy), ty = 2 * (z * vx - x * vz), tz = 2 * (x * vy - y * vx);
  return [vx + w * tx + (y * tz - z * ty), vy + w * ty + (z * tx - x * tz), vz + w * tz + (x * ty - y * tx)]; };
const qmul = (a, b) => ({ w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z, x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y,
  y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x, z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w });
const conj = (q) => ({ x: -q.x, y: -q.y, z: -q.z, w: q.w });
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const group = (n, A) => /Trunk|head/.test(n) ? "trunk" : /Arm|forearm|hand/.test(n) ? "arms" : n.endsWith(A) ? "A" : "B";
const G = ["trunk", "A", "B", "arms", "total"]; const bins = Array.from({ length: 10 }, () => ({ n: 0, s: Object.fromEntries(G.map((g) => [g, 0])), st: 0 }));
let steps = 0; const rates = { stance: {}, flight: {} }; const rn = { stance: 0, flight: 0 };
for (const [id, t] of Object.entries(all)) { const ix = (q) => t.paths.indexOf(q) + 1; const P = (r, q) => { const v = r[ix(q)]; try { return typeof v === "string" && /^[\[{]/.test(v) ? JSON.parse(v) : v; } catch { return v; } };
  const rows = t.rows.map((r) => ({ t: r[0], seg: Object.fromEntries(names.map((n) => [n, P(r, V + n)])), v: P(r, B + "velocity"),
    L: P(r, B + "ends.foot.left.touching"), R: P(r, B + "ends.foot.right.touching"), run: P(r, "body.mind.layers.motor.balance.step.running"),
    launched: P(r, "body.mind.layers.motor.balance.step.underway.launched"), a16: +P(r, "body.muscles.activation.16"), a29: +P(r, "body.muscles.activation.29") }));
  // Per frame: each segment's centre and its pitch momentum, by side-neutral group names filled per step below.
  const frame = [];
  for (let i = 1; i + 1 < rows.length; i++) { const a = rows[i - 1], b = rows[i], c = rows[i + 1]; const dt = c.t - a.t;
    if (!b.v || dt <= 0 || dt > 0.05 || names.some((n) => !a.seg[n]?.position || !b.seg[n]?.position || !c.seg[n]?.position)) { frame.push(null); continue; }
    const com = (r, n) => { const s = r.seg[n]; const o = rot(s.rotation, spec[n].com); return [s.position.x + o[0], s.position.y + o[1], s.position.z + o[2]]; };
    const pa = {}, pb = {}, pc = {}; let C = [0, 0, 0], Cv = [0, 0, 0];
    for (const n of names) { pa[n] = com(a, n); pb[n] = com(b, n); pc[n] = com(c, n); const m = spec[n].mass;
      for (let k = 0; k < 3; k++) { C[k] += m * pb[n][k] / M; Cv[k] += m * (pc[n][k] - pa[n][k]) / dt / M; } }
    const sp = Math.hypot(b.v.x, b.v.z); const ax = [b.v.z / sp, 0, -b.v.x / sp];
    const per = {};
    for (const n of names) { const m = spec[n].mass; const r = pb[n].map((x, k) => x - C[k]); const v = pb[n].map((_, k) => (pc[n][k] - pa[n][k]) / dt - Cv[k]);
      const dq = qmul(c.seg[n].rotation, conj(a.seg[n].rotation)); const sgn = dq.w < 0 ? -1 : 1; const w = [2 * sgn * dq.x / dt, 2 * sgn * dq.y / dt, 2 * sgn * dq.z / dt];
      // I w in the world: turn w into the segment frame, scale by the principal moments, turn back.
      const q = b.seg[n].rotation; const wl = rot(conj(q), w); const Iw = rot(q, wl.map((x, k) => x * spec[n].inertia[k]));
      const Lv = cross(r, v).map((x, k) => m * x + Iw[k]); per[n] = Lv[0] * ax[0] + Lv[2] * ax[2]; }
    frame.push({ t: b.t, sp, per, touch: b.L || b.R, L: b.L, R: b.R, run: b.run, launched: b.launched, a16: b.a16, a29: b.a29, hip: b.seg.lowerTrunk.position, feet: { left: b.seg["foot.left"].position, right: b.seg["foot.right"].position }, v: b.v }); }
  // Running stances: one sole down alone, from its touch to its leaving; their ground moment (the total's change over it).
  for (const side of ["left", "right"]) { const key = side === "left" ? "L" : "R", other = side === "left" ? "R" : "L";
    let i = 1;
    while (i < frame.length) { const f = frame[i], p = frame[i - 1]; if (!f || !p || !(f[key] && !p[key]) || f.run === false) { i++; continue; }
      let j = i; while (j + 1 < frame.length && frame[j + 1] && frame[j + 1][key]) j++;
      const seg = frame.slice(i, j + 1); i = j + 1; if (seg.length < 5) continue;
      const tot = (g) => names.reduce((s, n) => s + g.per[n], 0);
      const a = seg[0], b = seg[seg.length - 1]; const T = b.t - a.t; const sp = a.sp; const ux = a.v.x / sp, uz = a.v.z / sp;
      const al = (g) => (g.feet[side].x - g.hip.x) * ux + (g.feet[side].z - g.hip.z) * uz;
      const swingAct = seg.reduce((s, g) => s + (side === "left" ? g.a29 : g.a16), 0) / seg.length;
      const bearAct = seg.reduce((s, g) => s + (side === "left" ? g.a16 : g.a29), 0) / seg.length;
      const launchedAt = seg.findIndex((g) => g.launched);
      STANCES.push({ id, t: a.t, sp, T, moment: (tot(b) - tot(a)) / T, L0: tot(a), first: al(a), last: al(b), swingAct, bearAct, launchShare: launchedAt < 0 ? 1 : launchedAt / seg.length, double: seg.filter((g) => g[other]).length / seg.length }); } }
}

const S = STANCES.filter((s) => s.sp >= lo && s.sp <= hi).sort((a, b) => a.moment - b.moment); const n = S.length;
const groups = { "bottom fifth": S.slice(0, Math.floor(n / 5)), "middle": S.slice(Math.floor(2 * n / 5), Math.floor(3 * n / 5)), "top fifth": S.slice(Math.floor(4 * n / 5)) };
const K = ["moment", "L0", "sp", "T", "first", "last", "swingAct", "bearAct", "launchShare", "double"];
console.log(`${lo}-${hi} m/s: ${n} running stances by their ground moment (N m, + forward)`); console.log("group".padEnd(13) + K.map((k) => k.padStart(11)).join(""));
for (const [g, a] of Object.entries(groups)) console.log(g.padEnd(13) + K.map((k) => (a.reduce((s, x) => s + x[k], 0) / a.length).toFixed(k === "moment" ? 0 : 2).padStart(11)).join(""));
// Successive running stances in a trial (both in band, the second within 0.45 s of the first): how L at touchdown follows.
const byTrial = {}; for (const s of STANCES) (byTrial[s.id] ??= []).push(s);
const pairs = []; for (const a of Object.values(byTrial)) { a.sort((x, y) => x.t - y.t); for (let k = 0; k + 1 < a.length; k++) { const x = a[k], y = a[k + 1];
  if (x.sp < lo || x.sp > hi || y.t - x.t > 0.45) continue; pairs.push([x.L0, y.L0]); } }
const mx = pairs.reduce((s, p) => s + p[0], 0) / pairs.length, my = pairs.reduce((s, p) => s + p[1], 0) / pairs.length;
const sxy = pairs.reduce((s, p) => s + (p[0] - mx) * (p[1] - my), 0), sxx = pairs.reduce((s, p) => s + (p[0] - mx) ** 2, 0), syy = pairs.reduce((s, p) => s + (p[1] - my) ** 2, 0);
console.log(`successive touchdowns: ${pairs.length} pairs, L mean ${mx.toFixed(1)}, next = ${(my - sxy / sxx * mx).toFixed(1)} + ${(sxy / sxx).toFixed(2)} L (r ${(sxy / Math.sqrt(sxx * syy)).toFixed(2)}), sd ${Math.sqrt(sxx / pairs.length).toFixed(1)}`);
// The momentum each stance leaves with (L at touchdown plus its moment over its time), against its features.
const E = STANCES.filter((s) => s.sp >= lo && s.sp <= hi).map((s) => ({ ...s, end: s.L0 + s.moment * s.T }));
const corr = (k) => { const mx = E.reduce((s, x) => s + x[k], 0) / E.length, my = E.reduce((s, x) => s + x.end, 0) / E.length;
  let sxy = 0, sxx = 0, syy = 0; for (const x of E) { sxy += (x[k] - mx) * (x.end - my); sxx += (x[k] - mx) ** 2; syy += (x.end - my) ** 2; }
  return `${k} r ${(sxy / Math.sqrt(sxx * syy)).toFixed(2)} (slope ${(sxy / sxx).toFixed(1)})`; };
console.log(`L leaving: mean ${(E.reduce((s, x) => s + x.end, 0) / E.length).toFixed(1)}; ` + ["L0", "sp", "T", "first", "last", "swingAct", "bearAct", "launchShare"].map(corr).join(", "));
