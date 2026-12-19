// Each trunk segment's tilt (deg, + forward along the run) less its own median standing tilt (the first 0.9 s), while running
// at 2.5+ m/s: 10/50/90%. And the head's place ahead of the lower trunk's, m (+ ahead), the same way.
const all = require(require("path").resolve(process.argv[2])); const B = "body.mind.layers.motor.balance.", V = "body.mind.layers.view.segments.";
const axis = (q) => { const { x, y, z, w } = q; return [2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x)]; };
const P = (r, ix, q) => { let v = r[ix(q)]; if (typeof v === "string" && (v[0] === "{" || v[0] === "[")) { try { v = JSON.parse(v); } catch { v = null; } } return v; };
const segs = ["lowerTrunk", "middleTrunk", "upperTrunk", "head"]; const out = Object.fromEntries(segs.map((s) => [s, []])); const headAhead = [], headStand = [];
for (const t of Object.values(all)) { const ix = (q) => t.paths.indexOf(q) + 1; let fx = 0, fz = 0;
  for (const r of t.rows) if (P(r, ix, B + "step.running")) { const v = P(r, ix, B + "reading.velocity"); fx += v.x; fz += v.z; } const n = Math.hypot(fx, fz); fx /= n; fz /= n;
  const tilt = (r, s) => { const g = P(r, ix, V + s); if (!g) return NaN; const u = axis(g.rotation); return Math.atan2(-(u[0] * fx + u[2] * fz), -u[1]) * 57.3; };
  const ahead = (r) => { const h = P(r, ix, V + "head"), l = P(r, ix, V + "lowerTrunk"); if (!h || !l || !h.position) return NaN; return (h.position.x - l.position.x) * fx + (h.position.z - l.position.z) * fz; };
  const stand = Object.fromEntries(segs.map((s) => { const xs = t.rows.filter((r) => r[0] < 0.9).map((r) => tilt(r, s)).filter((x) => !isNaN(x)).sort((a, b) => a - b); return [s, xs[xs.length >> 1]]; }));
  t.rows.filter((r) => r[0] < 0.9).forEach((r) => headStand.push(ahead(r)));
  for (const r of t.rows) { if (!P(r, ix, B + "step.running")) continue; const v = P(r, ix, B + "reading.velocity"); if (Math.hypot(v.x, v.z) < 2.5) continue;
    for (const s of segs) out[s].push(tilt(r, s) - stand[s]); headAhead.push(ahead(r)); } }
const q = (xs, p) => { const s = xs.filter((x) => !isNaN(x)).sort((a, b) => a - b); return s.length ? s[Math.floor(p * (s.length - 1))].toFixed(2) : "-"; };
for (const s of segs) console.log(s.padEnd(12), [0.1, 0.5, 0.9].map((p) => q(out[s], p)).join("  "));
console.log("head ahead of lower trunk, m: standing", q(headStand, 0.5), " running", [0.1, 0.5, 0.9].map((p) => q(headAhead, p)).join("  "));
