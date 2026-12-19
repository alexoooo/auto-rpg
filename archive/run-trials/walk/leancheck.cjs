// plan.lean's lean (rad) against the lower trunk's tilt (view axis, + forward), running at 1.5+ m/s: pairs at the tilt's 10/50/90%.
const all = require(require("path").resolve(process.argv[2])); const B = "body.mind.layers.motor.balance.", V = "body.mind.layers.view.segments.";
const axis = (q) => { const { x, y, z, w } = q; return [2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x)]; };
const P = (r, ix, q) => { let v = r[ix(q)]; if (typeof v === "string" && (v[0] === "{" || v[0] === "[")) { try { v = JSON.parse(v); } catch { const m = v.match(/"rotation":(\{[^}]*\})/); v = m ? { rotation: JSON.parse(m[1]) } : null; } } return v; };
const pairs = [];
for (const t of Object.values(all)) { const ix = (q) => t.paths.indexOf(q) + 1;
  for (const r of t.rows) { if (!P(r, ix, B + "step.running")) continue; const v = P(r, ix, B + "reading.velocity"); const sp = Math.hypot(v.x, v.z); if (sp < 1.5) continue;
    const seg = P(r, ix, V + "lowerTrunk"); const l = String(r[ix(B + "plan.lean")] ?? ""); if (!seg || !l) continue; const u = axis(seg.rotation ?? seg);
    const tilt = Math.atan2(-(u[0] * v.x + u[2] * v.z) / sp, -u[1]); pairs.push([tilt, +l.split("|")[0]]); } }
pairs.sort((a, b) => a[0] - b[0]); for (const q of [0.1, 0.5, 0.9]) { const p = pairs[Math.floor(q * pairs.length)]; console.log(`tilt ${(p[0] * 57.3).toFixed(0)}° lean ${(p[1] * 57.3).toFixed(0)}°`); }
