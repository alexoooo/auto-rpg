// Running single stances at 1.4+ m/s by tenths: the bearing ankle's sagittal torque (+ dorsiflexion), its strength that way, and the
// asked pressure point from the sole's middle along the run (+ toe) and across (+ outward), m; medians.
const all = require(require("path").resolve(process.argv[2])); const B = "body.mind.layers.motor.balance.";
const P = (r, ix, q) => { const i = ix(q); if (!i) return null; let v = r[i]; if (typeof v === "string" && (v[0] === "{" || v[0] === "[")) { try { v = JSON.parse(v); } catch { v = null; } } return v; };
const cols = ["torque", "strength", "along", "across", "fy", "p"]; const bins = cols.map(() => [...Array(10)].map(() => []));
for (const t of Object.values(all)) { const ix = (q) => t.paths.indexOf(q) + 1; const rows = t.rows; const on = (r, sd) => (P(r, ix, B + "reading.ends.foot." + sd + ".load") ?? 0) > 0.33;
  for (const sd of ["left", "right"]) for (let i = 1; i < rows.length - 1; i++) { if (!on(rows[i], sd) || on(rows[i - 1], sd)) continue;
    let j = i; while (j + 1 < rows.length - 1 && on(rows[j + 1], sd)) j++;
    const v0 = P(rows[i], ix, B + "reading.velocity"); const sp = Math.hypot(v0.x, v0.z);
    if (rows[j][0] - rows[i][0] < 0.08 || !P(rows[i], ix, B + "step.running") || sp < 1.4 || P(rows[i], ix, B + "reading.centre").y < 0.75) { i = j; continue; }
    const fx = v0.x / sp, fz = v0.z / sp; const out = sd === "left" ? -1 : 1; // right of the way: (fz, -fx)
    for (let k = i; k <= j; k++) { const tenth = Math.min(9, Math.floor(10 * (k - i) / (j - i + 1))); const r = rows[k];
      const hip = P(r, ix, B + "plan.hip"); const cop = P(r, ix, B + "reading.shortfall.cop"); const m = P(r, ix, B + "reading.ends.foot." + sd + ".middle");
      if (typeof hip === "string") { const a = hip.split(";").find((x) => x.startsWith("ador:")); if (a) { const [tq, st] = a.slice(5).split("|").map(Number); bins[0][tenth].push(tq); bins[1][tenth].push(tq >= 0 ? st : -st); } }
      if (typeof cop === "string" && cop && m) { const c = cop.split(";")[0].split("|").map(Number); const dx = c[0] - m.x, dz = c[1] - m.z;
        bins[2][tenth].push(dx * fx + dz * fz); bins[3][tenth].push(out * (dx * fz - dz * fx)); bins[4][tenth].push(c[2]); bins[5][tenth].push(c[3] * fx + c[4] * fz); } }
    i = j; } }
const med = (xs) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[s.length >> 1] : NaN; };
cols.forEach((c, n) => console.log(c.padEnd(9), bins[n].map((xs) => med(xs).toFixed(n >= 2 && n < 4 ? 3 : 0).padStart(7)).join("")));
