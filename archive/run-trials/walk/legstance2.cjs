// Stances at speed: each frame's leg length (centre to the bearing sole's middle), its rate, the centre's vy, the step's flags.
const all = require(require("path").resolve(process.argv[2])); const B = "body.mind.layers.motor.balance.";
const P = (r, ix, q) => { let v = r[ix(q)]; if (typeof v === "string" && (v[0] === "{" || v[0] === "[")) { try { v = JSON.parse(v); } catch { v = null; } } return v; };
let shown = 0;
for (const [id, t] of Object.entries(all)) { const ix = (q) => t.paths.indexOf(q) + 1; const rows = t.rows;
  for (let i = 1; i < rows.length && shown < +(process.env.N || 3); i++) { const r = rows[i], q = rows[i - 1]; const foot = P(r, ix, B + "step.underway.swing.foot"); if (!foot || !P(r, ix, B + "step.running")) continue;
    if (P(q, ix, B + "step.underway.swing.foot") === foot && P(q, ix, B + "step.underway.phase") === "swing") continue; // a new swing: the other foot bears
    const v = P(r, ix, B + "reading.velocity"); if (Math.hypot(v.x, v.z) < 2.0) continue; const bearer = foot === "foot.left" ? "right" : "left";
    { let fl = false; for (let k = i; k < rows.length && rows[k][0] - r[0] < 0.45 && P(rows[k], ix, B + "step.underway.swing.foot") === foot; k++) if (P(rows[k], ix, B + "step.underway.flown")) fl = true; if (process.env.NOFLY && fl) continue; }
    shown++; console.log(`== ${id.slice(0, 4)} ${r[0].toFixed(2)} ${bearer} bears at ${Math.hypot(v.x, v.z).toFixed(2)} m/s`); let prev = null;
    for (let k = i; k < rows.length && rows[k][0] - r[0] < 0.4; k += 2) { const w = rows[k]; if (P(w, ix, B + "step.underway.swing.foot") !== foot) break;
      const c = P(w, ix, B + "reading.centre"), vv = P(w, ix, B + "reading.velocity"), s = P(w, ix, B + "reading.ends.foot." + bearer + ".middle");
      const len = Math.hypot(c.x - s.x, c.y - s.y, c.z - s.z); const sp = Math.hypot(vv.x, vv.z); const ahead = ((s.x - c.x) * vv.x + (s.z - c.z) * vv.z) / sp;
      console.log(`  ${w[0].toFixed(3)} rest ${(+P(w, ix, B + "plan.rest")).toFixed(3)} ${P(w, ix, B + "step.underway.launched") ? "L" : "-"}${P(w, ix, B + "step.underway.flown") ? "F" : "-"} ${P(w, ix, B + "reading.ends.foot." + bearer + ".touching") ? "down" : "up  "} leg ${len.toFixed(3)} rate ${prev ? ((len - prev[0]) / (w[0] - prev[1])).toFixed(2) : "  -"} sole ${ahead.toFixed(2)} | y ${c.y.toFixed(3)} vy ${vv.y.toFixed(2)} v ${sp.toFixed(2)}`); prev = [len, w[0]]; }
    i += 40; } }
