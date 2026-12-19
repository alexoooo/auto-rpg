// While running: touchdowns, and the share landed by the same foot as the touchdown before it (a bounce, its swing not landed).
const all = require(require("path").resolve(process.argv[2])); const B = "body.mind.layers.motor.balance.";
const P = (r, ix, q) => { let v = r[ix(q)]; if (typeof v === "string" && (v[0] === "{" || v[0] === "[")) { try { v = JSON.parse(v); } catch { v = null; } } return v; };
let n = 0, same = 0, fallsAfter = 0, falls = 0;
for (const t of Object.values(all)) { const ix = (q) => t.paths.indexOf(q) + 1; const rows = t.rows; const on = (r, sd) => (P(r, ix, B + "reading.ends.foot." + sd + ".load") ?? 0) > 0.33;
  let last = null, run = false, recent = [];
  for (let k = 1; k < rows.length; k++) { const r = rows[k]; if (!run && P(r, ix, B + "step.running")) run = true; if (!run) continue;
    if (P(r, ix, B + "reading.centre").y < 0.75) { falls++; if (recent.slice(-4).some(Boolean)) fallsAfter++; break; }
    for (const sd of ["left", "right"]) if (on(r, sd) && !on(rows[k - 1], sd) && !on(r, sd === "left" ? "right" : "left")) { n++; const s = last === sd; if (s) same++; recent.push(s); last = sd; } } }
console.log(`${n} touchdowns, ${(100 * same / n).toFixed(1)}% by the foot before; ${falls} falls, ${fallsAfter} with a repeat in their last four touchdowns`);
