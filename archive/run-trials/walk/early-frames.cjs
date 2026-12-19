const all = require(require("path").resolve(process.argv[2])); const B = "body.mind.layers.motor.balance."; const V = "body.mind.layers.view.segments.";
const P = (r, ix, q) => { let v = r[ix(q)]; if (typeof v === "string" && (v[0] === "{" || v[0] === "[")) { try { v = JSON.parse(v); } catch { const m = v.match(/"position":(\{[^}]*\})/); v = m ? { position: JSON.parse(m[1]) } : null; } } return v; };
let shown = 0;
for (const [id, t] of Object.entries(all)) { const ix = (q) => t.paths.indexOf(q) + 1; const rows = t.rows;
  for (let i = 12; i < rows.length && shown < 4; i++) { const q = rows[i - 1], r = rows[i]; if (!P(q, ix, B + "step.running")) continue;
    const foot = P(q, ix, B + "step.underway.swing.foot"); if (!foot) continue; const side = foot.replace("foot.", "");
    const key = B + "reading.ends.foot." + side + ".touching"; if (!P(r, ix, key) || P(q, ix, key)) continue;
    const v = P(r, ix, B + "reading.velocity"), sp = Math.hypot(v.x, v.z); if (sp < 2.2) continue;
    const to = P(q, ix, B + "step.underway.swing.to"), c = P(r, ix, B + "reading.centre"); const f = P(r, ix, B + "reading.ends.foot." + side + ".middle");
    const sole = ((f.x - c.x) * v.x + (f.z - c.z) * v.z) / sp, aim = ((to[0] - c.x) * v.x + (to[1] - c.z) * v.z) / sp; if (aim - sole < 0.1) continue;
    shown++; console.log(`== ${id.slice(0, 4)} ${r[0].toFixed(3)} ${side} at ${sp.toFixed(2)} m/s: sole ${sole.toFixed(2)} aim ${aim.toFixed(2)}`);
    for (let k = i - 12; k <= i; k += 2) { const w = rows[k]; const cc = P(w, ix, B + "reading.centre"), vv = P(w, ix, B + "reading.velocity"); const ff = P(w, ix, B + "reading.ends.foot." + side + ".middle");
      const o = P(w, ix, B + "reading.ends.foot." + (side === "left" ? "right" : "left") + ".middle");
      console.log(`  ${w[0].toFixed(3)} t ${(+P(w, ix, B + "step.underway.time")).toFixed(3)}/${(+P(w, ix, B + "step.underway.swing.seconds")).toFixed(3)} flown ${P(w, ix, B + "step.underway.flown") ? 1 : 0} centre y ${cc.y.toFixed(3)} vy ${vv.y.toFixed(2)} | swing sole ${(((ff.x - cc.x) * vv.x + (ff.z - cc.z) * vv.z) / sp).toFixed(2)} up ${ff.y.toFixed(3)} | other sole ${(((o.x - cc.x) * vv.x + (o.z - cc.z) * vv.z) / sp).toFixed(2)} up ${o.y.toFixed(3)} touching ${P(w, ix, B + "reading.ends.foot." + (side === "left" ? "right" : "left") + ".touching") ? 1 : 0}`); }
    i += 30; } }
