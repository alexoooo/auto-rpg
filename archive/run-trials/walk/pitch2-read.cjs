// node pitch2-read.cjs <trace.json> [from to]: the pelvis's pitch forward along the body's way and its roll, by half second from the order to go
const file = process.argv[2]; const tr = require(file); const T = tr[Object.keys(tr)[0]]; const P = T.paths;
const ix = (s) => P.findIndex((p) => p.endsWith(s)) + 1; const iv = ix("reading.velocity"), ip = ix("balance.pace"), ir = ix("root.rotation");
let l = [], go = null; const out = []; const acc = {};
for (const r0 of T.rows) { const r = r0.map((v, i) => (v === null ? l[i] : v)); l = r; const p = JSON.parse(r[ip] ?? "[0,0]"); if (go === null && Math.hypot(p[0], p[1]) > 0) go = r[0]; if (go === null) continue;
  const t = r[0] - go; const v = JSON.parse(r[iv]); const s = Math.hypot(v.x, v.z); if (s < 0.3) continue; const fx = v.x / s, fz = v.z / s;
  const q = JSON.parse(r[ir]); const up = [2 * (q.x * q.y + q.w * q.z), 1 - 2 * (q.x * q.x + q.z * q.z), 2 * (q.y * q.z - q.w * q.x)];
  const pitch = Math.atan2(up[0] * fx + up[2] * fz, up[1]) * 180 / Math.PI; const roll = Math.atan2(up[0] * fz - up[2] * fx, up[1]) * 180 / Math.PI;
  const k = Math.floor(t * 2) / 2; (acc[k] ??= []).push([pitch, roll]); }
console.log(file.split("trace-")[1], Object.entries(acc).filter(([k]) => +k < 14).map(([k, a]) => `${k}:${(a.reduce((s, x) => s + x[0], 0) / a.length).toFixed(0)}/${Math.max(...a.map((x) => Math.abs(x[1]))).toFixed(0)}`).join(" "));
