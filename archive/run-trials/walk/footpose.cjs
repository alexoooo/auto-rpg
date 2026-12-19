// Bearing stances (run at 1.4+ m/s, or "walk"), by tenths: the foot segment's centre height (mm from the stance's start) and
// how far it has turned since the stance began (deg), and the vertical component of each of its local axes (x100), medians.
const all = require(require("path").resolve(process.argv[2])); const walk = process.argv[3] === "walk"; const B = "body.mind.layers.motor.balance.";
const P = (r, ix, q) => { let v = r[ix(q)]; if (typeof v === "string" && (v[0] === "{" || v[0] === "[")) { try { v = JSON.parse(v); } catch { v = null; } } return v; };
const up = (q, a) => { const { x, y, z, w } = q; return a === 0 ? 2 * (x * y + w * z) : a === 1 ? 1 - 2 * (x * x + z * z) : 2 * (y * z - w * x); };
const T = Array.from({ length: 10 }, () => ({ h: [], turn: [], yaw: [], a0: [], a1: [], a2: [] }));
for (const t of Object.values(all)) { const ix = (q) => t.paths.indexOf(q) + 1; const rows = t.rows; const on = (r, sd) => (P(r, ix, B + "reading.ends.foot." + sd + ".load") ?? 0) > 0.33;
  for (const [sd, ot] of [["left", "right"], ["right", "left"]]) for (let i = 1; i < rows.length - 1; i++) { if (!on(rows[i], sd) || on(rows[i - 1], sd)) continue;
    let j = i; while (j + 1 < rows.length - 1 && on(rows[j + 1], sd)) j++; if (rows[j][0] - rows[i][0] < 0.08 || !!P(rows[i], ix, B + "step.running") === walk || P(rows[i], ix, B + "reading.centre").y < 0.75) { i = j; continue; }
    const v0 = P(rows[i], ix, B + "reading.velocity"), sp = Math.hypot(v0.x, v0.z); if (walk ? sp < 0.5 || sp > 1.4 : sp < 1.4) { i = j; continue; }
    const f0 = P(rows[i], ix, "body.mind.layers.view.segments.foot." + sd); if (!f0) { i = j; continue; }
    for (let k = i; k <= j; k++) { if (on(rows[k], ot)) continue; const f = P(rows[k], ix, "body.mind.layers.view.segments.foot." + sd); const x = T[Math.min(9, Math.floor(10 * (k - i) / (j - i + 1)))];
      const a = f.rotation, b = f0.rotation; const dot = Math.abs(a.x * b.x + a.y * b.y + a.z * b.z + a.w * b.w);
      const head = (q) => { const { x, y, z, w } = q; const vx = 2 * (x * y - w * z), vz = 2 * (y * z + w * x); return Math.atan2(vx, vz); };
      let d = head(a) - head(b); d = Math.atan2(Math.sin(d), Math.cos(d)); x.yaw.push(Math.abs(d) * 57.3); x.h.push(1000 * (f.position.y - f0.position.y)); x.turn.push(2 * Math.acos(Math.min(1, dot)) * 57.3); for (let c = 0; c < 3; c++) x["a" + c].push(100 * up(a, c)); } i = j; } }
const med = (xs) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[s.length >> 1].toFixed(0) : "-"; };
for (const [k, n] of [["h", "height mm"], ["turn", "turned deg"], ["yaw", "|yaw| deg"], ["a0", "local x up"], ["a1", "local y up"], ["a2", "local z up"]]) console.log(n.padEnd(12) + T.map((x) => med(x[k]).padStart(6)).join(""));
