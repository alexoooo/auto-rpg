// One sole bearing, its knee's net torque from the top down (reading.knee) against its delivered torque (pulled), at lags of the
// delivered row; least-squares slope of net on pulled (both in the freedom's sense: net times sign) and their means; by knee speed.
const B = "body.mind.layers.motor.balance.";
for (const file of process.argv.slice(2)) { const all = require(require("path").resolve(file)); const acc = {};
  for (const t of Object.values(all)) { const ix = (q) => t.paths.indexOf(q) + 1; const R = t.rows; const ld = (r, s) => (r[ix(B + "reading.ends.foot." + s + ".load")] ?? 0) > 0.33;
    for (let q = 2; q < R.length - 2; q++) { if (!R[q][ix("script.orders.move")]) continue; const kn = R[q][ix(B + "reading.knee")]; if (!kn) continue;
      if (![q - 1, q, q + 1].every((k) => ld(R[k], "left") !== ld(R[k], "right"))) continue;
      const [net, , , sign, side] = kn.split(","); if (!ld(R[q], side)) continue;
      const tq = R[q][ix(B + "plan.torques")] || ""; const kp = tq.split("|").find((p) => p.startsWith("knee." + side)); const speed = kp ? Math.abs(+kp.split(":")[3]) : 0;
      for (const lag of [-1, 0, 1]) { const o = R[q + lag][ix(B + "reading.knee")]; if (!o) continue; const pulled = +o.split(",")[1]; const n = +net * +sign;
        const key = `${speed < 2 ? "knee under 2 rad/s" : speed < 4 ? "knee 2-4 rad/s   " : "knee 4+ rad/s    "} lag ${lag}`; const a = acc[key] ??= { n: 0, x: 0, y: 0, xy: 0, xx: 0, yy: 0 };
        a.n++; a.x += pulled; a.y += n; a.xy += pulled * n; a.xx += pulled * pulled; a.yy += n * n; } } }
  console.log(file);
  for (const [k, a] of Object.entries(acc).sort()) { const mx = a.x / a.n, my = a.y / a.n; const sxy = a.xy / a.n - mx * my, sxx = a.xx / a.n - mx * mx, syy = a.yy / a.n - my * my;
    console.log(`  ${k}: ${String(a.n).padStart(6)} frames, pulled ${mx.toFixed(0).padStart(5)} N m, net from the top down ${my.toFixed(0).padStart(5)} N m, slope ${(sxy / sxx).toFixed(2)}, r ${(sxy / Math.sqrt(sxx * syy)).toFixed(2)}`); } }
