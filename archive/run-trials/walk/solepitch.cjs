// Single-support running stances at lo-hi m/s by tenths: the bearing sole's pitch from how it stood at the trial's start, deg
// (+ toes down), median.
const all = require(require("path").resolve(process.argv[2])); const lo = +(process.argv[3] ?? 1.5), hi = +(process.argv[4] ?? 3.5); const B = "body.mind.layers.motor.balance.", V = "body.mind.layers.view.segments.";
const P = (r, ix, q) => { let v = r[ix(q)]; if (typeof v === "string" && (v[0] === "{" || v[0] === "[")) { try { v = JSON.parse(v); } catch { v = null; } } return v; };
const qmul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const rot = (q, v) => { const p = qmul(qmul(q, [...v, 0]), [-q[0], -q[1], -q[2], q[3]]); return p.slice(0, 3); };
const Q = (o) => { const r = o.rotation ?? o; return Array.isArray(r) ? r : [r.x, r.y, r.z, r.w]; };
const T = Array.from({ length: 10 }, () => []);
for (const t of Object.values(all)) { const ix = (q) => t.paths.indexOf(q) + 1; const rows = t.rows; const on = (r, sd) => !!P(r, ix, B + "reading.ends.foot." + sd + ".touching");
  for (const [sd, ot] of [["left", "right"], ["right", "left"]]) { const r0 = rows.find((r) => P(r, ix, V + "foot." + sd)); if (!r0) continue; const f0 = P(r0, ix, V + "foot." + sd); const q0 = Q(f0); const inv0 = [-q0[0], -q0[1], -q0[2], q0[3]];
    for (let i = 1; i < rows.length; i++) { if (!on(rows[i], sd) || on(rows[i - 1], sd)) continue; let j = i; while (j + 1 < rows.length && on(rows[j + 1], sd)) j++;
      const c0 = P(rows[i], ix, B + "reading.centre"); const v = P(rows[i], ix, B + "reading.velocity"); const sp = Math.hypot(v.x, v.z);
      if (rows[j][0] - rows[i][0] < 0.08 || c0.y < 0.75 || sp < lo || sp >= hi) { i = j; continue; } const hx = v.x / sp, hz = v.z / sp;
      for (let k = i; k <= j; k++) { const fk = P(rows[k], ix, V + "foot." + sd); if (on(rows[k], ot) || !fk) continue; const q = Q(fk); const u = rot(qmul(q, inv0), [0, 1, 0]);
        T[Math.min(9, Math.floor(10 * (k - i) / (j - i + 1)))].push(180 / Math.PI * Math.atan2(u[0] * hx + u[2] * hz, u[1])); } i = j; } } }
const med = (xs) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[s.length >> 1].toFixed(1) : "-"; };
console.log("sole pitch " + T.map((x) => med(x).padStart(7)).join(""));
