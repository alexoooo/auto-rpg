// Running single stances at 1.4+ m/s by tenths: the pitch momentum (+ forward) of the stance leg, the swing leg, the arms and
// the rest (trunk and head), kg m^2/s, medians (plan.groups: left|right|arms|rest).
const all = require(require("path").resolve(process.argv[2])); const B = "body.mind.layers.motor.balance.";
const P = (r, ix, q) => { let v = r[ix(q)]; if (typeof v === "string" && (v[0] === "{" || v[0] === "[")) { try { v = JSON.parse(v); } catch { v = null; } } return v; };
const G = { stance: [], swing: [], arms: [], rest: [] }; for (const k in G) G[k] = Array.from({ length: 10 }, () => []);
for (const t of Object.values(all)) { const ix = (q) => t.paths.indexOf(q) + 1; const rows = t.rows; const on = (r, sd) => (P(r, ix, B + "reading.ends.foot." + sd + ".load") ?? 0) > 0.33;
  for (const [sd, ot] of [["left", "right"], ["right", "left"]]) for (let i = 1; i < rows.length - 1; i++) { if (!on(rows[i], sd) || on(rows[i - 1], sd)) continue;
    let j = i; while (j + 1 < rows.length - 1 && on(rows[j + 1], sd)) j++; if (rows[j][0] - rows[i][0] < 0.08 || !P(rows[i], ix, B + "step.running") || P(rows[i], ix, B + "reading.centre").y < 0.75) { i = j; continue; }
    const v0 = P(rows[i], ix, B + "reading.velocity"); if (Math.hypot(v0.x, v0.z) < 1.4) { i = j; continue; }
    for (let k = i; k <= j; k++) { const s = String(rows[k][ix(B + "plan.groups")] ?? ""); if (!s.includes("|")) continue; const [l, r, a, rest] = s.split("|").map(Number); const tenth = Math.min(9, Math.floor(10 * (k - i) / (j - i + 1)));
      G.stance[tenth].push(sd === "left" ? l : r); G.swing[tenth].push(sd === "left" ? r : l); G.arms[tenth].push(a); G.rest[tenth].push(rest); } i = j; } }
const med = (xs) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[s.length >> 1] : NaN; };
for (const [k, T] of Object.entries(G)) console.log(k.padEnd(7) + T.map((x) => med(x).toFixed(2).padStart(7)).join(""));
