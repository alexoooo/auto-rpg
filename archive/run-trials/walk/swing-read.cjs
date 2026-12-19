// node swing-read.cjs <trace.json>: each step's phases from balance's underway: swing's time asked and taken, its foot's top
const tr = require(process.argv[2]); const T = tr[Object.keys(tr)[0]]; const P = T.paths;
const ix = (s) => P.findIndex((p) => p.endsWith(s)) + 1;
const iu = ix("step.underway"), iL = ix("foot.left.position"), iR = ix("foot.right.position"), iv = ix("reading.velocity");
let last = [], cur = null; const t0 = T.rows[0][0]; const out = [];
for (const r0 of T.rows) { const r = r0.map((v, i) => (v === null ? last[i] : v)); last = r;
  const u = String(r[iu] ?? ""); const ph = (u.match(/"phase":"(\w+)"/) || [])[1]; const foot = (u.match(/"foot":"foot\.(\w+)"/) || [])[1];
  const sec = +((u.match(/"seconds":([0-9.]+)/) || [])[1]);
  const t = r[0] - t0;
  if (ph === "swing" && (!cur || cur.foot !== foot)) { cur = { foot, from: t, sec, top: 0 }; }
  if (cur && ph === "swing") { const y = JSON.parse(r[cur.foot === "left" ? iL : iR]).y; cur.top = Math.max(cur.top, y); }
  if (cur && ph !== "swing") { out.push(`${cur.foot[0].toUpperCase()} swing ${cur.from.toFixed(2)}-${t.toFixed(2)} took ${(t - cur.from).toFixed(2)} asked ${cur.sec.toFixed(2)} foot top ${cur.top.toFixed(3)}`); cur = null; }
}
console.log(out.filter((l) => +l.split(" ")[2].split("-")[0] > +(process.argv[3] || 0)).slice(0, +(process.argv[4] || 40)).join("\n"));
// flights: balance's own flag
{ const fi = ix("underway.flown"); if (fi > 0) { let l = [], on = null, n = 0; const fl = [];
  for (const r0 of T.rows) { const r = r0.map((v, i) => (v === null ? l[i] : v)); l = r; const t = r[0] - t0; const f = r[fi] === true || r[fi] === "true";
    if (f && on === null) on = t; if (!f && on !== null) { fl.push(`${on.toFixed(2)}-${t.toFixed(2)}`); n += t - on; on = null; } }
  console.log(`flown ${n.toFixed(2)} s: ${fl.slice(0, 12).join(" ")}`); } }
