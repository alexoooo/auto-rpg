// Flying landings by speed band: the share whose first touch lasts under 0.04 s and the same foot touches again before the
// other (a bounce), and the sole's downward speed at touchdown (median, bounced and not).
const all = require(require("path").resolve(process.argv[2])); const B = "body.mind.layers.motor.balance.";
const P = (r, ix, q) => { const i = ix(q); if (!i) return null; let v = r[i]; if (typeof v === "string" && (v[0] === "{" || v[0] === "[")) { try { v = JSON.parse(v); } catch { v = null; } } return v; };
const bands = {};
for (const t of Object.values(all)) { const ix = (q) => t.paths.indexOf(q) + 1; const rows = t.rows; const dt = rows[1][0] - rows[0][0];
  const on = (r, sd) => (P(r, ix, B + "reading.ends.foot." + sd + ".load") ?? 0) > 0.33;
  let kf = rows.findIndex((r) => r[0] > 2 && P(r, ix, B + "reading.centre").y < 0.6); const end = kf < 0 ? rows.length - 1 : kf;
  for (const [sd, ot] of [["left", "right"], ["right", "left"]]) for (let i = 2; i < end - 1; i++) { if (!on(rows[i], sd) || on(rows[i - 1], sd) || on(rows[i], ot)) continue;
    const v = P(rows[i], ix, B + "reading.velocity"); const sp = Math.hypot(v.x, v.z); if (sp < 2 || !P(rows[i], ix, B + "step.running")) continue;
    let j = i; while (j + 1 < end && on(rows[j + 1], sd)) j++; let k = j + 1; while (k < end && !on(rows[k], sd) && !on(rows[k], ot)) k++;
    const bounced = (rows[j][0] - rows[i][0]) < 0.04 && k < end && on(rows[k], sd) && !on(rows[k], ot);
    const m0 = P(rows[i - 2], ix, B + "reading.ends.foot." + sd + ".middle"); const m1 = P(rows[i], ix, B + "reading.ends.foot." + sd + ".middle"); const vy = (m1.y - m0.y) / (2 * dt);
    const b = (Math.floor(sp * 2) / 2).toFixed(1); const x = (bands[b] ??= { n: 0, b: 0, vb: [], vn: [] }); x.n++; if (bounced) { x.b++; x.vb.push(vy); } else x.vn.push(vy); i = j; } }
const med = (xs) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[s.length >> 1].toFixed(2) : "-"; };
console.log("m/s   landings  bounced  sole vy bounced  not");
for (const k of Object.keys(bands).sort()) { const x = bands[k]; console.log(k.padEnd(5), String(x.n).padStart(8), String(x.b).padStart(8), med(x.vb).padStart(15), med(x.vn).padStart(6)); }
