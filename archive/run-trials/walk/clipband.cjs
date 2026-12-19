// Every single-support frame by speed band (walk or run, whatever the step): the share with the bearing knee or ankle past its
// strength (`reading.shortfall.over`), and the knee's median excess.
const all = require(require("path").resolve(process.argv[2])); const B = "body.mind.layers.motor.balance.";
const P = (r, ix, q) => { let v = r[ix(q)]; if (typeof v === "string" && (v[0] === "{" || v[0] === "[")) { try { v = JSON.parse(v); } catch { v = null; } } return v; };
const bands = [[0, 0.5], [0.5, 1], [1, 1.5], [1.5, 2.5], [2.5, 3.5], [3.5, 9]].map(([a, b]) => ({ a, b, n: 0, knee: 0, ankle: 0, any: 0, ex: [] }));
for (const t of Object.values(all)) { const ix = (q) => t.paths.indexOf(q) + 1;
  for (const r of t.rows) { const c = P(r, ix, B + "reading.centre"); if (!c || c.y < 0.75) continue; const on = ["left", "right"].filter((sd) => P(r, ix, B + "reading.ends.foot." + sd + ".touching")); if (on.length !== 1) continue;
    const v = P(r, ix, B + "reading.velocity"), sp = Math.hypot(v.x, v.z); const x = bands.find((q) => sp >= q.a && sp < q.b); x.n++;
    const o = String(r[ix(B + "reading.shortfall.over")] ?? ""); if (o) x.any++; const k = o.split(";").find((e) => e.startsWith("knee.")); if (k) { x.knee++; const [, tq, st] = k.split("|"); x.ex.push(Math.abs(+tq - +st)); } if (o.includes("ankle.")) x.ankle++; } }
for (const x of bands) { if (!x.n) continue; const s = [...x.ex].sort((a, b) => a - b); console.log(`${x.a}-${x.b} m/s: ${x.n} single-support frames; any bearing channel past strength ${(100 * x.any / x.n).toFixed(1)}%, knee ${(100 * x.knee / x.n).toFixed(1)}% (by ${s.length ? s[s.length >> 1].toFixed(0) : "-"} N m), ankle ${(100 * x.ankle / x.n).toFixed(1)}%`); }
