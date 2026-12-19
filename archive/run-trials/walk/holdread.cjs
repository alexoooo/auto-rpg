// At each running touchdown at 2.5+ m/s (the last hold row of that foot before it loads): the hold's asked ahead, the sole's
// actual ahead and its height below the centre against the asked; medians and 10/90%.
const all = require(require("path").resolve(process.argv[2])); const B = "body.mind.layers.motor.balance.";
const P = (r, ix, q) => { let v = r[ix(q)]; if (typeof v === "string" && (v[0] === "{" || v[0] === "[")) { try { v = JSON.parse(v); } catch { v = null; } } return v; };
const cols = { asked: [], actual: [], dropAsked: [], dropActual: [], reach: [] };
for (const t of Object.values(all)) { const ix = (q) => t.paths.indexOf(q) + 1; const rows = t.rows; const on = (r, sd) => (P(r, ix, B + "reading.ends.foot." + sd + ".load") ?? 0) > 0.33;
  for (let k = 1; k < rows.length; k++) for (const sd of ["left", "right"]) { if (!on(rows[k], sd) || on(rows[k - 1], sd) || !P(rows[k], ix, B + "step.running")) continue;
    const v = P(rows[k], ix, B + "reading.velocity"); if (Math.hypot(v.x, v.z) < 2.5) continue;
    for (let j = k - 1; j > k - 30 && j > 0; j--) { const h = String(rows[j][ix(B + "plan.hold")] ?? ""); const [f, a, x, y, b, r] = h.split("|"); if (f && f.includes(sd)) {
      cols.asked.push(+a); cols.actual.push(+x); cols.dropActual.push(+y); cols.dropAsked.push(+b); cols.reach.push(+r); break; } } } }
const q = (xs, p) => { const s = [...xs].sort((a, b) => a - b); return s[Math.floor(p * (s.length - 1))]; };
for (const [k, xs] of Object.entries(cols)) console.log(k.padEnd(11), [0.1, 0.5, 0.9].map((p) => q(xs, p).toFixed(3)).join("  "), "n", xs.length);
