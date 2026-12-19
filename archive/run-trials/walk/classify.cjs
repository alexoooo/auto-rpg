// Each fall (the centre first under 0.75 m): the speed, the pitch momentum, the last two touchdowns' places along the run, whether the
// steps before flew, and the time since running began.
const all = require(require("path").resolve(process.argv[2])); const B = "body.mind.layers.motor.balance.";
const P = (r, ix, q) => { let v = r[ix(q)]; if (typeof v === "string" && (v[0] === "{" || v[0] === "[")) { try { v = JSON.parse(v); } catch { v = null; } } return v; };
const out = [];
for (const [id, t] of Object.entries(all)) { const ix = (q) => t.paths.indexOf(q) + 1; const rows = t.rows;
  const e = rows.findIndex((r) => r[0] > 2 && P(r, ix, B + "reading.centre").y < 0.75); if (e < 0) { out.push(`${id.slice(0, 4)} never under 0.75`); continue; }
  const ran = rows.find((r) => P(r, ix, B + "step.running")); const tds = []; let flew = 0, steps = 0, lastFoot = null;
  for (let i = Math.max(1, e - 120); i <= e; i++) { const r = rows[i], q = rows[i - 1];
    for (const sd of ["left", "right"]) if (P(r, ix, B + "reading.ends.foot." + sd + ".touching") && !P(q, ix, B + "reading.ends.foot." + sd + ".touching")) {
      const c = P(r, ix, B + "reading.centre"), v = P(r, ix, B + "reading.velocity"), sp = Math.hypot(v.x, v.z), f = P(r, ix, B + "reading.ends.foot." + sd + ".middle");
      tds.push(`${(((f.x - c.x) * v.x + (f.z - c.z) * v.z) / sp).toFixed(2)}@${r[0].toFixed(2)}`); }
    const foot = P(r, ix, B + "step.underway.swing.foot"); if (foot && foot !== lastFoot) { steps++; lastFoot = foot; } if (P(r, ix, B + "step.underway.flown") && !P(q, ix, B + "step.underway.flown")) flew++; }
  const r = rows[e], v = P(r, ix, B + "reading.velocity"), L = P(r, ix, B + "reading.momentum"), sp = Math.hypot(v.x, v.z);
  out.push(`${id.slice(0, 4)} at ${r[0].toFixed(2)} (${ran ? (r[0] - ran[0]).toFixed(1) : "-"} s running) ${P(r, ix, B + "step.running") ? "run " : "walk"} v ${sp.toFixed(2)} vy ${v.y.toFixed(2)} pitchL ${((L.x * v.z - L.z * v.x) / sp).toFixed(1)} | last 1 s: ${flew} flights in ${steps} steps; touchdowns ${tds.slice(-4).join(" ")}`); }
console.log(out.sort().join("\n"));
