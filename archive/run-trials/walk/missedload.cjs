// Single-support running stances at 1.4+ m/s by tenths: along the run, N: the plan's ask (79 m/s^2 x), what the solve reports
// the soles missed of the last ask (plan.missed), and what the ground gave (the centre's acceleration).
const all = require(require("path").resolve(process.argv[2])); const B = "body.mind.layers.motor.balance.";
const P = (r, ix, q) => { let v = r[ix(q)]; if (typeof v === "string" && (v[0] === "{" || v[0] === "[")) { try { v = JSON.parse(v); } catch { v = null; } } return v; };
const T = Array.from({ length: 10 }, () => ({ ask: [], miss: [], got: [], up: [], missUp: [] }));
for (const t of Object.values(all)) { const ix = (q) => t.paths.indexOf(q) + 1; const rows = t.rows; const on = (r, sd) => (P(r, ix, B + "reading.ends.foot." + sd + ".load") ?? 0) > 0.33;
  for (const [sd, ot] of [["left", "right"], ["right", "left"]]) for (let i = 1; i < rows.length; i++) { if (!on(rows[i], sd) || on(rows[i - 1], sd)) continue;
    let j = i; while (j + 1 < rows.length && on(rows[j + 1], sd)) j++; if (rows[j][0] - rows[i][0] < 0.08 || !P(rows[i], ix, B + "step.running") || P(rows[i], ix, B + "reading.centre").y < 0.75) { i = j; continue; }
    const v0 = P(rows[i], ix, B + "reading.velocity"), sp = Math.hypot(v0.x, v0.z); if (sp < 1.4) { i = j; continue; } const ux = v0.x / sp, uz = v0.z / sp;
    for (let k = i + 1; k <= j; k++) { if (on(rows[k], ot)) continue; const x = T[Math.min(9, Math.floor(10 * (k - i) / (j - i + 1)))]; const d = P(rows[k], ix, B + "plan.dbg"), m = P(rows[k], ix, B + "plan.missed");
      const v = P(rows[k], ix, B + "reading.velocity"), w = P(rows[k - 1], ix, B + "reading.velocity"), dt = rows[k][0] - rows[k - 1][0];
      if (d && d.length) { x.ask.push(79 * d[0]); x.up.push(79 * d[3]); } if (m) { x.miss.push(m.x * ux + m.z * uz); x.missUp.push(m.y); } x.got.push(79 * ((v.x - w.x) * ux + (v.z - w.z) * uz) / dt); } i = j; } }
const med = (xs) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[s.length >> 1].toFixed(0) : "-"; };
for (const [k, n] of [["ask", "asked along"], ["miss", "missed along"], ["got", "given along"], ["up", "asked up"], ["missUp", "missed up"]]) console.log(n.padEnd(13) + T.map((x) => med(x[k]).padStart(6)).join(""));
