// Flight frames (no foot touching) at lo+ m/s, upright: the pitch momentum gained a second, binned by the lower foot middle's
// height and by time since the last touch.
const all = require(require("path").resolve(process.argv[2])); const lo = +(process.argv[3] ?? 1.4); const B = "body.mind.layers.motor.balance.";
const P = (r, ix, q) => { let v = r[ix(q)]; if (typeof v === "string" && (v[0] === "{" || v[0] === "[")) { try { v = JSON.parse(v); } catch { v = null; } } return v; };
const bins = {};
for (const t of Object.values(all)) { const ix = (q) => t.paths.indexOf(q) + 1; const rows = t.rows; let lastTouch = -1;
  for (let k = 1; k < rows.length; k++) { const n = ["left", "right"].filter((sd) => P(rows[k - 1], ix, B + "reading.ends.foot." + sd + ".touching")).length; if (n) { lastTouch = rows[k - 1][0]; continue; }
    const c = P(rows[k], ix, B + "reading.centre"); if (!c || c.y < 0.8) continue; const v = P(rows[k - 1], ix, B + "reading.velocity"); const sp = Math.hypot(v.x, v.z); if (sp < lo) continue;
    const ax = v.z / sp, az = -v.x / sp; const L1 = P(rows[k], ix, B + "reading.momentum"), L0 = P(rows[k - 1], ix, B + "reading.momentum");
    const ms = ["left", "right"].map((sd) => P(rows[k - 1], ix, B + "reading.ends.foot." + sd + ".middle")).filter(Boolean); if (!ms.length) continue; const low = Math.min(...ms.map((m) => m.y));
    const since = rows[k - 1][0] - lastTouch; const key = `foot ${low < 0.03 ? "<3cm" : low < 0.06 ? "3-6cm" : ">6cm"}, ${since < 0.03 ? "<30ms" : since < 0.08 ? "30-80ms" : ">80ms"} after a touch`;
    const x = (bins[key] ??= { dt: 0, dL: 0 }); x.dt += rows[k][0] - rows[k - 1][0]; x.dL += (L1.x - L0.x) * ax + (L1.z - L0.z) * az; } }
for (const [k, x] of Object.entries(bins).sort()) console.log(`${k.padEnd(34)} ${x.dt.toFixed(1).padStart(6)} s, gained ${(x.dL / x.dt).toFixed(1).padStart(6)} a second`);
