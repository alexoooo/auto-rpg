// Single-support stances: the pitch the whole body gained (L forward about the run's right) against what the ground's force, at the
// sole's middle (or the foot segment, FOOT=seg), gives about the centre; split by where along the stance; by speed.
const all = require(require("path").resolve(process.argv[2])); const B = "body.mind.layers.motor.balance."; const V = "body.mind.layers.view.segments."; const m = 79;
const P = (r, ix, q) => { let v = r[ix(q)]; if (typeof v === "string" && (v[0] === "{" || v[0] === "[")) { try { v = JSON.parse(v); } catch { const mm = v.match(/"position":(\{[^}]*\})/); v = mm ? { position: JSON.parse(mm[1]) } : null; } } return v; };
const S = [];
for (const t of Object.values(all)) { const ix = (q) => t.paths.indexOf(q) + 1; const rows = t.rows; const on = (r, sd) => !!P(r, ix, B + "reading.ends.foot." + sd + ".touching");
  const sole = (r, sd) => { const mid = ix(B + "reading.ends.foot." + sd + ".middle") ? P(r, ix, B + "reading.ends.foot." + sd + ".middle") : null; return mid ?? P(r, ix, V + "foot." + sd).position; };
  for (const [sd, ot] of [["left", "right"], ["right", "left"]]) for (let i = 1; i < rows.length; i++) { if (!on(rows[i], sd) || on(rows[i - 1], sd)) continue;
    let j = i; while (j + 1 < rows.length && on(rows[j + 1], sd)) j++; if (rows[j][0] - rows[i][0] < 0.08 || P(rows[i], ix, B + "step.running") === false || P(rows[i], ix, B + "reading.centre").y < 0.75) { i = j; continue; }
    let both = 0; for (let k = i; k <= j; k++) if (on(rows[k], ot)) both++; if (both > 2) { i = j; continue; }
    const v0 = P(rows[i], ix, B + "reading.velocity"), sp = Math.hypot(v0.x, v0.z); const rx = v0.z / sp, rz = -v0.x / sp; // the run's right
    const Lp = (k) => { const L = P(rows[k], ix, B + "reading.momentum"); return -(L.x * rx + L.z * rz); };
    let ground = [0, 0]; for (let k = i + 1; k <= j; k++) { const dt = rows[k][0] - rows[k - 1][0]; const c = P(rows[k], ix, B + "reading.centre"), f = sole(rows[k], sd);
      const v = P(rows[k], ix, B + "reading.velocity"), w = P(rows[k - 1], ix, B + "reading.velocity"); const F = [m * (v.x - w.x) / dt, m * ((v.y - w.y) / dt + 9.81), m * (v.z - w.z) / dt];
      const d = [f.x - c.x, f.y - c.y, f.z - c.z]; const M = [d[1] * F[2] - d[2] * F[1], d[2] * F[0] - d[0] * F[2], d[0] * F[1] - d[1] * F[0]];
      ground[k - i <= (j - i) / 2 ? 0 : 1] += -(M[0] * rx + M[2] * rz) * dt; }
    S.push({ sp, gained: Lp(j) - Lp(i), first: ground[0], second: ground[1] }); i = j; } }
const med = (xs) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[s.length >> 1].toFixed(1) : "-"; };
for (const [a, b] of [[1, 1.5], [1.5, 2], [2, 2.5], [2.5, 3.5], [3.5, 9]]) { const x = S.filter((q) => q.sp >= a && q.sp < b); if (!x.length) continue;
  console.log(`${a}-${b} m/s: ${x.length} stances; pitch gained ${med(x.map(q => q.gained))}; the ground gave ${med(x.map(q => q.first + q.second))} (first half ${med(x.map(q => q.first))}, second ${med(x.map(q => q.second))})`); }
