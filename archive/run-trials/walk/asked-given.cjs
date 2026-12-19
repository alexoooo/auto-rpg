// A flying stance's asked pitch moment against the change of the body's pitch momentum it got, and the solve's own shortfall, by stance.
const all = require(require("path").resolve(process.argv[2])); const B = "body.mind.layers.motor.balance.";
const P = (r, ix, q) => { let v = r[ix(q)]; if (typeof v === "string" && (v[0] === "{" || v[0] === "[")) v = JSON.parse(v); return v; };
const out = { fall: [], other: [] };
for (const [id, t] of Object.entries(all)) { const ix = (q) => t.paths.indexOf(q) + 1; const rows = t.rows;
  let fallAt = rows.length; for (let i = 0; i < rows.length; i++) { const c = P(rows[i], ix, B + "reading.centre"); if (c && c.y < 0.55) { fallAt = i; break; } }
  let cur = null; const stances = [];
  for (let i = 1; i + 1 < Math.min(rows.length, fallAt); i++) { const r = rows[i], d = P(r, ix, B + "plan.dbg"), on = P(r, ix, B + "step.running") && !P(r, ix, B + "step.underway.flown") && Array.isArray(d);
    if (!on) { if (cur) { stances.push(cur); cur = null; } continue; }
    const dn = P(rows[i + 1], ix, B + "plan.dbg"), dp = P(rows[i - 1], ix, B + "plan.dbg"); if (!Array.isArray(dn) || !Array.isArray(dp)) continue;
    const v = P(r, ix, B + "reading.velocity"), sp = Math.hypot(v.x, v.z), sm = P(r, ix, B + "reading.shortfall.moment");
    const short = sm ? (sm.x * v.z - sm.z * v.x) / sp : 0;
    cur ??= { t: i / 60, n: 0, asked: 0, got: 0, short: 0, L0: d[1], want: d[2] }; cur.n++; cur.asked += d[0]; cur.got += (dn[1] - dp[1]) * 30; cur.short += short; cur.L1 = d[1]; }
  if (cur) stances.push(cur);
  const fell = fallAt < rows.length; stances.forEach((s, k) => (fell && k >= stances.length - 2 ? out.fall : out.other).push(s)); }
for (const [k, a] of Object.entries(out)) { const S = a.filter((s) => s.n >= 4); console.log(`${k}: ${S.length} stances`);
  for (const s of (k === "fall" ? S : S.filter((_, i) => i % 12 === 0)))
    console.log(`  t ${s.t.toFixed(2)} n ${s.n} L ${s.L0.toFixed(1)} -> ${s.L1.toFixed(1)} (wants ${s.want.toFixed(1)}) | asked ${(s.asked / s.n).toFixed(0)} got ${(s.got / s.n).toFixed(0)} shortfall ${(s.short / s.n).toFixed(0)} N m`); }
