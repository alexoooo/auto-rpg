// Each trial from its running entry: every 0.2 s the trunk's tilt (deg, + forward), the speed and the centre's height, until it falls.
const all = require(require("path").resolve(process.argv[2])); const B = "body.mind.layers.motor.balance.", V = "body.mind.layers.view.segments.";
const axis = (q) => { const { x, y, z, w } = q; return [2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x)]; };
const P = (r, ix, q) => { let v = r[ix(q)]; if (typeof v === "string" && (v[0] === "{" || v[0] === "[")) { try { v = JSON.parse(v); } catch { const m = v.match(/"rotation":(\{[^}]*\})/); v = m ? { rotation: JSON.parse(m[1]) } : null; } } return v; };
let n = 0;
for (const t of Object.values(all)) { if (n++ >= +(process.argv[3] ?? 4)) break; const ix = (q) => t.paths.indexOf(q) + 1; let en = null, next = 0; const out = [];
  for (const r of t.rows) { if (en === null && P(r, ix, B + "step.running")) en = r[0]; if (en === null || r[0] - en < next) continue; next += 0.2;
    const c = P(r, ix, B + "reading.centre"), v = P(r, ix, B + "reading.velocity"); const q = P(r, ix, V + "lowerTrunk"); const R = q && (q.rotation ?? q); const sp = Math.hypot(v.x, v.z);
    const u = axis(R); const tilt = Math.atan2(-(u[0] * v.x + u[2] * v.z) / Math.max(sp, 1e-6), -u[1]) * 57.3; out.push(`${tilt.toFixed(0)}/${sp.toFixed(1)}/${c.y.toFixed(2)}`); if (c.y < 0.6) break; }
  console.log(out.slice(0, 18).join(" ")); }
