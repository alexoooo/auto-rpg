// node walk-read.cjs <trace.json>: balance's walk stride by stride on its trial, then its channels' saturation
const tr = require(process.argv[2]); const k = Object.keys(tr)[0]; const T = tr[k]; const P = T.paths;
const ix = (s) => P.findIndex((p) => p.endsWith(s)) + 1;
const parse = (v) => { if (v === null || v === undefined) return v; if (typeof v !== "string") return v; try { return JSON.parse(v); } catch { return v; } };
const rows = []; let last = [];
for (const r of T.rows) { const o = r.map((v, i) => (v === null ? last[i] : v)); rows.push(o); last = o; }
const at = (r, s) => parse(r[ix(s)]);
const t0 = rows[0][0];
// heading: the mean velocity from 2 to 4 s
let hx = 0, hz = 0; for (const r of rows) if (r[0] - t0 > 2 && r[0] - t0 < 4) { const v = at(r, "reading.velocity"); hx += v.x; hz += v.z; }
const hn = Math.hypot(hx, hz); const fx = hx / hn, fz = hz / hn;
const along = (v) => v.x * fx + v.z * fz;
const down = (r, side) => at(r, side === "L" ? "foot.left.position" : "foot.right.position").y < 0.04;
const pitch = (r) => { const q = at(r, "root.rotation"); const ux = 2 * (q.x * q.y - q.w * q.z) * 0 + 2 * (q.x * q.y + q.w * q.z), uy = 1 - 2 * (q.x * q.x + q.z * q.z), uz = 2 * (q.y * q.z - q.w * q.x);
  return Math.atan2(ux * fx + uz * fz, uy) * 180 / Math.PI; };
// support and strides
let prev = null; const events = []; let sup = { single: 0, double: 0, air: 0 }; const supW = [];
for (const r of rows) {
  const t = r[0] - t0; const L = down(r, "L"), R = down(r, "R");
  if (prev) { for (const [s, now, was] of [["L", L, prev.L], ["R", R, prev.R]]) if (now !== was) events.push([t, s, now ? "lands" : "lifts", r]); }
  prev = { L, R };
}
const footOf = (r, s) => at(r, s === "L" ? "foot.left.position" : "foot.right.position");
console.log("event   t     | v along | pace | crouch | step len (landing foot past the other) | swing s asked | pitch");
let lastLift = {};
for (const [t, s, what, r] of events) {
  if (t > 5) break;
  const v = along(at(r, "reading.velocity")); const pace = at(r, "balance.pace"); const pc = Math.hypot(pace[0], pace[1]);
  const u = String(r[ix("step.underway")]); const sec = (u.match(/"seconds\\?":([0-9.]+)/) || u.match(/seconds\\":([0-9.]+)/) || [])[1];
  const f = footOf(r, s), o = footOf(r, s === "L" ? "R" : "L"); const len = (f.x - o.x) * fx + (f.z - o.z) * fz;
  const c = at(r, "reading.centre"); const cpast = (c.x - f.x) * fx + (c.z - f.z) * fz;
  let extra = ""; if (what === "lifts") lastLift[s] = t; else if (lastLift[s] !== undefined) extra = ` swung ${(t - lastLift[s]).toFixed(2)}s`;
  console.log(`${s} ${what.padEnd(5)} ${t.toFixed(2)} | ${v.toFixed(2)} | ${pc.toFixed(2)} | ${(+at(r, "plan.crouch")).toFixed(3)} | ${what === "lands" ? len.toFixed(2) + " centre past it " + cpast.toFixed(2) : "      centre past it " + cpast.toFixed(2)} | ${sec ?? "?"} | ${pitch(r).toFixed(0)}${extra}`);
}
// support shares and saturation over a window
const win = (a, b) => { const s = { single: 0, double: 0, air: 0 }; const sat = {}; const mx = {}; let n = 0; let vs = 0;
  for (const r of rows) { const t = r[0] - t0; if (t < a || t >= b) continue; n++; const L = down(r, "L"), R = down(r, "R"); s[L && R ? "double" : L || R ? "single" : "air"]++; vs += along(at(r, "reading.velocity"));
    for (const i of [16, 17, 18, 19, 20, 21, 29, 30, 31, 32, 33, 34]) { const a = Math.abs(+at(r, `activation.${i}`)); if (a >= 0.98) sat[i] = (sat[i] || 0) + 1; mx[i] = Math.max(mx[i] || 0, Math.abs(+at(r, `pulled.${i}`))); } }
  console.log(`${a}-${b}s: v ${(vs / n).toFixed(2)}; single ${(s.single / n * 100).toFixed(0)}% double ${(s.double / n * 100).toFixed(0)}% air ${(s.air / n * 100).toFixed(0)}%; activation at 1: ${Object.entries(sat).map(([i, c]) => `${i} ${(c / n * 100).toFixed(0)}%`).join(", ")}; most torque ${Object.entries(mx).map(([i, c]) => `${i}:${c.toFixed(0)}`).join(" ")}`); };
for (const [a, b] of [[0.3, 1], [1, 2], [2, 3], [3, 4]]) win(a, b);
