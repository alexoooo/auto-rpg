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
    L: P(r, B + "ends.foot.left.touching"), R: P(r, B + "ends.foot.right.touching") }));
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
    frame.push({ t: b.t, sp, per, touch: b.L || b.R, L: b.L, R: b.R }); }
  // Steps: touchdown to touchdown (a sole touching where neither was, or the other sole coming down).
  const downs = []; for (let i = 1; i < frame.length; i++) { const f = frame[i], p = frame[i - 1]; if (!f || !p) continue;
    if ((f.L && !p.L && !p.R) || (f.R && !p.R && !p.L)) downs.push({ i, side: f.L && !p.L ? "left" : "right" }); }
  for (let k = 0; k + 1 < downs.length; k++) { const { i: s, side } = downs[k]; const e = downs[k + 1].i; if (downs[k + 1].side === side || e - s < 8 || e - s > 60) continue;
    const seg = frame.slice(s, e); if (seg.some((f) => !f)) continue; const sp = seg.reduce((x, f) => x + f.sp, 0) / seg.length; if (sp < lo || sp > hi) continue;
    steps++;
    seg.forEach((f, j) => { const sum = { trunk: 0, A: 0, B: 0, arms: 0, total: 0 }; for (const n of names) { sum[group(n, "." + side)] += f.per[n]; sum.total += f.per[n]; }
      const bin = bins[Math.min(9, Math.floor(10 * j / seg.length))]; bin.n++; bin.st += f.touch ? 1 : 0; for (const g of G) bin.s[g] += sum[g]; f.sum = sum; });
    for (let j = 1; j < seg.length; j++) { const ph = seg[j].touch && seg[j - 1].touch ? "stance" : !seg[j].touch && !seg[j - 1].touch ? "flight" : null; if (!ph) continue; rn[ph]++;
      for (const g of G) rates[ph][g] = (rates[ph][g] ?? 0) + (seg[j].sum[g] - seg[j - 1].sum[g]) / (seg[j].t - seg[j - 1].t); } } }
console.log(`${lo}-${hi} m/s, ${steps} steps; pitch momentum about the centre, kg m2/s (+ forward), by tenths of a step from its touchdown:`);
console.log("tenth  stance%  " + G.map((g) => g.padStart(7)).join(""));
bins.forEach((b, k) => console.log(String(k).padStart(5), String(Math.round(100 * b.st / b.n)).padStart(7), "  " + G.map((g) => (b.s[g] / b.n).toFixed(2).padStart(7)).join("")));
for (const ph of ["stance", "flight"]) console.log(`mean rate in ${ph} (N m): ` + G.map((g) => `${g} ${(rates[ph][g] / rn[ph]).toFixed(0)}`).join(", "));
