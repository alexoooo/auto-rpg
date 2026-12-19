// Each trial's last 0.7 s before its centre drops under 0.6 m: the step's state, each change on a line.
const all = require(require("path").resolve(process.argv[2])); const B = "body.mind.layers.motor.balance.";
const P = (r, ix, q) => { let v = r[ix(q)]; if (typeof v === "string" && v[0] === "{") { try { v = JSON.parse(v); } catch { v = null; } } return v; };
for (const [id, t] of Object.entries(all)) { const ix = (q) => t.paths.indexOf(q) + 1; const rows = t.rows;
  const e = rows.findIndex((r) => P(r, ix, B + "reading.centre").y < 0.6); if (e < 0) { console.log(id.slice(0, 4), "stands"); continue; }
  console.log("==", id.slice(0, 4), "falls at", rows[e][0].toFixed(2)); let last = "";
  for (let i = 0; i <= e; i++) { const r = rows[i]; if (r[0] < rows[e][0] - 0.7) continue;
    const ph = P(r, ix, B + "step.underway.phase"), ft = String(P(r, ix, B + "step.underway.swing.foot") ?? "").replace("foot.", "");
    const k = `${P(r, ix, B + "step.running") === false ? "walk" : "run"} ${ph} ${ph === "swing" ? ft : ""} ${P(r, ix, B + "step.underway.launched") ? "L" : "-"}${P(r, ix, B + "step.underway.flown") ? "F" : "-"} ${P(r, ix, B + "reading.ends.foot.left.touching") ? "l" : "."}${P(r, ix, B + "reading.ends.foot.right.touching") ? "r" : "."}`;
    if (k === last) continue; last = k; const c = P(r, ix, B + "reading.centre"), v = P(r, ix, B + "reading.velocity"), sp = Math.hypot(v.x, v.z);
    const so = (sd) => { const f = P(r, ix, B + "reading.ends.foot." + sd + ".middle"); return (((f.x - c.x) * v.x + (f.z - c.z) * v.z) / sp).toFixed(2); };
    console.log(" ", r[0].toFixed(3), k.padEnd(24), "y", c.y.toFixed(2), "vy", v.y.toFixed(2), "v", sp.toFixed(2), "soles", so("left"), so("right")); } }
