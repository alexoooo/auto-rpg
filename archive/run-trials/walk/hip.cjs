// Running single stances at 1.4+ m/s by tenths: each bearing hip and ankle channel (plan.hip): median angle deg, the share within 2
// degrees of a stop (which), and median torque over strength (signed).
const all = require(require("path").resolve(process.argv[2])); const B = "body.mind.layers.motor.balance.";
const P = (r, ix, q) => { let v = r[ix(q)]; if (typeof v === "string" && (v[0] === "{" || v[0] === "[")) { try { v = JSON.parse(v); } catch { v = null; } } return v; };
const C = {};
for (const t of Object.values(all)) { const ix = (q) => t.paths.indexOf(q) + 1; const rows = t.rows; const on = (r, sd) => (P(r, ix, B + "reading.ends.foot." + sd + ".load") ?? 0) > 0.33;
  for (const [sd, ot] of [["left", "right"], ["right", "left"]]) for (let i = 1; i < rows.length - 1; i++) { if (!on(rows[i], sd) || on(rows[i - 1], sd)) continue;
    let j = i; while (j + 1 < rows.length - 1 && on(rows[j + 1], sd)) j++; if (rows[j][0] - rows[i][0] < 0.08 || !P(rows[i], ix, B + "step.running") || P(rows[i], ix, B + "reading.centre").y < 0.75) { i = j; continue; }
    const v0 = P(rows[i], ix, B + "reading.velocity"); if (Math.hypot(v0.x, v0.z) < 1.4) { i = j; continue; }
    for (let k = i; k <= j; k++) { if (on(rows[k], ot)) continue; const s = String(rows[k][ix(B + "plan.hip")] ?? ""); if (!s.includes(":")) continue; const tenth = Math.min(9, Math.floor(10 * (k - i) / (j - i + 1)));
      for (const part of s.split(";")) { const [nm, rest] = part.split(":"); const [tq, st, ang, lo, hi] = rest.split("|").map(Number);
        const c = (C[nm] ??= Array.from({ length: 10 }, () => ({ ang: [], lo: 0, hi: 0, n: 0, ts: [] }))); const x = c[tenth]; x.n++; x.ang.push(ang); if (lo <= 2) x.lo++; if (hi <= 2) x.hi++; x.ts.push(tq / st); } } i = j; } }
const med = (xs) => { const s = [...xs].sort((a, b) => a - b); return s[s.length >> 1]; };
for (const [nm, c] of Object.entries(C)) { console.log(nm.padEnd(5) + " deg     " + c.map((x) => String(med(x.ang)).padStart(6)).join(""));
  console.log("      at min  " + c.map((x) => (Math.round(100 * x.lo / x.n) + "%").padStart(6)).join("")); console.log("      at max  " + c.map((x) => (Math.round(100 * x.hi / x.n) + "%").padStart(6)).join(""));
  console.log("      t/str   " + c.map((x) => (med(x.ts) * 100).toFixed(0).padStart(6)).join("")); }
