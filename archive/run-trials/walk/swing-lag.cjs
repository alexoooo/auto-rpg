// The swinging foot's sole behind its path (along the run, m, + = path ahead) and below it, and its hip's activation, by the swing's progress.
const all = require(require("path").resolve(process.argv[2])); const B = "body.mind.layers.motor.balance.";
const P = (r, ix, q) => { let v = r[ix(q)]; if (typeof v === "string" && (v[0] === "{" || v[0] === "[")) v = JSON.parse(v); return v; };
const bins = Array.from({ length: 10 }, () => ({ n: 0, along: 0, up: 0, act: 0, sat: 0, other: 0 }));
for (const t of Object.values(all)) { const ix = (q) => t.paths.indexOf(q) + 1;
  for (const r of t.rows) { if (!P(r, ix, B + "step.running")) continue; const d = P(r, ix, B + "step.underway.dbg"); if (!Array.isArray(d)) continue;
    const v = P(r, ix, B + "reading.velocity"), sp = Math.hypot(v.x, v.z); if (sp < 1 || sp > 2.3) continue;
    const foot = String(P(r, ix, B + "step.underway.swing.foot")); const a = +P(r, ix, "body.muscles.activation." + (foot.includes("left") ? 16 : 29)), o = +P(r, ix, "body.muscles.activation." + (foot.includes("left") ? 29 : 16));
    const k = Math.min(9, Math.floor(d[3] * 10)); const b = bins[k]; b.n++; b.along += (d[0] * v.x + d[2] * v.z) / sp; b.up += d[1]; b.act += a; b.other += o; if (a > 0.95) b.sat++; } }
console.log("tenth   n   path ahead m   path above m   swing hip act   saturated   bearing hip act");
bins.forEach((b, k) => console.log(`${k}   ${String(b.n).padStart(4)}   ${(b.along / b.n).toFixed(3).padStart(8)}   ${(b.up / b.n).toFixed(3).padStart(8)}   ${(b.act / b.n).toFixed(2).padStart(8)}   ${(100 * b.sat / b.n).toFixed(0).padStart(5)}%   ${(b.other / b.n).toFixed(2).padStart(6)}`));
