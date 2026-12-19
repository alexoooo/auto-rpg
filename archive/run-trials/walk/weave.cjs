// Running stances (single, 0.08 s+, at 1.4+ m/s): how far each turns the velocity, deg (median of its size, and the share
// alternating with the stance before), and the sideways impulse that takes, N s (79 kg x the change across the way it came).
const all = require(require("path").resolve(process.argv[2])); const B = "body.mind.layers.motor.balance.";
const P = (r, ix, q) => { let v = r[ix(q)]; if (typeof v === "string" && (v[0] === "{" || v[0] === "[")) { try { v = JSON.parse(v); } catch { v = null; } } return v; };
const turn = [], side = [], fwd = []; let alt = 0, pairs = 0;
for (const t of Object.values(all)) { const ix = (q) => t.paths.indexOf(q) + 1; const rows = t.rows; const on = (r, sd) => (P(r, ix, B + "reading.ends.foot." + sd + ".load") ?? 0) > 0.33;
  const st = [];
  for (const sd of ["left", "right"]) for (let i = 1; i < rows.length - 1; i++) { if (!on(rows[i], sd) || on(rows[i - 1], sd)) continue; let j = i; while (j + 1 < rows.length - 1 && on(rows[j + 1], sd)) j++;
    if (!P(rows[i], ix, B + "step.running") || P(rows[i], ix, B + "reading.centre").y < 0.75 || rows[j][0] - rows[i][0] < 0.08) { i = j; continue; }
    const a = P(rows[i - 1], ix, B + "reading.velocity"), b = P(rows[j + 1], ix, B + "reading.velocity"); const sa = Math.hypot(a.x, a.z); if (sa < 1.4) { i = j; continue; }
    const ang = Math.atan2(a.x * b.z - a.z * b.x, a.x * b.x + a.z * b.z) * 57.3; st.push([rows[i][0], ang]); turn.push(Math.abs(ang));
    side.push(Math.abs(79 * (b.z * a.x - b.x * a.z) / sa)); fwd.push(79 * ((b.x * a.x + b.z * a.z) / sa - sa)); i = j; }
  st.sort((p, q) => p[0] - q[0]); for (let k = 1; k < st.length; k++) { pairs++; if (Math.sign(st[k][1]) !== Math.sign(st[k - 1][1])) alt++; } }
const med = (xs) => { const s = [...xs].sort((a, b) => a - b); return s[s.length >> 1]; };
console.log(`${turn.length} stances: velocity turned median ${med(turn).toFixed(1)} deg, ${(100 * alt / pairs).toFixed(0)}% alternating; sideways impulse median ${med(side).toFixed(1)} N s; along it came median ${med(fwd).toFixed(1)} N s`);
