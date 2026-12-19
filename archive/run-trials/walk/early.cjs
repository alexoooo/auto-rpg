// At each running touchdown of the step's swinging foot: how far through its swing, how far short of its aim, by speed.
const all = require(require("path").resolve(process.argv[2])); const B = "body.mind.layers.motor.balance."; const V = "body.mind.layers.view.segments.";
const P = (r, ix, q) => { let v = r[ix(q)]; if (typeof v === "string" && (v[0] === "{" || v[0] === "[")) { try { v = JSON.parse(v); } catch { const m = v.match(/"position":(\{[^}]*\})/); v = m ? { position: JSON.parse(m[1]) } : null; } } return v; };
const L = [];
for (const t of Object.values(all)) { const ix = (q) => t.paths.indexOf(q) + 1; const rows = t.rows;
  for (let i = 2; i < rows.length; i++) { const q = rows[i - 1], r = rows[i]; if (!P(q, ix, B + "step.running")) continue;
    const foot = P(q, ix, B + "step.underway.swing.foot"); if (!foot) continue; const side = foot.replace("foot.", "");
    const key = B + "reading.ends.foot." + side + ".touching"; if (!P(r, ix, key) || P(q, ix, key)) continue;
    const to = P(q, ix, B + "step.underway.swing.to"), sec = P(q, ix, B + "step.underway.swing.seconds"), tm = P(q, ix, B + "step.underway.time");
    const c = P(r, ix, B + "reading.centre"), v = P(r, ix, B + "reading.velocity"), sp = Math.hypot(v.x, v.z); const f = P(r, ix, B + "reading.ends.foot." + side + ".middle");
    const sole = ((f.x - c.x) * v.x + (f.z - c.z) * v.z) / sp, aim = ((to[0] - c.x) * v.x + (to[1] - c.z) * v.z) / sp;
    L.push({ sp, sole, aim, prog: tm / sec, flown: P(q, ix, B + "step.underway.flown"), sec, tm }); } }
const med = (xs) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[s.length >> 1].toFixed(2) : "-"; };
for (const [a, b] of [[0, 1.5], [1.5, 2], [2, 2.5], [2.5, 9]]) { const x = L.filter((q) => q.sp >= a && q.sp < b);
  console.log(`${a}-${b} m/s: ${x.length}; through its swing ${med(x.map(q => q.prog))} (${med(x.map(q => q.tm))} of ${med(x.map(q => q.sec))} s), flown ${x.filter(q => q.flown).length}; sole ${med(x.map(q => q.sole))} aim ${med(x.map(q => q.aim))}`); }
