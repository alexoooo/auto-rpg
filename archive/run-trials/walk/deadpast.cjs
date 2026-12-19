// Single-support running frames with the centre past the bearing sole, at 1.4+ m/s: the share where the centre is falling
// faster than 0.3 m/s, and the ground's upward force then over the body's weight.
const all = require(require("path").resolve(process.argv[2])); const B = "body.mind.layers.motor.balance.";
const P = (r, ix, q) => { let v = r[ix(q)]; if (typeof v === "string" && (v[0] === "{" || v[0] === "[")) { try { v = JSON.parse(v); } catch { v = null; } } return v; };
let past = 0, falling = 0; const g = [];
for (const t of Object.values(all)) { const ix = (q) => t.paths.indexOf(q) + 1; const rows = t.rows; if (!ix(B + "reading.ends.foot.left.middle")) continue;
  for (let i = 1; i < rows.length; i++) { const r = rows[i]; const c = P(r, ix, B + "reading.centre"); if (c.y < 0.75) break; if (P(r, ix, B + "step.running") === false) continue;
    const on = ["left", "right"].filter((sd) => P(r, ix, B + "reading.ends.foot." + sd + ".touching")); if (on.length !== 1) continue;
    const v = P(r, ix, B + "reading.velocity"), sp = Math.hypot(v.x, v.z); if (sp < 1.4) continue; const f = P(r, ix, B + "reading.ends.foot." + on[0] + ".middle");
    if (((c.x - f.x) * v.x + (c.z - f.z) * v.z) / sp <= 0) continue; past++;
    if (v.y < -0.3) { falling++; const w = P(rows[i - 1], ix, B + "reading.velocity"); g.push(((v.y - w.y) / (r[0] - rows[i - 1][0]) + 9.81) / 9.81); } } }
const med = (xs) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[s.length >> 1].toFixed(2) : "-"; };
console.log(`past the sole: ${past} frames; falling faster than 0.3 m/s: ${falling} (${(100 * falling / past).toFixed(1)}%), the ground bearing ${med(g)} of the weight`);
