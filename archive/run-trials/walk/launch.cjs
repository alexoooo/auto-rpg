// Each flying stance's launch: the plan's vertical speed and the body's as the step is first marked launched, and the next
// landing's sole ahead of the centre; over the trials of the traces given, frames 720 to the order, and the falls' last ones.
const path = require("path");
const B = "body.mind.layers.motor.balance.";
const rows = [];
for (const file of process.argv.slice(2)) {
  const A = require(path.resolve(file));
  for (const [id, t] of Object.entries(A)) {
    const ix = (q) => t.paths.indexOf(q) + 1;
    const R = t.rows;
    const d = R.findIndex((r) => String(r[ix("body.mind.layers.view.down")]) === "true");
    const end = Math.min(d >= 0 ? d : 1e9, 1800, R.length);
    for (let j = 721; j < end; j++) {
      if (String(R[j][ix(B + "step.underway.launched")]) !== "true" || String(R[j - 1][ix(B + "step.underway.launched")]) === "true") continue;
      const pv = JSON.parse(R[j][ix(B + "reading.planVelocity")]);
      const v = JSON.parse(R[j][ix(B + "reading.velocity")]);
      rows.push({ id: id.slice(0, 8), file: path.basename(file).slice(0, 4), late: d >= 0 && d - j < 150, plan: pv.y, body: v.y, s: (j - (d >= 0 ? d : 0)) / 120 });
    }
  }
}
const q = (xs, p) => { const s = [...xs].sort((a, b) => a - b); return s[Math.floor(p * (s.length - 1))].toFixed(2); };
const all = rows.filter((r) => !r.late);
console.log("launches", all.length, "plan vy p5/50/95/99", q(all.map((r) => r.plan), 0.05), q(all.map((r) => r.plan), 0.5), q(all.map((r) => r.plan), 0.95), q(all.map((r) => r.plan), 0.99),
  "body vy", q(all.map((r) => r.body), 0.05), q(all.map((r) => r.body), 0.5), q(all.map((r) => r.body), 0.95), "plan-body p50/95/99", q(all.map((r) => r.plan - r.body), 0.5), q(all.map((r) => r.plan - r.body), 0.95), q(all.map((r) => r.plan - r.body), 0.99));
for (const r of rows.filter((r) => r.late)) console.log(r.file, r.id, r.s.toFixed(2), "plan", r.plan.toFixed(2), "body", r.body.toFixed(2));
