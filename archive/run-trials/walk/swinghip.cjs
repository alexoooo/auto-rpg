// Each flying swing (a foot's lift to its touchdown), by speed band at lift: the swing hip's flexion torque over its strength
// and angle, and the knee's, by fifths of the swing; and the sole's place ahead of the centre.
const all = require(require("path").resolve(process.argv[2])); const B = "body.mind.layers.motor.balance.";
const P = (r, ix, q) => { const i = ix(q); if (!i) return null; let v = r[i]; if (typeof v === "string" && (v[0] === "{" || v[0] === "[")) { try { v = JSON.parse(v); } catch { v = null; } } return v; };
const bands = {};
for (const t of Object.values(all)) { const ix = (q) => t.paths.indexOf(q) + 1; const rows = t.rows; const on = (r, sd) => (P(r, ix, B + "reading.ends.foot." + sd + ".load") ?? 0) > 0.33;
  for (const sd of ["left", "right"]) for (let i = 1; i < rows.length - 1; i++) { if (on(rows[i], sd) || !on(rows[i - 1], sd)) continue;
    let j = i; while (j + 1 < rows.length - 1 && !on(rows[j + 1], sd)) j++; const v = P(rows[i], ix, B + "reading.velocity"); const sp = Math.hypot(v.x, v.z);
    if (sp < 2.5 || !P(rows[i], ix, B + "step.running") || P(rows[j], ix, B + "reading.centre").y < 0.75 || j - i < 10) { i = j; continue; }
    const b = (Math.floor(sp * 2) / 2).toFixed(1); const x = (bands[b] ??= Array.from({ length: 5 }, () => ({ ht: [], ha: [], kt: [], ka: [], ah: [] })));
    for (let k = i; k <= j; k++) { const f = Math.min(4, Math.floor(5 * (k - i) / (j - i + 1))); const s = String(P(rows[k], ix, B + "plan.legs") ?? ""); const ch = Object.fromEntries(s.split(";").map((p) => { const [n, r] = p.split(":"); return [n, (r ?? "").split("|").map(Number)]; }));
      const h = ch["hip." + sd + " flexion"]; const kn = ch["knee." + sd + " flexion"]; if (!h || !kn) continue; x[f].ht.push(h[0] / h[1]); x[f].ha.push(h[2]); x[f].kt.push(kn[0] / kn[1]); x[f].ka.push(kn[2]);
      const c = P(rows[k], ix, B + "reading.centre"); const m = P(rows[k], ix, B + "reading.ends.foot." + sd + ".middle"); x[f].ah.push(((m.x - c.x) * v.x + (m.z - c.z) * v.z) / sp); }
    (x.n ??= []).push(rows[j][0] - rows[i][0]); i = j; } }
const med = (xs) => { const s = xs.filter((x) => !isNaN(x)).sort((a, b) => a - b); return s.length ? s[s.length >> 1] : NaN; };
for (const k of Object.keys(bands).sort()) { const x = bands[k]; console.log(`${k} m/s, ${x.n.length} swings, median ${med(x.n).toFixed(3)} s: fifth | hip flex t/str, deg | knee flex t/str, deg | sole ahead m`);
  x.slice(0, 5).forEach((y, f) => console.log("  " + f, med(y.ht).toFixed(2).padStart(6), med(y.ha).toFixed(0).padStart(5), " |", med(y.kt).toFixed(2).padStart(6), med(y.ka).toFixed(0).padStart(5), " |", med(y.ah).toFixed(2).padStart(6))); }
