// Upright frames at lo+ m/s: the pitch momentum (about the across axis, + forward) gained per second of each phase: flight, one
// sole, both, by whether the step is a running one; and the share of time in each. Then the pitch at the run's speed by second.
const all = require(require("path").resolve(process.argv[2])); const lo = +(process.argv[3] ?? 1.4); const B = "body.mind.layers.motor.balance.";
const P = (r, ix, q) => { let v = r[ix(q)]; if (typeof v === "string" && (v[0] === "{" || v[0] === "[")) { try { v = JSON.parse(v); } catch { v = null; } } return v; };
const S = {};
for (const t of Object.values(all)) { const ix = (q) => t.paths.indexOf(q) + 1; const rows = t.rows;
  for (let k = 1; k < rows.length; k++) { const c = P(rows[k], ix, B + "reading.centre"); if (!c || c.y < 0.8) continue; const v = P(rows[k - 1], ix, B + "reading.velocity"); const sp = Math.hypot(v.x, v.z); if (sp < lo) continue;
    const ax = v.z / sp, az = -v.x / sp; const L1 = P(rows[k], ix, B + "reading.momentum"), L0 = P(rows[k - 1], ix, B + "reading.momentum"); if (!L1 || !L0) continue;
    const n = ["left", "right"].filter((sd) => P(rows[k - 1], ix, B + "reading.ends.foot." + sd + ".touching")).length; const run = !!P(rows[k - 1], ix, B + "step.running");
    const key = (run ? "run " : "walk ") + ["flight", "one sole", "both"][n]; const x = (S[key] ??= { dt: 0, dL: 0 }); x.dt += rows[k][0] - rows[k - 1][0]; x.dL += (L1.x - L0.x) * ax + (L1.z - L0.z) * az; } }
const tot = Object.values(S).reduce((a, x) => a + x.dt, 0);
for (const [k, x] of Object.entries(S)) console.log(`${k.padEnd(14)} ${(100 * x.dt / tot).toFixed(0).padStart(3)}% of the time, pitch gained ${(x.dL / x.dt).toFixed(1).padStart(6)} a second, ${x.dL.toFixed(0).padStart(6)} in all`);
