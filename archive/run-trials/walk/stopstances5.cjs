// Each trial's first three running stances after the stop order: landing ahead of the centre (m), its neutral point (speed x
// 0.07), speed at touchdown and the speed change and height change to the stance's end; and whether the trial went down.
const B = "body.mind.layers.motor.balance."; const V = "body.mind.layers.view.";
const yA = (q) => { const { x, y, z, w } = q; return [2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x)]; };
const out = { down: [], up: [] }; for (const file of process.argv.slice(2)) { const all = require(require("path").resolve(file));
for (const [name, t] of Object.entries(all)) { const ix = (q) => t.paths.indexOf(q) + 1; const P = (r, q) => { const i = ix(q); if (!i) return null; let v = r[i]; if (typeof v === "string" && (v[0] === "{" || v[0] === "[")) v = JSON.parse(v); return v; };
  const R = t.rows; let stop = null, down = Infinity; for (let i = 1; i < R.length; i++) { if (stop === null && P(R[i - 1], "script.orders.move") && !P(R[i], "script.orders.move") && R[i][0] > 3) stop = i; if (down === Infinity && P(R[i], V + "down")) down = R[i][0]; }
  if (stop === null) continue; const st = [];
  for (let j = stop; j < R.length && st.length < 3 && R[j][0] < down; j++) for (const sd of ["left", "right"]) { const l = (r) => (P(r, B + "reading.ends.foot." + sd + ".load") ?? 0) > 0.33;
    if (!l(R[j - 1]) && l(R[j]) && P(R[j], B + "step.running")) { const v = P(R[j], B + "reading.velocity"), c = P(R[j], B + "reading.centre"), m = P(R[j], B + "reading.ends.foot." + sd + ".middle"); const s = Math.hypot(v.x, v.z);
      let e = j; while (e < R.length - 1 && l(R[e])) e++; const v2 = P(R[e], B + "reading.velocity"), c2 = P(R[e], B + "reading.centre");
      const missOf = (j, e) => { let x = 0, y = 0, k = 0, n = 0; for (let q = j; q < e; q++) { const sf = P(R[q], B + "reading.shortfall"); const m = sf && sf.force; const mo = sf && sf.moment; const vv = P(R[q], B + "reading.velocity"); if (!m || typeof m !== "object") continue; const sp = Math.hypot(vv.x, vv.z); x += (m.x * vv.x + m.z * vv.z) / sp; y += m.y; k += (mo.x * vv.z - mo.z * vv.x) / sp; n++; } return n ? [x / n, y / n, k / n] : [NaN, NaN, NaN]; };
      const Lof = (r) => { const g = String(P(r, B + "reading.groups") ?? "").split("|").map(Number); return g.length === 4 ? g.reduce((x, y) => x + y, 0) : NaN; };
      const pit = (r, vv) => { const a = yA(P(r, V + "segments.lowerTrunk").rotation); const sp = Math.hypot(vv.x, vv.z); return Math.atan2(-(a[0] * vv.x / sp + a[2] * vv.z / sp), -a[1]) * 57.3 + 6.6; };
      st.push([((m.x - c.x) * v.x + (m.z - c.z) * v.z) / s, s * 0.07, s, Math.hypot(v2.x, v2.z) - s, c2.y - c.y, R[e][0] - R[j][0], pit(R[j], v), pit(R[e], v), v.y, Lof(R[j]), Lof(R[e]), ...missOf(j, e)]); } }
  (down < Infinity && down > R[stop][0] ? out.down : out.up).push(st); } }
for (const k of ["down", "up"]) { console.log(k, out[k].length, "trials"); for (let n = 0; n < 3; n++) { const a = out[k].map((s) => s[n]).filter(Boolean); if (!a.length) continue;
  const m = (i) => (a.reduce((x, s) => x + s[i], 0) / a.length).toFixed(3); console.log(`  stance ${n + 1}: ahead ${m(0)} neutral ${m(1)} speed ${m(2)} speed change ${m(3)} height change ${m(4)} seconds ${m(5)} trunk ${m(6)}->${m(7)} vy ${m(8)} L ${m(9)}->${m(10)} short along ${m(11)} up ${m(12)} pitch moment ${m(13)}; short of neutral ${a.filter((s) => s[0] < s[1]).length}/${a.length}`); } }
