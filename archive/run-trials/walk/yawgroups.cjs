// Running single stances at 2+ m/s by tenth: the yaw momentum (kg m^2/s, + the stance side's... signed so + turns toward the
// swing side? no: signed by the stance side, + = counter-clockwise from above for a left stance, flipped for right) of the
// stance leg, swing leg, arms, the rest, and the whole body (plan.yaw: left|right|arms|rest|whole), medians.
const all = require(require("path").resolve(process.argv[2])); const B = "body.mind.layers.motor.balance.";
const P = (r, ix, q) => { let v = r[ix(q)]; if (typeof v === "string" && (v[0] === "{" || v[0] === "[")) { try { v = JSON.parse(v); } catch { v = null; } } return v; };
const G = { stance: [], swing: [], arms: [], rest: [], whole: [] }; for (const k in G) G[k] = Array.from({ length: 10 }, () => []);
for (const t of Object.values(all)) { const ix = (q) => t.paths.indexOf(q) + 1; const rows = t.rows; const on = (r, sd) => (P(r, ix, B + "reading.ends.foot." + sd + ".load") ?? 0) > 0.33;
  for (const sd of ["left", "right"]) for (let i = 1; i < rows.length - 1; i++) { if (!on(rows[i], sd) || on(rows[i - 1], sd)) continue;
    let j = i; while (j + 2 < rows.length && (on(rows[j + 1], sd) || on(rows[j + 2], sd))) j++;
    const v0 = P(rows[i], ix, B + "reading.velocity"); if (!P(rows[i], ix, B + "step.running") || Math.hypot(v0.x, v0.z) < 2 || rows[j][0] - rows[i][0] < 0.08) { i = j; continue; }
    const sg = sd === "left" ? 1 : -1;
    for (let k = i; k <= j; k++) { const s = String(rows[k][ix(B + "plan.yaw")] ?? ""); if (!s.includes("|")) continue; const [l, r, a, rest, w] = s.split("|").map(Number); const tn = Math.min(9, Math.floor(10 * (k - i) / (j - i + 1)));
      G.stance[tn].push(sg * (sd === "left" ? l : r)); G.swing[tn].push(sg * (sd === "left" ? r : l)); G.arms[tn].push(sg * a); G.rest[tn].push(sg * rest); G.whole[tn].push(sg * w); } i = j; } }
const med = (xs) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[s.length >> 1] : NaN; };
for (const [k, g] of Object.entries(G)) console.log(k.padEnd(7) + g.map((x) => med(x).toFixed(2).padStart(7)).join(""));
