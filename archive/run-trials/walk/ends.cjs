// Running single stances at 1.4+ m/s by tenths: the share of steps the bearing foot bears on its heel end, front end or flat
// (plan.end: foot|end|heel over flat m|rolled), and the median heel-over-flat, mm (+ the heel up).
const all = require(require("path").resolve(process.argv[2])); const B = "body.mind.layers.motor.balance.";
const P = (r, ix, q) => { let v = r[ix(q)]; if (typeof v === "string" && (v[0] === "{" || v[0] === "[")) { try { v = JSON.parse(v); } catch { v = null; } } return v; };
const T = Array.from({ length: 10 }, () => ({ heel: 0, front: 0, flat: 0, n: 0, h: [] }));
for (const t of Object.values(all)) { const ix = (q) => t.paths.indexOf(q) + 1; const rows = t.rows; const on = (r, sd) => (P(r, ix, B + "reading.ends.foot." + sd + ".load") ?? 0) > 0.33;
  for (const [sd, ot] of [["left", "right"], ["right", "left"]]) for (let i = 1; i < rows.length - 1; i++) { if (!on(rows[i], sd) || on(rows[i - 1], sd)) continue;
    let j = i; while (j + 1 < rows.length - 1 && on(rows[j + 1], sd)) j++; if (rows[j][0] - rows[i][0] < 0.08 || !P(rows[i], ix, B + "step.running") || P(rows[i], ix, B + "reading.centre").y < 0.75) { i = j; continue; }
    const v0 = P(rows[i], ix, B + "reading.velocity"); if (Math.hypot(v0.x, v0.z) < 1.4) { i = j; continue; }
    for (let k = i; k <= j; k++) { const s = String(rows[k][ix(B + "plan.end")] ?? ""); const [foot, end, h] = s.split("|"); if (!foot || !foot.includes(sd)) continue;
      const x = T[Math.min(9, Math.floor(10 * (k - i) / (j - i + 1)))]; x.n++; x[end]++; x.h.push(+h); } i = j; } }
const med = (xs) => { const s = [...xs].sort((a, b) => a - b); return s[s.length >> 1]; };
for (const e of ["heel", "front", "flat"]) console.log(e.padEnd(6) + T.map((x) => (x.n ? Math.round(100 * x[e] / x.n) + "%" : "-").padStart(6)).join(""));
console.log("heel up mm" + T.map((x) => (1000 * med(x.h)).toFixed(0).padStart(6)).join(""));
