// Running stances before the stop's order: from touchdown to the plan's launch (underway.launched), and from it to the sole's unload;
// the body's and the plan's vy at the launch; stances the sole left unlaunched. Grouped by a fall within 1 s of the stance's end.
const B = "body.mind.layers.motor.balance."; const V = "body.mind.layers.view.";
const g = {};
for (const file of process.argv.slice(2)) { const all = require(require("path").resolve(file));
  for (const t of Object.values(all)) { const ix = (q) => t.paths.indexOf(q) + 1; const P = (r, q) => { let v = r[ix(q)]; if (typeof v === "string" && v[0] === "{") v = JSON.parse(v); return v; };
    const R = t.rows; let down = Infinity; for (const r of R) if (down === Infinity && P(r, V + "down")) down = r[0];
    for (const sd of ["left", "right"]) { const l = (r) => (P(r, B + "reading.ends.foot." + sd + ".load") ?? 0) > 0.33;
      for (let j = 1; j < R.length; j++) { if (R[j][0] > down || !(!l(R[j - 1]) && l(R[j]) && P(R[j], B + "step.running") && P(R[j], "script.orders.move"))) continue;
        let e = j; while (e < R.length - 1 && l(R[e])) e++; if (e - j < 3) continue;
        let k = -1; for (let q = j + 1; q <= e; q++) if (P(R[q], B + "step.underway.launched")) { k = q; break; }
        const key = down - R[e][0] < 1 ? "down in 1 s" : "not"; const a = g[key] ??= { n: 0, un: 0, toL: 0, LtoU: 0, bvy: 0, pvy: 0, len: 0 };
        a.n++; a.len += R[e][0] - R[j][0];
        if (k < 0) { a.un++; continue; }
        a.toL += R[k][0] - R[j][0]; a.LtoU += R[e][0] - R[k][0]; a.bvy += P(R[k], B + "reading.velocity").y; a.pvy += P(R[k], B + "reading.planVelocity").y; } } } }
for (const [k, a] of Object.entries(g)) { const m = a.n - a.un;
  console.log(`  ${k.padEnd(12)} ${String(a.n).padStart(4)} stances, length ${(a.len / a.n).toFixed(3)}; unlaunched ${(100 * a.un / a.n).toFixed(0)}%; touch to launch ${(a.toL / m).toFixed(3)} s, launch to unload ${(a.LtoU / m).toFixed(3)} s; vy at launch, body ${(a.bvy / m).toFixed(2)}, plan ${(a.pvy / m).toFixed(2)}`); }
