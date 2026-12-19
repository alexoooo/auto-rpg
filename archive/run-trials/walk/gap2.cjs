// Running stances' second half, before the stop's order: the plan's vertical acceleration less the body's, and the solve's vertical miss.
const B = "body.mind.layers.motor.balance.";
let n = 0, gap = 0, miss = 0, pa = 0, ba = 0, hgap = 0, hmiss = 0, amiss = 0;
for (const file of process.argv.slice(2)) { const all = require(require("path").resolve(file));
  for (const t of Object.values(all)) { const ix = (q) => t.paths.indexOf(q) + 1; const P = (r, q) => { let v = r[ix(q)]; if (typeof v === "string" && v[0] === "{") v = JSON.parse(v); return v; };
    const R = t.rows;
    for (const sd of ["left", "right"]) { const l = (r) => (P(r, B + "reading.ends.foot." + sd + ".load") ?? 0) > 0.33;
      for (let j = 1; j < R.length; j++) { if (!(!l(R[j - 1]) && l(R[j]) && P(R[j], B + "step.running") && P(R[j], "script.orders.move"))) continue;
        let e = j; while (e < R.length - 1 && l(R[e])) e++; if (e - j < 4) continue;
        for (let q = Math.max(j + 2, Math.ceil((j + e) / 2)); q < e; q++) { const dt = R[q + 1][0] - R[q][0];
          const a1 = (P(R[q + 1], B + "reading.planVelocity").y - P(R[q], B + "reading.planVelocity").y) / dt, a2 = (P(R[q + 1], B + "reading.velocity").y - P(R[q], B + "reading.velocity").y) / dt;
          const v = P(R[q], B + "reading.velocity"), sp = Math.hypot(v.x, v.z) || 1, along = (w) => (w.x * v.x + w.z * v.z) / sp;
          const p0 = P(R[q], B + "reading.planVelocity"), p1 = P(R[q + 1], B + "reading.planVelocity"), v1 = P(R[q + 1], B + "reading.velocity");
          hgap += (along(p1) - along(p0)) / dt - (along(v1) - along(v)) / dt; const m = P(R[q], B + "plan.missed"); hmiss += along(m); amiss += Math.hypot(m.x, m.y, m.z);
          n++; pa += a1; ba += a2; gap += a1 - a2; miss += P(R[q], B + "plan.missed").y; } } } } }
console.log(`${n} frames: plan's vertical acceleration ${(pa / n).toFixed(1)} m/s², body's ${(ba / n).toFixed(1)}, gap ${(gap / n).toFixed(1)}; the solve's vertical miss ${(miss / n).toFixed(0)} N; along the travel, the gap ${(hgap / n).toFixed(1)} m/s², the miss ${(hmiss / n).toFixed(0)} N; the miss's size ${(amiss / n).toFixed(0)} N`);
