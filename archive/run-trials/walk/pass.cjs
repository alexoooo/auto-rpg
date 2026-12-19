// Single-support stances (run at 1.4+ m/s, or "walk"), by tenths: the share of steps whose solve ended its last pass with
// torques still past their strength (plan.pass: pass|count|excess N m|first names), and the median excess there.
const all = require(require("path").resolve(process.argv[2])); const walk = process.argv[3] === "walk"; const B = "body.mind.layers.motor.balance.";
const P = (r, ix, q) => { let v = r[ix(q)]; if (typeof v === "string" && (v[0] === "{" || v[0] === "[")) { try { v = JSON.parse(v); } catch { v = null; } } return v; };
const T = Array.from({ length: 10 }, () => ({ n: 0, over: 0, ex: [], names: {} }));
for (const t of Object.values(all)) { const ix = (q) => t.paths.indexOf(q) + 1; const rows = t.rows; const on = (r, sd) => (P(r, ix, B + "reading.ends.foot." + sd + ".load") ?? 0) > 0.33;
  for (const [sd, ot] of [["left", "right"], ["right", "left"]]) for (let i = 1; i < rows.length - 1; i++) { if (!on(rows[i], sd) || on(rows[i - 1], sd)) continue;
    let j = i; while (j + 1 < rows.length - 1 && on(rows[j + 1], sd)) j++; if (rows[j][0] - rows[i][0] < 0.08 || !!P(rows[i], ix, B + "step.running") === walk || P(rows[i], ix, B + "reading.centre").y < 0.75) { i = j; continue; }
    const v0 = P(rows[i], ix, B + "reading.velocity"), sp = Math.hypot(v0.x, v0.z); if (walk ? sp < 0.5 || sp > 1.4 : sp < 1.4) { i = j; continue; }
    for (let k = i; k <= j; k++) { if (on(rows[k], ot)) continue; const s = String(rows[k + 1][ix(B + "plan.pass")] ?? ""); if (!s.includes("|")) continue;
      const [, cnt, ex, names] = s.split("|"); const x = T[Math.min(9, Math.floor(10 * (k - i) / (j - i + 1)))]; x.n++;
      if (+cnt > 0) { x.over++; x.ex.push(+ex); for (const nm of names.split(",")) { const key = nm.replace(/\d+$/, ""); x.names[key] = (x.names[key] ?? 0) + 1; } } } i = j; } }
const med = (xs) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[s.length >> 1] : 0; };
console.log("over at last " + T.map((x) => (x.n ? Math.round(100 * x.over / x.n) + "%" : "-").padStart(6)).join(""));
console.log("excess N m   " + T.map((x) => String(med(x.ex)).padStart(6)).join(""));
const all2 = {}; for (const x of T) for (const [k, v] of Object.entries(x.names)) all2[k] = (all2[k] ?? 0) + v; console.log("named:", JSON.stringify(Object.entries(all2).sort((a, b) => b[1] - a[1]).slice(0, 8)));
