// Running touchdowns from flight by speed: the centre's height then, and its lowest and highest over the stride after.
const all = require(require("path").resolve(process.argv[2])); const B = "body.mind.layers.motor.balance.";
const P = (r, ix, q) => { let v = r[ix(q)]; if (typeof v === "string" && (v[0] === "{" || v[0] === "[")) { try { v = JSON.parse(v); } catch { v = null; } } return v; };
const S = [];
for (const t of Object.values(all)) { const ix = (q) => t.paths.indexOf(q) + 1; const rows = t.rows; const n = (r) => ["left", "right"].filter((sd) => P(r, ix, B + "reading.ends.foot." + sd + ".touching")).length;
  for (let i = 3; i < rows.length - 40; i++) { if (n(rows[i]) !== 1 || n(rows[i - 1]) !== 0 || n(rows[i - 2]) !== 0 || n(rows[i - 3]) !== 0) continue; if (P(rows[i], ix, B + "step.running") === false) continue;
    const c = P(rows[i], ix, B + "reading.centre"); if (c.y < 0.75) continue; const v = P(rows[i], ix, B + "reading.velocity"); let lo = 9, hi = -9;
    for (let k = i; k < i + 40; k++) { const y = P(rows[k], ix, B + "reading.centre").y; lo = Math.min(lo, y); hi = Math.max(hi, y); }
    S.push({ sp: Math.hypot(v.x, v.z), y: c.y, lo, hi, vy: v.y }); } }
const med = (xs) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[s.length >> 1].toFixed(3) : "-"; };
for (const [a, b] of [[1.5, 2], [2, 2.5], [2.5, 3.5], [3.5, 9]]) { const x = S.filter((q) => q.sp >= a && q.sp < b); if (!x.length) continue;
  console.log(`${a}-${b} m/s: ${x.length} touchdowns; centre at touchdown ${med(x.map(q => q.y))}, falling ${med(x.map(q => q.vy))} m/s; lowest after ${med(x.map(q => q.lo))}`); }
