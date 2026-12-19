// Pitch momentum forward (kg m^2/s about the velocity's right), by speed: its median and spread, and how fast it changes, over running frames.
const all = require(require("path").resolve(process.argv[2])); const B = "body.mind.layers.motor.balance.";
const P = (r, ix, q) => { let v = r[ix(q)]; if (typeof v === "string" && (v[0] === "{" || v[0] === "[")) { try { v = JSON.parse(v); } catch { v = null; } } return v; };
const bands = {};
for (const t of Object.values(all)) { const ix = (q) => t.paths.indexOf(q) + 1;
  for (const r of t.rows) { if (P(r, ix, B + "step.running") === false) continue; const c = P(r, ix, B + "reading.centre"); if (c.y < 0.75) break;
    const v = P(r, ix, B + "reading.velocity"), L = P(r, ix, B + "reading.momentum"), sp = Math.hypot(v.x, v.z); if (sp < 1) continue;
    const b = sp < 1.5 ? "1-1.5" : sp < 2 ? "1.5-2" : sp < 2.5 ? "2-2.5" : sp < 3.5 ? "2.5-3.5" : "3.5+"; (bands[b] ??= []).push((L.x * v.z - L.z * v.x) / sp); } }
const q = (xs, f) => { const s = [...xs].sort((a, b) => a - b); return s[Math.floor(f * (s.length - 1))].toFixed(1); };
for (const b of ["1-1.5", "1.5-2", "2-2.5", "2.5-3.5", "3.5+"]) { const x = bands[b]; if (!x) continue; console.log(`${b} m/s: ${x.length} frames; pitch L median ${q(x, 0.5)}, 10% ${q(x, 0.1)}, 90% ${q(x, 0.9)}`); }
