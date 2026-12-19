// Single-support running stances at 1.4+ m/s, by tenths: the ground's force along the run and up, N (any row spacing).
const all = require(require("path").resolve(process.argv[2])); const B = "body.mind.layers.motor.balance.";
const P = (r, ix, q) => { let v = r[ix(q)]; if (typeof v === "string" && (v[0] === "{" || v[0] === "[")) { try { v = JSON.parse(v); } catch { v = null; } } return v; };
const ot2 = (sd) => sd === "left" ? "right" : "left";
const T = Array.from({ length: 10 }, () => ({ fx: [], fy: [] })); let n = 0, sum = 0;
for (const t of Object.values(all)) { const ix = (q) => t.paths.indexOf(q) + 1; const rows = t.rows; const on = (r, sd) => P(r, ix, B + "step.underway.phase") === "swing" && !P(r, ix, B + "step.underway.flown") && P(r, ix, B + "step.underway.swing.foot") === "foot." + ot2(sd);
  for (const [sd, ot] of [["left", "right"], ["right", "left"]]) for (let i = 1; i < rows.length; i++) { if (!on(rows[i], sd) || on(rows[i - 1], sd)) continue;
    let j = i; while (j + 1 < rows.length && on(rows[j + 1], sd)) j++; if (rows[j][0] - rows[i][0] < 0.08 || !P(rows[i], ix, B + "step.running") || P(rows[i], ix, B + "reading.centre").y < 0.75) { i = j; continue; }
    
    const v0 = P(rows[i], ix, B + "reading.velocity"), sp = Math.hypot(v0.x, v0.z); if (sp < 1.4) { i = j; continue; } const ux = v0.x / sp, uz = v0.z / sp; n++;
    const v1 = P(rows[j], ix, B + "reading.velocity"); sum += (v1.x * ux + v1.z * uz) - sp;
    for (let k = i + 1; k <= j; k++) { const v = P(rows[k], ix, B + "reading.velocity"), w = P(rows[k - 1], ix, B + "reading.velocity"), dt = rows[k][0] - rows[k - 1][0];
      const x = T[Math.min(9, Math.floor(10 * (k - i) / (j - i + 1)))]; x.fx.push(79 * ((v.x - w.x) * ux + (v.z - w.z) * uz) / dt); x.fy.push(79 * ((v.y - w.y) / dt + 9.81)); } i = j; } }
const med = (xs) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[s.length >> 1].toFixed(0) : "-"; };
console.log(`${n} stances, speed gained each ${(sum / n).toFixed(3)} m/s; along the run by tenths: ${T.map((x) => med(x.fx)).join(" ")}`);
