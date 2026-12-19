// Stances of one sole alone (the other in the air) lasting 0.08 s or more, by speed: the ground's force along the run, N, mean over each
// half of the stance (m times the centre's acceleration along it), and up (m (a_y + g)), peak. RUN=1: only running steps.
const all = require(require("path").resolve(process.argv[2])); const B = "body.mind.layers.motor.balance."; const m = 79.0;
const P = (r, ix, q) => { let v = r[ix(q)]; if (typeof v === "string" && (v[0] === "{" || v[0] === "[")) { try { v = JSON.parse(v); } catch { v = null; } } return v; };
const S = [];
for (const t of Object.values(all)) { const ix = (q) => t.paths.indexOf(q) + 1; const rows = t.rows;
  const on = (r, sd) => !!P(r, ix, B + "reading.ends.foot." + sd + ".touching");
  for (const [sd, ot] of [["left", "right"], ["right", "left"]]) {
    for (let i = 1; i < rows.length; i++) { if (!on(rows[i], sd) || on(rows[i - 1], sd)) continue;
      let j = i; while (j + 1 < rows.length && (on(rows[j + 1], sd) || (j + 2 < rows.length && on(rows[j + 2], sd)))) j++;
      const T = rows[j][0] - rows[i][0]; let both = 0; for (let k = i; k <= j; k++) if (on(rows[k], ot)) both++;
      if (T < 0.08 || both > 0.25 * (j - i + 1) || (process.env.RUN && P(rows[i], ix, B + "step.running") === false)) { i = j; continue; }
      const v0 = P(rows[i], ix, B + "reading.velocity"), sp = Math.hypot(v0.x, v0.z); if (sp < 0.5) { i = j; continue; } const ux = v0.x / sp, uz = v0.z / sp;
      const along = (k) => { const v = P(rows[k], ix, B + "reading.velocity"); return v.x * ux + v.z * uz; };
      const mid = Math.floor((i + j) / 2); const tm = rows[mid][0];
      const first = m * (along(mid) - along(i)) / (tm - rows[i][0]), second = m * (along(j) - along(mid)) / (rows[j][0] - tm);
      let peak = 0; for (let k = i + 2; k <= j; k++) { const a = (P(rows[k], ix, B + "reading.velocity").y - P(rows[k - 2], ix, B + "reading.velocity").y) / (rows[k][0] - rows[k - 2][0]); peak = Math.max(peak, m * (a + 9.81)); }
      S.push({ sp, T, first, second, peak }); i = j; } } }
const med = (xs) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[s.length >> 1].toFixed(0) : "-"; };
for (const [a, b] of [[1, 1.5], [1.5, 2], [2, 2.5], [2.5, 3.5], [3.5, 9]]) { const x = S.filter((q) => q.sp >= a && q.sp < b); if (!x.length) continue;
  console.log(`${a}-${b} m/s: ${x.length} stances of ${med(x.map(q => q.T * 1000))} ms; along the run first half ${med(x.map(q => q.first))} N, second ${med(x.map(q => q.second))} N; up peak ${med(x.map(q => q.peak))} N (${(+med(x.map(q => q.peak)) / (m * 9.81)).toFixed(2)} g)`); }
