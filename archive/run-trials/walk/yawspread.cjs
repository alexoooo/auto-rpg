// From a run row's file: while running at 2+ m/s, the lower trunk's yaw against the run's way (deg), 10/50/90%, taking its
// forward axis from the standing pose.
const all = require(require("path").resolve(process.argv[2])); const B = "body.mind.layers.motor.balance.";
const P = (r, ix, q) => { let v = r[ix(q)]; if (typeof v === "string" && (v[0] === "{" || v[0] === "[")) { try { v = JSON.parse(v); } catch { v = null; } } return v; };
const rot = (q, v) => { const { x, y, z, w } = q; return [(1 - 2 * (y * y + z * z)) * v[0] + 2 * (x * y - w * z) * v[1] + 2 * (x * z + w * y) * v[2], 0, 2 * (x * z - w * y) * v[0] + 2 * (y * z + w * x) * v[1] + (1 - 2 * (x * x + y * y)) * v[2]]; };
const yaws = [];
for (const t of Object.values(all)) { const ix = (q) => t.paths.indexOf(q) + 1; const rows = t.rows; if (!rows) continue; let fx = 0, fz = 0;
  for (const r of rows) if (P(r, ix, B + "step.running")) { const v = P(r, ix, B + "reading.velocity"); fx += v.x; fz += v.z; } const n = Math.hypot(fx, fz); if (!n) continue; fx /= n; fz /= n;
  const Q = (r) => P(r, ix, "body.mind.layers.view.segments.lowerTrunk.rotation"); const r0 = rows.find((r) => r[0] > 0.5 && Q(r)); let best = null;
  for (const a of [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]]) { const w = rot(Q(r0), a); const d = w[0] * fx + w[2] * fz; if (!best || d > best.d) best = { a, d }; }
  for (const r of rows) { if (!P(r, ix, B + "step.running") || P(r, ix, B + "reading.centre").y < 0.75) continue; const v = P(r, ix, B + "reading.velocity"); if (Math.hypot(v.x, v.z) < 2) continue;
    const f = rot(Q(r), best.a); yaws.push(Math.atan2(f[0] * fz - f[2] * fx, f[0] * fx + f[2] * fz) * 57.3); } }
const q = (xs, p) => { const s = [...xs].sort((a, b) => a - b); return s[Math.floor(p * (s.length - 1))].toFixed(1); };
console.log(`pelvis yaw 10/50/90% ${q(yaws, .1)} ${q(yaws, .5)} ${q(yaws, .9)}; n ${yaws.length}`);
