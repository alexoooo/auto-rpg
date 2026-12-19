// The stop from its order: speed at 0, 0.5, 1, 2, 3 s, the plan's speed, running still, and each stance after it (landing ahead
// of the centre, its time, flown before it).
const B = "body.mind.layers.motor.balance.";
const all = require(require("path").resolve(process.argv[2]));
const rows = [];
for (const [name, t] of Object.entries(all)) {
  const ix = (q) => t.paths.indexOf(q) + 1; const P = (r, q) => { let v = r[ix(q)]; if (typeof v === "string" && (v[0] === "{" || v[0] === "[")) v = JSON.parse(v); return v; };
  const R = t.rows; let k = -1;
  for (let i = 1; i < R.length; i++) { const m = P(R[i], "script.orders.move"), m0 = P(R[i - 1], "script.orders.move"); if (m0 && (!m || (typeof m === "object" && Object.keys(m).length === 0) || m === "null") && R[i][0] > 5) { k = i; break; } }
  if (k < 0) { rows.push(`${name}: no order to stop seen (${JSON.stringify(P(R[R.length - 1], "script.orders.move")).slice(0, 60)}) end ${R[R.length - 1][0]}`); continue; }
  const t0 = R[k][0]; const at = (s) => { const i = R.findIndex((r) => r[0] >= t0 + s); return i < 0 ? null : i; };
  const sp = (i) => { if (i === null) return "-"; const v = P(R[i], B + "reading.velocity"); return Math.hypot(v.x, v.z).toFixed(2); };
  const pv = (i) => { if (i === null) return "-"; const v = P(R[i], B + "plan.velocity"); return v ? Math.hypot(v.x, v.z).toFixed(2) : "?"; };
  const run = (i) => i === null ? "-" : P(R[i], B + "step.running") ? "R" : "w";
  const load = (q, sd) => (P(R[q], B + "reading.ends.foot." + sd + ".load") ?? 0) > 0.33;
  const st = [];
  for (const sd of ["left", "right"]) for (let q = k; q < Math.min(R.length, at(3) ?? R.length); q++) if (load(q, sd) && !load(q - 1, sd)) {
    let e = q; while (e < R.length && load(e, sd)) e++; const c = P(R[q], B + "reading.centre"); const m = P(R[q], B + "reading.ends.foot." + sd + ".middle"); const v = P(R[q], B + "reading.velocity"); const s = Math.hypot(v.x, v.z);
    st.push([R[q][0] - t0, ((m.x - c.x) * v.x + (m.z - c.z) * v.z) / s, R[e]?.[0] - R[q][0]]); }
  st.sort((a, b) => a[0] - b[0]);
  rows.push(`${name} t0 ${t0.toFixed(1)} speed ${[0, 0.5, 1, 2, 3].map((s) => sp(at(s))).join(" ")} plan ${[0, 0.5, 1, 2].map((s) => pv(at(s))).join(" ")} ${[0, 1, 2, 3].map((s) => run(at(s))).join("")} | ` + st.slice(0, 8).map(([a, d, T]) => `${a.toFixed(2)}:${d.toFixed(2)}/${T.toFixed(2)}`).join(" "));
}
console.log(rows.join("\n"));
