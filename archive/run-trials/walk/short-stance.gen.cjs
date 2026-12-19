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
    while (i < frame.length) { const f = frame[i], p = frame[i - 1]; if (!f || !p || !(f[key] && !p[key]) || !f.run) { i++; continue; }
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

const byTrial = {}; for (const s of STANCES) (byTrial[s.id] ??= []).push(s);
const rows = []; for (const a of Object.values(byTrial)) { a.sort((x, y) => x.t - y.t); for (let k = 0; k + 1 < a.length; k++) { const x = a[k], y = a[k + 1]; if (x.sp < lo || x.sp > hi || y.t - x.t > 0.5) continue; rows.push({ T: x.T, next: y.L0, first: x.first }); } }
for (const [a, b] of [[0, 0.1], [0.1, 0.15], [0.15, 0.2], [0.2, 0.25], [0.25, 0.4]]) { const r = rows.filter((q) => q.T >= a && q.T < b); if (!r.length) continue; const n = r.map((q) => q.next).sort((p, q) => p - q);
  const sd = Math.sqrt(n.reduce((s, q) => s + q * q, 0) / n.length - (n.reduce((s, q) => s + q, 0) / n.length) ** 2);
  console.log("stance " + a + "-" + b + " s: n " + r.length + ", first touch " + (r.reduce((s, q) => s + q.first, 0) / r.length).toFixed(2) + " m, next touchdown L median " + n[n.length >> 1].toFixed(1) + ", sd " + sd.toFixed(1) + ", over 10 " + r.filter((q) => q.next > 10).length); }