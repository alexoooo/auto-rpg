// At 1.8+ m/s: a swinging foot that comes back down to the ground in the first half of its swing after leaving it (a stub
// behind), per 100 swings; and where it touches against the centre.
const all = require(require("path").resolve(process.argv[2])); const B = "body.mind.layers.motor.balance.";
const P = (r, ix, q) => { let v = r[ix(q)]; if (typeof v === "string" && (v[0] === "{" || v[0] === "[")) { try { v = JSON.parse(v); } catch { v = null; } } return v; };
let swings = 0, stubs = 0; const at = [];
for (const t of Object.values(all)) { const ix = (q) => t.paths.indexOf(q) + 1; const rows = t.rows; let foot = null, off = false, start = 0, hit = false;
  for (let i = 1; i < rows.length; i++) { const r = rows[i]; const c = P(r, ix, B + "reading.centre"); if (c.y < 0.75) break; const v = P(r, ix, B + "reading.velocity"), sp = Math.hypot(v.x, v.z);
    const f = P(r, ix, B + "step.underway.swing.foot"); if (f !== foot) { foot = f; off = false; hit = false; start = r[0]; if (f && sp >= 1.8 && P(r, ix, B + "step.running")) swings++; else foot = null; continue; }
    if (!foot) continue; const down = P(r, ix, B + "reading.ends." + foot + ".touching"); if (!down) off = true;
    else if (off && !hit && r[0] - start < 0.15) { hit = true; stubs++; const m = P(r, ix, B + "reading.ends." + foot + ".middle"); if (m) at.push(((m.x - c.x) * v.x + (m.z - c.z) * v.z) / sp); } } }
const med = (xs) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[s.length >> 1].toFixed(2) : "-"; };
console.log(`${swings} swings at 1.8+ m/s; back down within 0.15 s of starting, after leaving: ${stubs} (${(100 * stubs / swings).toFixed(1)} per 100), at ${med(at)} from the centre`);
