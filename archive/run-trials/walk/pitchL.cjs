// Running at 1.4+ m/s: the whole body's pitch momentum (reading.momentum about the axis right of its way, + pitching forward),
// kg m^2/s, by single-stance tenth, and its change per second in stance and in flight.
const all = require(require("path").resolve(process.argv[2])); const B = "body.mind.layers.motor.balance.";
const P = (r, ix, q) => { let v = r[ix(q)]; if (typeof v === "string" && (v[0] === "{" || v[0] === "[")) { try { v = JSON.parse(v); } catch { v = null; } } return v; };
const T = Array.from({ length: 10 }, () => []); const rate = { stance: [0, 0], flight: [0, 0] };
const pitch = (r, ix) => { const v = P(r, ix, B + "reading.velocity"), L = P(r, ix, B + "reading.momentum"); const s = Math.hypot(v.x, v.z); return (L.x * v.z - L.z * v.x) / s; };
for (const t of Object.values(all)) { const ix = (q) => t.paths.indexOf(q) + 1; const rows = t.rows; const on = (r, sd) => (P(r, ix, B + "reading.ends.foot." + sd + ".load") ?? 0) > 0.33;
  for (let k = 0; k < rows.length - 1; k++) { const r = rows[k]; if (!P(r, ix, B + "step.running") || P(r, ix, B + "reading.centre").y < 0.75) continue; const v = P(r, ix, B + "reading.velocity"); if (Math.hypot(v.x, v.z) < 1.4) continue;
    const any = on(rows[k + 1], "left") || on(rows[k + 1], "right"); const x = any ? rate.stance : rate.flight; x[0] += pitch(rows[k + 1], ix) - pitch(r, ix); x[1] += rows[k + 1][0] - r[0]; }
  for (const [sd, ot] of [["left", "right"], ["right", "left"]]) for (let i = 1; i < rows.length - 1; i++) { if (!on(rows[i], sd) || on(rows[i - 1], sd)) continue;
    let j = i; while (j + 1 < rows.length - 1 && on(rows[j + 1], sd)) j++; if (rows[j][0] - rows[i][0] < 0.08 || !P(rows[i], ix, B + "step.running") || P(rows[i], ix, B + "reading.centre").y < 0.75) { i = j; continue; }
    const v0 = P(rows[i], ix, B + "reading.velocity"); if (Math.hypot(v0.x, v0.z) < 1.4) { i = j; continue; }
    for (let k = i; k <= j; k++) T[Math.min(9, Math.floor(10 * (k - i) / (j - i + 1)))].push(pitch(rows[k], ix)); i = j; } }
const med = (xs) => { const s = [...xs].sort((a, b) => a - b); return s[s.length >> 1]; };
console.log("pitch L by tenth " + T.map((x) => med(x).toFixed(2).padStart(7)).join(""));
console.log("change per s: stance " + (rate.stance[0] / rate.stance[1]).toFixed(2) + ", flight " + (rate.flight[0] / rate.flight[1]).toFixed(2));
