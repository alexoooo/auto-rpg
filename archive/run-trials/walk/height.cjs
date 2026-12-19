const all = require(require("path").resolve(process.argv[2])); const B = "body.mind.layers.motor.balance."; const V = "body.mind.layers.view.segments.";
const P = (r, ix, q) => { let v = r[ix(q)]; if (typeof v === "string" && (v[0] === "{" || v[0] === "[")) { try { v = JSON.parse(v); } catch { const m = v.match(/"position":(\{[^}]*\})/); v = { position: JSON.parse(m[1]) }; } } return v; };
const bins = Array.from({ length: 11 }, () => ({ n: 0, d: [0, 0, 0, 0, 0, 0, 0], foot: 0 })); let n = 0;
for (const t of Object.values(all)) { const ix = (q) => t.paths.indexOf(q) + 1; const rows = t.rows;
  for (const side of ["left", "right"]) { const key = B + "reading.ends.foot." + side + ".touching", other = B + "reading.ends.foot." + (side === "left" ? "right" : "left") + ".touching";
    for (let i = 1; i < rows.length; i++) { if (!P(rows[i], ix, key) || P(rows[i - 1], ix, key) || !P(rows[i], ix, B + "step.running")) continue;
      let j = i; while (j + 1 < rows.length && P(rows[j + 1], ix, key)) j++; const T = rows[j][0] - rows[i][0]; if (T < 0.08 || T > 0.5) continue;
      const v = P(rows[i], ix, B + "reading.velocity"), sp = Math.hypot(v.x, v.z); if (sp < 1.5 || sp > 2.3 || rows.slice(i, j + 1).some((r) => P(r, ix, other))) continue; n++;
      for (let k = i; k <= j; k++) { const d = P(rows[k], ix, B + "plan.dbg"); if (!Array.isArray(d)) continue; const b = bins[Math.round(10 * (rows[k][0] - rows[i][0]) / T)]; b.n++; d.forEach((x, q) => b.d[q] += x); b.foot += P(rows[k], ix, V + "foot." + side).position.y; } } } }
console.log(n + " stances; heights over the stance foot's segment, m: ceiling (limits)  floor  held  plan  goal  crouch(abs)  centre");
bins.forEach((b, k) => { const f = b.foot / b.n; const d = b.d.map((x) => x / b.n); console.log(String(k).padStart(3) + "  " + [d[0] - f, d[1] - f, d[2] - f, d[3] - f, d[4], d[5], d[6] - f].map((x) => x.toFixed(3).padStart(7)).join("  ")); });
