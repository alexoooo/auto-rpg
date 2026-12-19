// node speed-read.cjs <trace.json> [<trace.json>...]: the speed along the run's way in half-second windows from the order to go
for (const file of process.argv.slice(2)) {
  const tr = require(file); const T = tr[Object.keys(tr)[0]]; const P = T.paths;
  const ix = (s) => P.findIndex((p) => p.endsWith(s)) + 1; const iv = ix("reading.velocity"), ip = ix("balance.pace");
  let l = [], go = null; const rows = [];
  for (const r0 of T.rows) { const r = r0.map((v, i) => (v === null ? l[i] : v)); l = r; const p = JSON.parse(r[ip] ?? "[0,0]"); if (go === null && Math.hypot(p[0], p[1]) > 0) go = r[0]; rows.push(r); }
  let hx = 0, hz = 0; for (const r of rows) if (r[0] - go > 1.5 && r[0] - go < 3) { const v = JSON.parse(r[iv]); hx += v.x; hz += v.z; } const n = Math.hypot(hx, hz);
  const out = []; for (let a = 0; a < 12; a += 0.5) { let s = 0, k = 0, most = 0; for (const r of rows) { const t = r[0] - go; if (t >= a && t < a + 0.5) { const v = JSON.parse(r[iv]); const u = (v.x * hx + v.z * hz) / n; s += u; k++; most = Math.max(most, u); } } if (k) out.push(`${a.toFixed(1)}:${(s / k).toFixed(2)}`); }
  console.log(file.split("trace-")[1], out.join(" "));
}
