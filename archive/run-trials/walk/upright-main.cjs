// From the running state's entry: seconds until the centre is under 0.6 m (or the trace ends), and under the down line (0.764);
// and the lower trunk's tilt while running at 1.5+ m/s, median and 90%.
const all = require(require("path").resolve(process.argv[2])); const B = "body.mind.layers.motor.balance.", V = "body.mind.layers.view.segments.";
const axis = (q) => { const { x, y, z, w } = q; return [2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x)]; };
const P = (r, ix, q) => { let v = r[ix(q)]; if (typeof v === "string" && (v[0] === "{" || v[0] === "[")) { try { v = JSON.parse(v); } catch { const m = v.match(/"rotation":(\{[^}]*\})/); v = m ? { rotation: JSON.parse(m[1]) } : null; } } return v; };
const ran = [], downAt = [], tilts = [];
for (const t of Object.values(all)) { const ix = (q) => t.paths.indexOf(q) + 1; let en = null, fell = null, down = null;
  for (const r of t.rows) { if (en === null && Math.hypot(P(r, ix, B + "reading.velocity").x, P(r, ix, B + "reading.velocity").z) > 1.5) en = r[0]; if (en === null || fell !== null) continue; const c = P(r, ix, B + "reading.centre");
    if (down === null && c.y < 0.764) down = r[0] - en; if (c.y < 0.6) { fell = r[0]; continue; }
    const v = P(r, ix, B + "reading.velocity"); const q = ix(V + "lowerTrunk") ? P(r, ix, V + "lowerTrunk") : P(r, ix, V + "lowerTrunk.rotation"); const R = q && (q.rotation ?? q);
    if (Math.hypot(v.x, v.z) >= 1.5 && R && R.w !== undefined) { const u = axis(R); tilts.push(Math.atan2(-(u[0] * v.x + u[2] * v.z) / Math.hypot(v.x, v.z), -u[1]) * 57.3); } }
  if (en !== null) { ran.push((fell ?? t.rows[t.rows.length - 1][0]) - en); downAt.push(down ?? (t.rows[t.rows.length - 1][0] - en)); } }
const mean = (xs) => (xs.reduce((a, b) => a + b, 0) / xs.length).toFixed(2); const pct = (xs, p) => { const s = [...xs].sort((a, b) => a - b); return s[Math.floor(p * (s.length - 1))].toFixed(0); };
console.log(`${ran.length} runs: seconds to under 0.6 m ${mean(ran)}; to under the down line ${mean(downAt)}; trunk tilt at 1.5+ m/s median ${pct(tilts, 0.5)}°, 10% ${pct(tilts, 0.1)}°, 90% ${pct(tilts, 0.9)}° (+ forward)`);
