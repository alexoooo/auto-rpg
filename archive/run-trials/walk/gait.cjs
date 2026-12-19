// Running strides by speed: single stance and flight times, the centre's rise from stance low to flight high, its upward speed
// as the last foot leaves, and the swinging foot's highest over its lowest.
const all = require(require("path").resolve(process.argv[2])); const B = "body.mind.layers.motor.balance.", V = "body.mind.layers.view.segments.";
const P = (r, ix, q) => { let v = r[ix(q)]; if (typeof v === "string" && (v[0] === "{" || v[0] === "[")) { try { v = JSON.parse(v); } catch { const m = v.match(/"position":(\{[^}]*\})/); v = m ? { position: JSON.parse(m[1]) } : null; } } return v; };
const S = [];
for (const t of Object.values(all)) { const ix = (q) => t.paths.indexOf(q) + 1; const rows = t.rows; if (!ix(V + "foot.left")) continue;
  const n = (r) => ["left", "right"].filter((sd) => P(r, ix, B + "reading.ends.foot." + sd + ".touching"));
  const fy = (r, sd) => { const f = P(r, ix, V + "foot." + sd); return (f.position ?? f).y; };
  // a stride: single stance on one foot, then flight, then the other foot lands
  for (let i = 1; i < rows.length; i++) { const a = n(rows[i]); if (a.length !== 1 || n(rows[i - 1]).length === 1) continue; const sd = a[0];
    let j = i; while (j + 1 < rows.length && n(rows[j + 1]).length === 1 && n(rows[j + 1])[0] === sd) j++;
    let k = j + 1; while (k < rows.length && n(rows[k]).length === 0) k++;
    if (k >= rows.length || k === j + 1 || n(rows[k])[0] === sd || P(rows[i], ix, B + "reading.centre").y < 0.75 || P(rows[i], ix, B + "step.running") === false) continue;
    const st = rows[j][0] - rows[i][0], fl = rows[k][0] - rows[j][0]; if (st < 0.08 || fl < 0.02) continue;
    const v = P(rows[i], ix, B + "reading.velocity"), sp = Math.hypot(v.x, v.z); let lo = 9, hi = -9, fLo = 9, fHi = -9; const ot = sd === "left" ? "right" : "left";
    for (let q = i; q <= j; q++) lo = Math.min(lo, P(rows[q], ix, B + "reading.centre").y); for (let q = j; q <= k; q++) hi = Math.max(hi, P(rows[q], ix, B + "reading.centre").y);
    for (let q = i; q <= k; q++) { const y = fy(rows[q], ot); fLo = Math.min(fLo, y); fHi = Math.max(fHi, y); }
    S.push({ sp, st, fl, rise: hi - lo, up: P(rows[j], ix, B + "reading.velocity").y, foot: fHi - fLo }); i = j; } }
const med = (xs) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[s.length >> 1].toFixed(3) : "-"; };
for (const [a, b] of [[1.5, 2], [2, 2.5], [2.5, 3.5], [3.5, 9]]) { const x = S.filter((q) => q.sp >= a && q.sp < b); if (!x.length) continue;
  console.log(`${a}-${b} m/s: ${x.length} strides; stance ${med(x.map(q => q.st))} s, flight ${med(x.map(q => q.fl))} s, centre rise ${med(x.map(q => q.rise))} m, up at take-off ${med(x.map(q => q.up))} m/s, swing foot up ${med(x.map(q => q.foot))} m`); }
