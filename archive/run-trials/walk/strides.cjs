// The last stances before each trial's fall: time, foot, speed in/out, vertical speed in/out, centre past the sole's middle in/out,
// stance time, centre height, lower-trunk lean forward deg at the take-off.
const all = require(require("path").resolve(process.argv[2])); const B = "body.mind.layers.motor.balance."; const N = +(process.argv[3] ?? 6);
const P = (r, ix, q) => { const i = ix(q); if (!i) return null; let v = r[i]; if (typeof v === "string" && (v[0] === "{" || v[0] === "[")) { try { v = JSON.parse(v); } catch { v = null; } } return v; };
const axis = (q) => { const { x, y, z, w } = q; return [2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x)]; };
let n = 0;
for (const t of Object.values(all)) { if (n++ >= 4) break; const ix = (q) => t.paths.indexOf(q) + 1; const rows = t.rows; const on = (r, sd) => (P(r, ix, B + "reading.ends.foot." + sd + ".load") ?? 0) > 0.33;
  let kf = rows.findIndex((r) => r[0] > 2 && P(r, ix, B + "reading.centre").y < 0.6); if (kf < 0) kf = rows.length - 1; console.log("trial, fall at", rows[kf][0].toFixed(2)); const st = [];
  for (const sd of ["left", "right"]) for (let i = 1; i < kf; i++) { if (!on(rows[i], sd) || on(rows[i - 1], sd)) continue; let j = i; while (j + 1 < kf && on(rows[j + 1], sd)) j++; if (j - i >= 2) st.push([i, j, sd]); i = j; }
  st.sort((a, b) => a[0] - b[0]);
  for (const [i, j, sd] of st.slice(-N)) { const v = P(rows[i], ix, B + "reading.velocity"); const sp = Math.hypot(v.x, v.z); const fx = v.x / sp, fz = v.z / sp; const m = P(rows[i], ix, B + "reading.ends.foot." + sd + ".middle");
    const cA = (k) => { const c = P(rows[k], ix, B + "reading.centre"); return ((c.x - m.x) * fx + (c.z - m.z) * fz).toFixed(2); }; const vj = P(rows[j], ix, B + "reading.velocity");
    const a = axis(P(rows[j], ix, "body.mind.layers.view.segments.lowerTrunk").rotation); const lean = Math.atan2(-(a[0] * fx + a[2] * fz), -a[1]) * 57.3 + 6.6;
    console.log(" ", rows[i][0].toFixed(2), sd.padEnd(5), "v", sp.toFixed(2), "->", Math.hypot(vj.x, vj.z).toFixed(2), "vy", v.y.toFixed(2), "->", vj.y.toFixed(2), "c", cA(i), cA(j), "stance", (rows[j][0] - rows[i][0]).toFixed(2), "h", P(rows[i], ix, B + "reading.centre").y.toFixed(2), "lean", lean.toFixed(0)); } }
