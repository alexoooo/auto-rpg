// Running single-support stances at 1.4+ m/s (or walking with "walk"), by tenths: the bearing sole middle's height (mm, from
// its height at the stance's start), its vertical and horizontal speed (mm/s), medians.
const all = require(require("path").resolve(process.argv[2])); const walk = process.argv[3] === "walk"; const B = "body.mind.layers.motor.balance.";
const P = (r, ix, q) => { let v = r[ix(q)]; if (typeof v === "string" && (v[0] === "{" || v[0] === "[")) { try { v = JSON.parse(v); } catch { v = null; } } return v; };
const T = Array.from({ length: 10 }, () => ({ h: [], vy: [], vh: [] }));
for (const t of Object.values(all)) { const ix = (q) => t.paths.indexOf(q) + 1; const rows = t.rows; const on = (r, sd) => (P(r, ix, B + "reading.ends.foot." + sd + ".load") ?? 0) > 0.33;
  for (const [sd, ot] of [["left", "right"], ["right", "left"]]) for (let i = 1; i < rows.length - 1; i++) { if (!on(rows[i], sd) || on(rows[i - 1], sd)) continue;
    let j = i; while (j + 1 < rows.length - 1 && on(rows[j + 1], sd)) j++; if (rows[j][0] - rows[i][0] < 0.08 || !!P(rows[i], ix, B + "step.running") === walk || P(rows[i], ix, B + "reading.centre").y < 0.75) { i = j; continue; }
    const v0 = P(rows[i], ix, B + "reading.velocity"), sp = Math.hypot(v0.x, v0.z); if (walk ? sp < 0.5 || sp > 1.4 : sp < 1.4) { i = j; continue; }
    const m0 = P(rows[i], ix, B + "reading.ends.foot." + sd + ".middle"); if (!m0) { i = j; continue; }
    for (let k = i + 1; k <= j; k++) { if (on(rows[k], ot)) continue; const m = P(rows[k], ix, B + "reading.ends.foot." + sd + ".middle"), n = P(rows[k - 1], ix, B + "reading.ends.foot." + sd + ".middle"); if (!m || !n) continue;
      const dt = rows[k][0] - rows[k - 1][0]; const x = T[Math.min(9, Math.floor(10 * (k - i) / (j - i + 1)))];
      x.h.push(1000 * (m.y - m0.y)); x.vy.push(1000 * (m.y - n.y) / dt); x.vh.push(1000 * Math.hypot(m.x - n.x, m.z - n.z) / dt); } i = j; } }
const med = (xs) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[s.length >> 1].toFixed(0) : "-"; };
for (const [k, n] of [["h", "height mm"], ["vy", "speed up"], ["vh", "speed along"]]) console.log(n.padEnd(12) + T.map((x) => med(x[k]).padStart(6)).join(""));
