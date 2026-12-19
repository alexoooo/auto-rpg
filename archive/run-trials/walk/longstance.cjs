// Running stances at 1.5+ m/s: their length; the share longer than 0.22 s; for short and long ones, the centre's drop over the
// stance (m) and the knee's torque over strength at its most (plan.knee: torque|strength|angle); and of the falls, how many have
// a long stance among their last three.
const all = require(require("path").resolve(process.argv[2])); const B = "body.mind.layers.motor.balance.";
const P = (r, ix, q) => { let v = r[ix(q)]; if (typeof v === "string" && (v[0] === "{" || v[0] === "[")) { try { v = JSON.parse(v); } catch { v = null; } } return v; };
const S = { short: { drop: [], knee: [], n: 0 }, long: { drop: [], knee: [], n: 0 } }; let falls = 0, fallsLong = 0;
for (const t of Object.values(all)) { const ix = (q) => t.paths.indexOf(q) + 1; const rows = t.rows; const on = (r, sd) => (P(r, ix, B + "reading.ends.foot." + sd + ".load") ?? 0) > 0.33;
  const fall = rows.findIndex((r, k) => k > 0 && P(r, ix, B + "reading.centre").y < 0.7); const end = fall >= 0 ? fall : rows.length - 1; const st = [];
  for (const sd of ["left", "right"]) for (let i = 1; i < end; i++) { if (!on(rows[i], sd) || on(rows[i - 1], sd)) continue; let j = i; while (j + 2 < end && (on(rows[j + 1], sd) || on(rows[j + 2], sd))) j++;
    const v0 = P(rows[i], ix, B + "reading.velocity"); if (!P(rows[i], ix, B + "step.running") || Math.hypot(v0.x, v0.z) < 1.5) { i = j; continue; }
    const len = rows[j][0] - rows[i][0]; const k = len > 0.22 ? "long" : "short"; S[k].n++; st.push({ at: rows[i][0], k });
    let lo = Infinity, most = 0; for (let m = i; m <= j; m++) { lo = Math.min(lo, P(rows[m], ix, B + "reading.centre").y); const kn = String(rows[m][ix(B + "plan.knee")] ?? "").split("|").map(Number); if (kn.length >= 2 && kn[1]) most = Math.max(most, Math.abs(kn[0]) / kn[1]); }
    S[k].drop.push(P(rows[i], ix, B + "reading.centre").y - lo); S[k].knee.push(most); i = j; }
  if (fall >= 0) { falls++; st.sort((a, b) => a.at - b.at); if (st.slice(-3).some((x) => x.k === "long")) fallsLong++; } }
const med = (xs) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[s.length >> 1] : NaN; };
for (const [k, c] of Object.entries(S)) console.log(`${k}: ${c.n} stances, centre drop median ${med(c.drop).toFixed(3)} m, knee most over strength median ${(100 * med(c.knee)).toFixed(0)}%`);
console.log(`${falls} falls, ${fallsLong} with a long stance among their last three`);
