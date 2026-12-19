// From a diag trace: by tenth of running stance at 2+ m/s, the median tilt (deg, forward +, against standing) of the lower,
// middle and upper trunk, the thoracic and lumbar flexion angles (deg), and each one's median swing within a stance (90-10%).
const all = require(require("path").resolve(process.argv[2])); const B = "body.mind.layers.motor.balance.", V = "body.mind.layers.view.segments.";
const P = (r, ix, q) => { const i = ix(q); if (!i) return null; let v = r[i]; if (typeof v === "string" && (v[0] === "{" || v[0] === "[")) { try { v = JSON.parse(v); } catch { v = null; } } return v; };
const axis = (q) => { const { x, y, z, w } = q; return [2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x)]; };
const names = ["lowerTrunk", "middleTrunk", "upperTrunk", "thoracic flex", "lumbar flex"];
const bins = names.map(() => [...Array(10)].map(() => [])); const swings = names.map(() => []);
for (const t of Object.values(all)) { const ix = (q) => t.paths.indexOf(q) + 1; const rows = t.rows; if (!rows) continue;
  let st = null; const stances = [];
  for (let k = 0; k < rows.length; k++) { const r = rows[k]; const run = P(r, ix, B + "step.running"); const L = P(r, ix, B + "reading.ends.foot.left.load") > 0, R = P(r, ix, B + "reading.ends.foot.right.load") > 0; const on = run && (L !== R);
    if (on && !st) st = { a: k }; if (!on && st) { if (k - st.a >= 8) stances.push([st.a, k]); st = null; } }
  for (const [a, b] of stances) { const v = P(rows[a], ix, B + "reading.velocity"); const sp = Math.hypot(v.x, v.z); if (sp < 2 || P(rows[a], ix, B + "reading.centre").y < 0.75) continue; const fx = v.x / sp, fz = v.z / sp;
    const vals = names.map(() => []);
    for (let k = a; k < b; k++) { const tenth = Math.min(9, Math.floor(10 * (k - a) / (b - a)));
      names.forEach((n, j) => { let x = NaN;
        if (j < 3) { const s = P(rows[k], ix, V + n); if (s?.rotation) { const u = axis(s.rotation); x = Math.atan2(-(u[0] * fx + u[2] * fz), -u[1]) * 57.3 + 6.6; } }
        else { const sp2 = P(rows[k], ix, B + "plan.spine"); if (Array.isArray(sp2)) x = sp2[(j === 3 ? 0 : 3) * 8 + 4]; }
        if (!isNaN(x)) { bins[j][tenth].push(x); vals[j].push(x); } }); }
    vals.forEach((xs, j) => { if (xs.length > 4) { const s = [...xs].sort((p, q) => p - q); swings[j].push(s[Math.floor(.9 * (s.length - 1))] - s[Math.floor(.1 * (s.length - 1))]); } }); } }
const med = (xs) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[s.length >> 1].toFixed(1) : "-"; };
names.forEach((n, j) => console.log(n.padEnd(14), bins[j].map(med).map((x) => x.padStart(6)).join(""), "  swing", med(swings[j]), "n", swings[j].length));
