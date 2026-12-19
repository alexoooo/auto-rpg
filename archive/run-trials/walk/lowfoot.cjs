// Flight frames (no foot touching) at lo+ m/s, upright, with a foot's middle under 6 cm: where that foot is along the run from
// the centre, and the pitch momentum gained a second there.
const all = require(require("path").resolve(process.argv[2])); const lo = +(process.argv[3] ?? 1.4); const B = "body.mind.layers.motor.balance.";
const P = (r, ix, q) => { let v = r[ix(q)]; if (typeof v === "string" && (v[0] === "{" || v[0] === "[")) { try { v = JSON.parse(v); } catch { v = null; } } return v; };
const bins = {};
for (const t of Object.values(all)) { const ix = (q) => t.paths.indexOf(q) + 1; const rows = t.rows;
  for (let k = 1; k < rows.length; k++) { const n = ["left", "right"].filter((sd) => P(rows[k - 1], ix, B + "reading.ends.foot." + sd + ".touching")).length; if (n) continue;
    const c = P(rows[k - 1], ix, B + "reading.centre"); if (!c || c.y < 0.8) continue; const v = P(rows[k - 1], ix, B + "reading.velocity"); const sp = Math.hypot(v.x, v.z); if (sp < lo) continue;
    const ax = v.z / sp, az = -v.x / sp; const L1 = P(rows[k], ix, B + "reading.momentum"), L0 = P(rows[k - 1], ix, B + "reading.momentum");
    const ms = ["left", "right"].map((sd) => P(rows[k - 1], ix, B + "reading.ends.foot." + sd + ".middle")).filter(Boolean); if (ms.length < 2) continue; const m = ms[0].y < ms[1].y ? ms[0] : ms[1]; if (m.y >= 0.06) continue;
    const along = ((m.x - c.x) * v.x + (m.z - c.z) * v.z) / sp; const key = along < -0.2 ? "behind past 0.2" : along < 0 ? "behind 0-0.2" : along < 0.2 ? "ahead 0-0.2" : "ahead past 0.2";
    const x = (bins[key] ??= { dt: 0, dL: 0 }); x.dt += rows[k][0] - rows[k - 1][0]; x.dL += (L1.x - L0.x) * ax + (L1.z - L0.z) * az; } }
for (const [k, x] of Object.entries(bins).sort()) console.log(`low foot ${k.padEnd(16)} ${x.dt.toFixed(1).padStart(6)} s, gained ${(x.dL / x.dt).toFixed(1).padStart(6)} a second`);
