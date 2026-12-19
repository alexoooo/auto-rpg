// Single-stance running frames (one sole bearing, not its landing's first two frames): the force the body lost, m(asked - body's
// acceleration) with asked = the plan's acceleration + old miss/m, against the old report (plan.missed) and the truer (plan.truer);
// vertical and along the travel: means, and the least-squares slope and fit of the loss on each.
const B = "body.mind.layers.motor.balance.";
const rows = [];
for (const file of process.argv.slice(2)) { const all = require(require("path").resolve(file));
  for (const t of Object.values(all)) { const ix = (q) => t.paths.indexOf(q) + 1; const P = (r, q) => { let v = r[ix(q)]; if (typeof v === "string" && v[0] === "{") v = JSON.parse(v); return v; };
    const R = t.rows; let since = 0;
    for (let q = 1; q < R.length - 1; q++) { const ld = ["left", "right"].map((sd) => (P(R[q], B + "reading.ends.foot." + sd + ".load") ?? 0) > 0.33);
      since = ld[0] !== ld[1] ? since + 1 : 0;
      if (since < 3 || !P(R[q], B + "step.running") || !P(R[q], "script.orders.move")) continue;
      const nx = ["left", "right"].map((sd) => (P(R[q + 1], B + "reading.ends.foot." + sd + ".load") ?? 0) > 0.33); if (nx[0] === nx[1]) continue;
      const m = P(R[q], B + "plan.mass"), dt = R[q + 1][0] - R[q][0]; const tr = (P(R[q], B + "plan.truer") ?? "").split(",").map(Number); if (tr.length < 3 || !m) continue;
      const v0 = P(R[q], B + "reading.velocity"), v1 = P(R[q + 1], B + "reading.velocity"), p0 = P(R[q], B + "reading.planVelocity"), p1 = P(R[q + 1], B + "reading.planVelocity"), om = P(R[q + 1], B + "plan.missed");
      const sp = Math.hypot(v0.x, v0.z) || 1, al = (w) => (w.x * v0.x + w.z * v0.z) / sp;
      const lossY = m * ((p1.y - p0.y) / dt - (v1.y - v0.y) / dt) + om.y, lossA = m * ((al(p1) - al(p0)) / dt - (al(v1) - al(v0)) / dt) + al(om);
      const tv = { x: tr[0], y: tr[1], z: tr[2] };
      rows.push({ lossY, lossA, oldY: om.y, oldA: al(om), newY: tv.y, newA: al(tv) }); } } }
const mean = (k) => rows.reduce((s, r) => s + r[k], 0) / rows.length;
const fit = (y, x) => { const my = mean(y), mx = mean(x); let sxy = 0, sxx = 0, syy = 0; for (const r of rows) { sxy += (r[x] - mx) * (r[y] - my); sxx += (r[x] - mx) ** 2; syy += (r[y] - my) ** 2; } return `slope ${(sxy / sxx).toFixed(2)}, r ${(sxy / Math.sqrt(sxx * syy)).toFixed(2)}`; };
console.log(`${rows.length} frames, mass ${0}`);
for (const [d, L, O, N] of [["vertical", "lossY", "oldY", "newY"], ["along", "lossA", "oldA", "newA"]])
  console.log(`  ${d.padEnd(8)}: lost ${mean(L).toFixed(0)} N; old report ${mean(O).toFixed(0)} N (${fit(L, O)}); truer ${mean(N).toFixed(0)} N (${fit(L, N)})`);
