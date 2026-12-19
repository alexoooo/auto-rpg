// Running stances at 1.5+ m/s: the trunk's tilt (deg, + forward) at touchdown, take-off and the next touchdown; the share of
// stances whose tilt goes back more than 15 deg from touchdown to the next touchdown, and how many falls (centre < 0.7) come
// within 0.8 s after such a stance.
const all = require(require("path").resolve(process.argv[2])); const B = "body.mind.layers.motor.balance.", V = "body.mind.layers.view.segments.";
const axis = (q) => { const { x, y, z, w } = q; return [2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x)]; };
const P = (r, ix, q) => { let v = r[ix(q)]; if (typeof v === "string" && (v[0] === "{" || v[0] === "[")) { try { v = JSON.parse(v); } catch { const m = v.match(/"rotation":(\{[^}]*\})/); v = m ? { rotation: JSON.parse(m[1]) } : null; } } return v; };
let n = 0, back = 0, falls = 0, fallsAfter = 0; const d1 = [], d2 = [];
for (const t of Object.values(all)) { const ix = (q) => t.paths.indexOf(q) + 1; const rows = t.rows; const on = (r, sd) => (P(r, ix, B + "reading.ends.foot." + sd + ".load") ?? 0) > 0.33;
  const tilt = (r) => { const v = P(r, ix, B + "reading.velocity"); const sp = Math.hypot(v.x, v.z); const u = axis(P(r, ix, V + "lowerTrunk").rotation); return Math.atan2(-(u[0] * v.x + u[2] * v.z) / sp, -u[1]) * 57.3; };
  const fall = rows.findIndex((r, k) => k > 0 && P(r, ix, B + "reading.centre").y < 0.7); if (fall >= 0) falls++;
  const st = []; for (let k = 1; k < (fall >= 0 ? fall : rows.length); k++) for (const sd of ["left", "right"]) {
    if (on(rows[k], sd) && !on(rows[k - 1], sd) && !(st.length && st[st.length - 1].sd === sd && k - st[st.length - 1].off < 5)) st.push({ sd, on: k, off: null });
    else if (!on(rows[k], sd) && on(rows[k - 1], sd) && st.length && st[st.length - 1].sd === sd) st[st.length - 1].off = k; }
  let flagged = [];
  for (let i = 0; i + 1 < st.length; i++) { const a = st[i]; if (!a.off) continue; const r = rows[a.on]; const v = P(r, ix, B + "reading.velocity"); if (!P(r, ix, B + "step.running") || Math.hypot(v.x, v.z) < 1.5) continue;
    n++; const t0 = tilt(r), t1 = tilt(rows[a.off]), t2 = tilt(rows[st[i + 1].on]); d1.push(t1 - t0); d2.push(t2 - t1); if (t2 - t0 < -15) { back++; flagged.push(r[0]); } }
  if (fall >= 0 && flagged.some((x) => rows[fall][0] - x < 0.8 && rows[fall][0] > x)) fallsAfter++; }
const q = (xs, p) => { const s = [...xs].sort((a, b) => a - b); return s[Math.floor(p * (s.length - 1))].toFixed(0); };
console.log(`${n} stances; tilt change touchdown→take-off 10/50/90% ${q(d1, .1)}/${q(d1, .5)}/${q(d1, .9)}, take-off→next touchdown ${q(d2, .1)}/${q(d2, .5)}/${q(d2, .9)}`);
console.log(`${back} stances (${(100 * back / n).toFixed(1)}%) end more than 15 deg further back at the next touchdown; ${falls} falls, ${fallsAfter} within 0.8 s after one`);
