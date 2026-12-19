// Around the hand-back (the first instant not running after the stop's order): every 0.1 s from 0.3 s before to 1.2 s after,
// the body's speed, the plan's speed, the centre's height, running, and the plan velocity's lead over the body's.
const B = "body.mind.layers.motor.balance.";
const [file, ...names] = process.argv.slice(2); const all = require(require("path").resolve(file));
for (const name of names) { const t = all[name]; const ix = (q) => t.paths.indexOf(q) + 1;
  const P = (r, q) => { const v = r[ix(q)]; return typeof v === "string" && (v[0] === "{" || v[0] === "[") ? JSON.parse(v) : v; };
  let t0 = null, w = null; for (let i = 1; i < t.rows.length; i++) { const r = t.rows[i];
    if (t0 === null && P(t.rows[i - 1], "script.orders.move") && !P(r, "script.orders.move") && r[0] > 5) t0 = r[0];
    if (t0 !== null && w === null && !P(r, B + "step.running")) w = r[0]; }
  console.log(`== ${name} order ${t0} hand-back ${w === null ? "-" : (w - t0).toFixed(2)}`); if (w === null) continue; let last = -1;
  for (const r of t.rows) { if (r[0] < w - 0.3 || r[0] > w + 1.2 || r[0] < last + 0.1) continue; last = r[0];
    const v = P(r, B + "reading.velocity"), p = P(r, B + "plan.velocity"), c = P(r, B + "reading.centre");
    console.log(`${(r[0] - w).toFixed(2)} v ${Math.hypot(v.x, v.z).toFixed(2)} plan ${p ? Math.hypot(p.x, p.z).toFixed(2) : "-"} y ${c.y.toFixed(2)} ${P(r, B + "step.running") ? "R" : "w"} ${P(r, B + "step.underway.phase")}`); } }
