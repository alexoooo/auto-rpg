// Running stances at 1.5+ m/s split by the trunk's tilt change touchdown→take-off (back: < -12 deg; level: -3..+3): by tenth,
// the trunk tilt (deg, + forward) and the pitch momentum of the stance leg, swing leg and the rest (trunk and head), medians.
const all = require(require("path").resolve(process.argv[2])); const B = "body.mind.layers.motor.balance.", V = "body.mind.layers.view.segments.";
const axis = (q) => { const { x, y, z, w } = q; return [2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x)]; };
const P = (r, ix, q) => { let v = r[ix(q)]; if (typeof v === "string" && (v[0] === "{" || v[0] === "[")) { try { v = JSON.parse(v); } catch { const m = v.match(/"rotation":(\{[^}]*\})/); v = m ? { rotation: JSON.parse(m[1]) } : null; } } return v; };
const mk = () => ({ tilt: [], stance: [], swing: [], rest: [], n: 0 }); const S = { back: mk(), level: mk() };
for (const k in S) for (const g of ["tilt", "stance", "swing", "rest"]) S[k][g] = Array.from({ length: 10 }, () => []);
for (const t of Object.values(all)) { const ix = (q) => t.paths.indexOf(q) + 1; const rows = t.rows; const on = (r, sd) => (P(r, ix, B + "reading.ends.foot." + sd + ".load") ?? 0) > 0.33;
  const tilt = (r) => { const v = P(r, ix, B + "reading.velocity"); const sp = Math.hypot(v.x, v.z); const u = axis(P(r, ix, V + "lowerTrunk").rotation); return Math.atan2(-(u[0] * v.x + u[2] * v.z) / sp, -u[1]) * 57.3; };
  for (const sd of ["left", "right"]) for (let i = 1; i < rows.length - 1; i++) { if (!on(rows[i], sd) || on(rows[i - 1], sd)) continue;
    let j = i; while (j + 2 < rows.length && (on(rows[j + 1], sd) || on(rows[j + 2], sd))) j++;
    const v0 = P(rows[i], ix, B + "reading.velocity"); if (!P(rows[i], ix, B + "step.running") || Math.hypot(v0.x, v0.z) < 1.5 || rows[j][0] - rows[i][0] < 0.08 || P(rows[i], ix, B + "reading.centre").y < 0.75) { i = j; continue; }
    const d = tilt(rows[j]) - tilt(rows[i]); const c = d < -12 ? S.back : Math.abs(d) <= 3 ? S.level : null; if (!c) { i = j; continue; } c.n++;
    for (let k = i; k <= j; k++) { const tn = Math.min(9, Math.floor(10 * (k - i) / (j - i + 1))); c.tilt[tn].push(tilt(rows[k]));
      const g = String(rows[k][ix(B + "plan.groups")] ?? ""); if (g.includes("|")) { const [l, r, a, rest] = g.split("|").map(Number); c.stance[tn].push(sd === "left" ? l : r); c.swing[tn].push(sd === "left" ? r : l); c.rest[tn].push(rest); } } i = j; } }
const med = (xs) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[s.length >> 1] : NaN; };
for (const [k, c] of Object.entries(S)) { console.log(`${k}: ${c.n} stances`); for (const g of ["tilt", "stance", "swing", "rest"]) console.log("  " + g.padEnd(7) + c[g].map((x) => med(x).toFixed(g === "tilt" ? 0 : 1).padStart(6)).join("")); }
