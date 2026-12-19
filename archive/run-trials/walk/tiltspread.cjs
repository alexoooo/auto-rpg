// From a run row's file: while running at 2+ m/s, the trunk's tilt against standing (deg): 10/50/90%, and the median per-trial
// spread (90%-10%) of the tilt's change over 0.1 s.
const all = require(require("path").resolve(process.argv[2])); const B = "body.mind.layers.motor.balance.";
const axis = (q) => { const { x, y, z, w } = q; return [2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x)]; };
const P = (r, ix, q) => { let v = r[ix(q)]; if (typeof v === "string" && (v[0] === "{" || v[0] === "[")) { try { v = JSON.parse(v); } catch { v = null; } } return v; };
const tilts = [], rates = [];
for (const t of Object.values(all)) { const ix = (q) => t.paths.indexOf(q) + 1; const rows = t.rows; if (!rows) continue; let fx = 0, fz = 0;
  for (const r of rows) if (P(r, ix, B + "step.running")) { const v = P(r, ix, B + "reading.velocity"); fx += v.x; fz += v.z; } const n = Math.hypot(fx, fz); if (!n) continue; fx /= n; fz /= n;
  const tilt = (r) => { const q = P(r, ix, "body.mind.layers.view.segments.lowerTrunk.rotation"); if (!q) return NaN; const u = axis(q); return Math.atan2(-(u[0] * fx + u[2] * fz), -u[1]) * 57.3 + 6.6; };
  let last = null; for (const r of rows) { if (!P(r, ix, B + "step.running") || P(r, ix, B + "reading.centre").y < 0.75) { last = null; continue; } const v = P(r, ix, B + "reading.velocity"); if (Math.hypot(v.x, v.z) < 2) continue;
    const a = tilt(r); tilts.push(a); if (last && r[0] - last[0] >= 0.1) { rates.push(Math.abs(a - last[1])); last = [r[0], a]; } else if (!last) last = [r[0], a]; } }
const q = (xs, p) => { const s = xs.filter((x) => !isNaN(x)).sort((a, b) => a - b); return s[Math.floor(p * (s.length - 1))].toFixed(1); };
console.log(`tilt 10/50/90% ${q(tilts, .1)} ${q(tilts, .5)} ${q(tilts, .9)}; |change over 0.1 s| 50/90% ${q(rates, .5)} ${q(rates, .9)}; n ${tilts.length}`);
