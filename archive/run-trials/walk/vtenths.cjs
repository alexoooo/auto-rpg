// Single-support stances (flight before and after) in a speed band, by tenths: the ground's force up and along the run, N,
// and the centre's height; with the stance's time and its upward impulse over the body's weight times the stride.
const [file, lo, hi] = [process.argv[2], +(process.argv[3] ?? 2), +(process.argv[4] ?? 2.5)];
const all = require(require("path").resolve(file)); const B = "body.mind.layers.motor.balance.";
const P = (r, ix, q) => { let v = r[ix(q)]; if (typeof v === "string" && (v[0] === "{" || v[0] === "[")) { try { v = JSON.parse(v); } catch { v = null; } } return v; };
const T = Array.from({ length: 10 }, () => ({ fx: [], fy: [], y: [] })); const st = [], ratio = [];
for (const t of Object.values(all)) { const ix = (q) => t.paths.indexOf(q) + 1; const rows = t.rows; const n = (r) => ["left", "right"].filter((sd) => P(r, ix, B + "reading.ends.foot." + sd + ".touching"));
  for (let i = 2; i < rows.length; i++) { const a = n(rows[i]); if (a.length !== 1 || n(rows[i - 1]).length !== 0) continue; const sd = a[0];
    let j = i; while (j + 1 < rows.length && n(rows[j + 1]).length === 1 && n(rows[j + 1])[0] === sd) j++;
    let k = j + 1; while (k < rows.length && n(rows[k]).length === 0) k++;
    if (k >= rows.length || k === j + 1 || rows[j][0] - rows[i][0] < 0.08 || P(rows[i], ix, B + "reading.centre").y < 0.75 || P(rows[i], ix, B + "step.running") === false) { i = j; continue; }
    const v0 = P(rows[i], ix, B + "reading.velocity"), sp = Math.hypot(v0.x, v0.z); if (sp < lo || sp >= hi) { i = j; continue; } const ux = v0.x / sp, uz = v0.z / sp;
    st.push(rows[j][0] - rows[i][0]); let imp = 0;
    for (let q = i + 1; q <= j; q++) { const v = P(rows[q], ix, B + "reading.velocity"), w = P(rows[q - 1], ix, B + "reading.velocity"), dt = rows[q][0] - rows[q - 1][0];
      const x = T[Math.min(9, Math.floor(10 * (q - i) / (j - i + 1)))]; const fy = 79 * ((v.y - w.y) / dt + 9.81); imp += fy * dt;
      x.fx.push(79 * ((v.x - w.x) * ux + (v.z - w.z) * uz) / dt); x.fy.push(fy); x.y.push(P(rows[q], ix, B + "reading.centre").y); }
    ratio.push(imp / (79 * 9.81 * (rows[k][0] - rows[i][0]))); i = j; } }
const med = (xs) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[s.length >> 1] : NaN; };
console.log(`${st.length} stances at ${lo}-${hi} m/s; stance ${med(st).toFixed(3)} s; upward impulse over weight x (stance + flight) ${med(ratio).toFixed(2)}`);
console.log("up, N:    " + T.map((x) => med(x.fy).toFixed(0)).join(" "));
console.log("along, N: " + T.map((x) => med(x.fx).toFixed(0)).join(" "));
console.log("height:   " + T.map((x) => med(x.y).toFixed(3)).join(" "));
