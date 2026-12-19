// Each trial that falls (centre under 0.6 m): from running's start, the first time of each mark, and which came first.
const all = require(require("path").resolve(process.argv[2])); const B = "body.mind.layers.motor.balance.";
const P = (r, ix, q) => { let v = r[ix(q)]; if (typeof v === "string" && (v[0] === "{" || v[0] === "[")) { try { v = JSON.parse(v); } catch { v = null; } } return v; };
const firsts = {}; const lines = [];
for (const [id, t] of Object.entries(all)) { const ix = (q) => t.paths.indexOf(q) + 1; const rows = t.rows; const s0 = rows.findIndex((r) => P(r, ix, B + "step.running")); if (s0 < 0) continue;
  const fall = rows.findIndex((r) => P(r, ix, B + "reading.centre").y < 0.6); if (fall < 0) { lines.push(`${id.slice(0, 4)} stands`); continue; }
  const m = {}; const mark = (k, r) => { if (m[k] === undefined) m[k] = r[0]; }; let steps = 0, flew = 0, foot = null;
  for (let i = s0 + 1; i <= fall; i++) { const r = rows[i], q = rows[i - 1]; const c = P(r, ix, B + "reading.centre"), v = P(r, ix, B + "reading.velocity"), L = P(r, ix, B + "reading.momentum"), sp = Math.hypot(v.x, v.z);
    if ((L.x * v.z - L.z * v.x) / sp > 10) mark("pitch>10", r); if (c.y < 0.85) mark("centre<0.85", r);
    for (const sd of ["left", "right"]) if (P(r, ix, B + "reading.ends.foot." + sd + ".touching") && !P(q, ix, B + "reading.ends.foot." + sd + ".touching") && sp >= 1.5) {
      const f = P(r, ix, B + "reading.ends.foot." + sd + ".middle"); if (((f.x - c.x) * v.x + (f.z - c.z) * v.z) / sp < 0.05) mark("landed short", r); }
    const sf = P(r, ix, B + "step.underway.swing.foot"); if (sf && sf !== foot) { if (foot && steps > 0 && !flew && sp >= 1.5 && P(q, ix, B + "step.running")) mark("step not flown", r); foot = sf; steps++; flew = 0; }
    if (P(r, ix, B + "step.underway.flown")) flew = 1; if (!P(r, ix, B + "step.running")) mark("walk", r); }
  const order = Object.entries(m).sort((a, b) => a[1] - b[1]); if (order.length) firsts[order[0][0]] = (firsts[order[0][0]] ?? 0) + 1;
  lines.push(`${id.slice(0, 4)} falls ${rows[fall][0].toFixed(2)}: ` + order.map(([k, tm]) => `${k} ${(tm - rows[fall][0]).toFixed(2)}`).join(", ")); }
console.log(lines.sort().join("\n")); console.log("first:", JSON.stringify(firsts));
