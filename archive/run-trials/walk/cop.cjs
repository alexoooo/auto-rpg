// Single-support running stances: where along the run the ground's force must act for the pitch the body gained (the effective
// centre of pressure), against the sole's middle, m (+ toward the toes), by stance half; and where the sole is against the centre.
const all = require(require("path").resolve(process.argv[2])); const B = "body.mind.layers.motor.balance."; const m = 79;
const P = (r, ix, q) => { let v = r[ix(q)]; if (typeof v === "string" && (v[0] === "{" || v[0] === "[")) { try { v = JSON.parse(v); } catch { v = null; } } return v; };
const S = [];
for (const t of Object.values(all)) { const ix = (q) => t.paths.indexOf(q) + 1; const rows = t.rows; const on = (r, sd) => !!P(r, ix, B + "reading.ends.foot." + sd + ".touching");
  for (const [sd, ot] of [["left", "right"], ["right", "left"]]) for (let i = 1; i < rows.length; i++) { if (!on(rows[i], sd) || on(rows[i - 1], sd)) continue;
    let j = i; while (j + 1 < rows.length && on(rows[j + 1], sd)) j++; if (rows[j][0] - rows[i][0] < 0.08 || !P(rows[i], ix, B + "step.running") || P(rows[i], ix, B + "reading.centre").y < 0.75) { i = j; continue; }
    let both = 0; for (let k = i; k <= j; k++) if (on(rows[k], ot)) both++; if (both > 2) { i = j; continue; }
    const v0 = P(rows[i], ix, B + "reading.velocity"), sp = Math.hypot(v0.x, v0.z); const ux = v0.x / sp, uz = v0.z / sp, rx = uz, rz = -ux;
    const Lp = (k) => { const L = P(rows[k], ix, B + "reading.momentum"); return -(L.x * rx + L.z * rz); };
    const tau = (d, F) => { const M = [d[1] * F[2] - d[2] * F[1], d[2] * F[0] - d[0] * F[2], d[0] * F[1] - d[1] * F[0]]; return -(M[0] * rx + M[2] * rz); };
    const half = [{ gain: 0, at: 0, per: 0 }, { gain: 0, at: 0, per: 0 }];
    for (let k = i + 1; k <= j; k++) { const dt = rows[k][0] - rows[k - 1][0]; const c = P(rows[k], ix, B + "reading.centre"), f = P(rows[k], ix, B + "reading.ends.foot." + sd + ".middle");
      const v = P(rows[k], ix, B + "reading.velocity"), w = P(rows[k - 1], ix, B + "reading.velocity"); const F = [m * (v.x - w.x) / dt, m * ((v.y - w.y) / dt + 9.81), m * (v.z - w.z) / dt];
      const h = half[k - i <= (j - i) / 2 ? 0 : 1]; h.gain += Lp(k) - Lp(k - 1); h.at += tau([f.x - c.x, f.y - c.y, f.z - c.z], F) * dt; h.per += tau([ux, 0, uz], F) * dt; }
    const c = P(rows[i], ix, B + "reading.centre"), f = P(rows[i], ix, B + "reading.ends.foot." + sd + ".middle");
    S.push({ sp, ahead: (f.x - c.x) * ux + (f.z - c.z) * uz, gained: Lp(j) - Lp(i), cop: half.map((h) => (h.gain - h.at) / h.per) }); i = j; } }
const med = (xs) => { const s = [...xs].filter(Number.isFinite).sort((a, b) => a - b); return s.length ? s[s.length >> 1].toFixed(3) : "-"; };
for (const [a, b] of [[1, 1.5], [1.5, 2], [2, 3], [3, 9]]) { const x = S.filter((q) => q.sp >= a && q.sp < b); if (!x.length) continue;
  console.log(`${a}-${b} m/s: ${x.length} stances, landing ${med(x.map(q => q.ahead))} ahead, pitch gained ${med(x.map(q => q.gained))}; centre of pressure from the sole's middle: first half ${med(x.map(q => q.cop[0]))}, second ${med(x.map(q => q.cop[1]))}`); }
